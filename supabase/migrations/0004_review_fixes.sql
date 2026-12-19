-- Fixes found in the December 2026 review. Run after 0003_fixes.sql.

-- ---------------------------------------------------------------
-- 1. Prescriptions and customers can only be written through
-- create_sale. Before, a cashier could edit or delete a prescription
-- (or a customer) directly through the API, leaving no trace of what
-- the doctor wrote. Staff can still read them.
-- ---------------------------------------------------------------
drop policy "write: sales" on public.prescriptions;
drop policy "write: sales" on public.customers;

-- ---------------------------------------------------------------
-- 2. create_sale: the discount cannot be more than the bill.
-- Before, a discount of 9999 on a Rs. 3 bill was accepted: the total
-- showed 0 and the stock still went out.
-- ---------------------------------------------------------------
create or replace function public.create_sale(
  p_items jsonb,
  p_customer_name text default null,
  p_customer_phone text default null,
  p_discount numeric default 0,
  p_doctor_name text default null,
  p_prescription_notes text default null
)
returns bigint
language plpgsql
security definer set search_path = ''
as $$
declare
  v_sale_id bigint;
  v_customer_id bigint;
  v_item jsonb;
  v_batch public.batches%rowtype;
  v_qty integer;
  v_subtotal numeric := 0;
begin
  if public.current_user_role() is null
     or public.current_user_role() not in ('admin', 'pharmacist', 'cashier') then
    raise exception 'Only admin, pharmacist or cashier can make a sale';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'The bill has no items';
  end if;
  if coalesce(p_discount, 0) < 0 then
    raise exception 'Discount cannot be negative';
  end if;

  if nullif(trim(p_customer_name), '') is not null then
    insert into public.customers (name, phone)
    values (trim(p_customer_name), nullif(trim(p_customer_phone), ''))
    returning id into v_customer_id;
  end if;

  insert into public.sales (invoice_no, customer_id, discount, cashier_id)
  values (
    'INV-' || to_char(now() at time zone 'Asia/Karachi', 'YYMMDD') || '-'
      || lpad(nextval('public.invoice_seq')::text, 5, '0'),
    v_customer_id,
    coalesce(p_discount, 0),
    auth.uid()
  )
  returning id into v_sale_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Quantity must be more than 0';
    end if;

    select * into v_batch from public.batches
    where id = (v_item ->> 'batch_id')::bigint
    for update;

    if not found then
      raise exception 'Batch % not found', v_item ->> 'batch_id';
    end if;
    if v_batch.expiry_date < public.pk_today() then
      raise exception 'Batch % is expired and cannot be sold', v_batch.batch_no;
    end if;
    if v_batch.quantity < v_qty then
      raise exception 'Only % left in batch %', v_batch.quantity, v_batch.batch_no;
    end if;

    insert into public.sale_items (sale_id, batch_id, quantity, unit_price)
    values (v_sale_id, v_batch.id, v_qty, v_batch.sale_price);

    update public.batches set quantity = quantity - v_qty where id = v_batch.id;
    v_subtotal := v_subtotal + v_qty * v_batch.sale_price;
  end loop;

  -- New: the discount cannot be more than the bill. Raising here undoes
  -- the whole sale, stock included.
  if coalesce(p_discount, 0) > v_subtotal then
    raise exception 'Discount (%) cannot be more than the bill (%)', p_discount, v_subtotal;
  end if;

  if nullif(trim(p_doctor_name), '') is not null or nullif(trim(p_prescription_notes), '') is not null then
    insert into public.prescriptions (sale_id, customer_id, doctor_name, notes)
    values (v_sale_id, v_customer_id, nullif(trim(p_doctor_name), ''), nullif(trim(p_prescription_notes), ''));
  end if;

  insert into public.activity_logs (user_id, action, details)
  values (auth.uid(), 'sale.create', jsonb_build_object('sale_id', v_sale_id));

  return v_sale_id;
end;
$$;

