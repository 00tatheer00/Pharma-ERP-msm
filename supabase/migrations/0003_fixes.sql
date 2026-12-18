-- Smart Pharmacy Management System: fixes found in the system audit
-- Run after 0002_operations.sql in Supabase Dashboard > SQL Editor.

-- ---------------------------------------------------------------
-- 1. "Today" in Pakistan time.
-- Supabase runs in UTC, so current_date is a day behind between
-- midnight and 5 am in Pakistan. Expiry checks use this instead.
-- ---------------------------------------------------------------
create function public.pk_today()
returns date
language sql
stable
as $$
  select (now() at time zone 'Asia/Karachi')::date;
$$;

create or replace view public.batch_expiry
with (security_invoker = true) as
select
  b.id as batch_id,
  m.id as medicine_id,
  m.name as medicine_name,
  m.strength,
  b.batch_no,
  b.expiry_date,
  b.quantity,
  (b.expiry_date - public.pk_today()) as days_left,
  case
    when b.expiry_date < public.pk_today() then 'expired'
    when b.expiry_date <= public.pk_today() + 30 then 'within_30_days'
    when b.expiry_date <= public.pk_today() + 60 then 'within_60_days'
    when b.expiry_date <= public.pk_today() + 90 then 'within_90_days'
    else 'ok'
  end as expiry_status
from public.batches b
join public.medicines m on m.id = b.medicine_id
where b.quantity > 0;

create or replace view public.medicine_stock
with (security_invoker = true) as
select
  m.id as medicine_id,
  m.name,
  m.strength,
  m.reorder_level,
  coalesce(sum(b.quantity) filter (where b.expiry_date >= public.pk_today()), 0) as usable_quantity,
  coalesce(sum(b.quantity) filter (where b.expiry_date >= public.pk_today()), 0) <= m.reorder_level as low_stock
from public.medicines m
left join public.batches b on b.medicine_id = m.id
group by m.id;

-- ---------------------------------------------------------------
-- 2. Sales can only be made through create_sale.
-- Before, a cashier could edit or delete a bill directly through the
-- API, which changed sales records without putting the stock back.
-- ---------------------------------------------------------------
drop policy "write: sales" on public.sales;
drop policy "write: sales" on public.sale_items;

-- Purchases likewise only through create_purchase, so stock and
-- purchase records always agree.
drop policy "write: inventory" on public.purchases;
drop policy "write: inventory" on public.purchase_items;

-- ---------------------------------------------------------------
-- 3. create_sale: uses Pakistan date for the expiry check.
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
-- 4. create_purchase: an existing batch number with a different
-- expiry date is refused instead of silently keeping the old date.
-- ---------------------------------------------------------------
create or replace function public.create_purchase(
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
  v_existing_expiry date;
  v_qty integer;
  v_expiry date;
begin
  if public.current_user_role() is null
     or public.current_user_role() not in ('admin', 'inventory_manager') then
    raise exception 'Only admin or inventory manager can record a purchase';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'The purchase has no items';
  end if;

  insert into public.purchases (supplier_id, invoice_no, created_by)
  values (p_supplier_id, nullif(trim(p_invoice_no), ''), auth.uid())
  returning id into v_purchase_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::integer;
    v_expiry := (v_item ->> 'expiry_date')::date;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Quantity must be more than 0';
    end if;

    select expiry_date into v_existing_expiry from public.batches
    where medicine_id = (v_item ->> 'medicine_id')::bigint
      and batch_no = trim(v_item ->> 'batch_no');
    if found and v_existing_expiry <> v_expiry then
      raise exception 'Batch % already exists with expiry %; check the batch number or the date',
        trim(v_item ->> 'batch_no'), v_existing_expiry;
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
      v_expiry,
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
