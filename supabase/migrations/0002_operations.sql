-- Smart Pharmacy Management System: sales, purchases, storage
-- Run after 0001_init.sql in Supabase Dashboard > SQL Editor.

-- ---------------------------------------------------------------
-- Sale totals
-- ---------------------------------------------------------------
create view public.sale_totals
with (security_invoker = true) as
select
  s.id as sale_id,
  s.invoice_no,
  s.sold_at,
  s.discount,
  c.name as customer_name,
  coalesce(sum(si.quantity * si.unit_price), 0) as subtotal,
  greatest(coalesce(sum(si.quantity * si.unit_price), 0) - s.discount, 0) as total,
  coalesce(sum(si.quantity), 0) as items
from public.sales s
left join public.customers c on c.id = s.customer_id
left join public.sale_items si on si.sale_id = s.id
group by s.id, c.name;

create sequence public.invoice_seq;

-- ---------------------------------------------------------------
-- create_sale: one transaction for the whole bill.
-- p_items = [{"batch_id": 1, "quantity": 2}, ...]
-- Expired batches and quantities above stock are refused.
-- ---------------------------------------------------------------
create function public.create_sale(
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
begin
  if public.current_user_role() is null
     or public.current_user_role() not in ('admin', 'pharmacist', 'cashier') then
    raise exception 'Only admin, pharmacist or cashier can make a sale';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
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
    'INV-' || to_char(now(), 'YYMMDD') || '-' || lpad(nextval('public.invoice_seq')::text, 5, '0'),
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
    if v_batch.expiry_date < current_date then
      raise exception 'Batch % is expired and cannot be sold', v_batch.batch_no;
    end if;
    if v_batch.quantity < v_qty then
      raise exception 'Only % left in batch %', v_batch.quantity, v_batch.batch_no;
    end if;

    insert into public.sale_items (sale_id, batch_id, quantity, unit_price)
    values (v_sale_id, v_batch.id, v_qty, v_batch.sale_price);

    update public.batches set quantity = quantity - v_qty where id = v_batch.id;
  end loop;

  if nullif(trim(p_doctor_name), '') is not null or nullif(trim(p_prescription_notes), '') is not null then
    insert into public.prescriptions (sale_id, customer_id, doctor_name, notes)
    values (v_sale_id, v_customer_id, nullif(trim(p_doctor_name), ''), nullif(trim(p_prescription_notes), ''));
  end if;

  insert into public.activity_logs (user_id, action, details)
  values (auth.uid(), 'sale.create', jsonb_build_object('sale_id', v_sale_id));

  return v_sale_id;
end;
$$;

-- ---------------------------------------------------------------
-- create_purchase: stock comes in from a supplier.
-- p_items = [{"medicine_id": 1, "batch_no": "B1", "mfg_date": "2025-01-01",
--             "expiry_date": "2027-01-31", "quantity": 100,
--             "unit_cost": 8.5, "sale_price": 12}, ...]
-- An existing batch (same medicine and batch number) gets the quantity added.
-- ---------------------------------------------------------------
create function public.create_purchase(
  p_supplier_id bigint,
  p_items jsonb,
  p_invoice_no text default null
)
returns bigint
language plpgsql
security definer set search_path = ''
as $$
declare
  v_purchase_id bigint;
  v_item jsonb;
  v_batch_id bigint;
  v_qty integer;
begin
  if public.current_user_role() is null
     or public.current_user_role() not in ('admin', 'inventory_manager') then
    raise exception 'Only admin or inventory manager can record a purchase';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'The purchase has no items';
  end if;

  insert into public.purchases (supplier_id, invoice_no, created_by)
  values (p_supplier_id, nullif(trim(p_invoice_no), ''), auth.uid())
  returning id into v_purchase_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Quantity must be more than 0';
    end if;

    insert into public.batches (
      medicine_id, supplier_id, batch_no, mfg_date, expiry_date,
      quantity, purchase_price, sale_price
    )
    values (
      (v_item ->> 'medicine_id')::bigint,
      p_supplier_id,
      trim(v_item ->> 'batch_no'),
      nullif(v_item ->> 'mfg_date', '')::date,
      (v_item ->> 'expiry_date')::date,
      v_qty,
      coalesce((v_item ->> 'unit_cost')::numeric, 0),
      coalesce((v_item ->> 'sale_price')::numeric, 0)
    )
    on conflict (medicine_id, batch_no) do update
      set quantity = public.batches.quantity + excluded.quantity,
          purchase_price = excluded.purchase_price,
          sale_price = excluded.sale_price,
          supplier_id = excluded.supplier_id
    returning id into v_batch_id;

    insert into public.purchase_items (purchase_id, batch_id, quantity, unit_cost)
    values (v_purchase_id, v_batch_id, v_qty, coalesce((v_item ->> 'unit_cost')::numeric, 0));
  end loop;

  insert into public.activity_logs (user_id, action, details)
  values (auth.uid(), 'purchase.create', jsonb_build_object('purchase_id', v_purchase_id));

  return v_purchase_id;
end;
$$;

revoke execute on function public.create_sale(jsonb, text, text, numeric, text, text) from public, anon;
revoke execute on function public.create_purchase(bigint, jsonb, text) from public, anon;
grant execute on function public.create_sale(jsonb, text, text, numeric, text, text) to authenticated;
grant execute on function public.create_purchase(bigint, jsonb, text) to authenticated;

-- ---------------------------------------------------------------
-- Storage bucket for shelf and pack photos (private).
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('scans', 'scans', false)
on conflict (id) do nothing;

create policy "scans: staff upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'scans');

create policy "scans: staff read" on storage.objects
  for select to authenticated
  using (bucket_id = 'scans');
