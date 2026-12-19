-- =====================================================================
-- SPMS: complete database setup in ONE file (for a new Supabase project)
--
-- Supabase > SQL Editor > New query > paste ALL of this > Run.
-- Run it only once, on a new project. Running it a second time
-- gives "already exists" errors.
--
-- This file is migrations 0001 + 0002 + 0003 + 0004 joined in order.
-- If you change a migration, rebuild this file from them.
-- =====================================================================


-- =====================================================================
-- migrations/0001_init.sql
-- =====================================================================

-- Smart Pharmacy Management System: initial schema (3NF)
-- Run once in Supabase Dashboard > SQL Editor.

-- ---------------------------------------------------------------
-- Roles and user profiles
-- ---------------------------------------------------------------
create type public.user_role as enum ('admin', 'pharmacist', 'inventory_manager', 'cashier');

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  role        public.user_role not null default 'cashier',
  created_at  timestamptz not null default now()
);

-- Create a profile automatically when a user signs up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Role of the signed-in user, used by the security policies below.
create function public.current_user_role()
returns public.user_role
language sql
stable
security definer set search_path = ''
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- ---------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------
create table public.categories (
  id    bigint generated always as identity primary key,
  name  text not null unique
);

create table public.suppliers (
  id          bigint generated always as identity primary key,
  name        text not null,
  phone       text,
  email       text,
  address     text,
  created_at  timestamptz not null default now()
);

create table public.medicines (
  id             bigint generated always as identity primary key,
  name           text not null,
  generic_name   text,
  strength       text,                -- e.g. 500 mg
  dosage_form    text,                -- e.g. tablet, syrup
  category_id    bigint references public.categories (id),
  barcode        text unique,
  reorder_level  integer not null default 10 check (reorder_level >= 0),
  created_at     timestamptz not null default now(),
  unique (name, strength, dosage_form)
);

-- Stock is kept per batch: each batch has its own expiry date and quantity.
create table public.batches (
  id              bigint generated always as identity primary key,
  medicine_id     bigint not null references public.medicines (id) on delete cascade,
  supplier_id     bigint references public.suppliers (id),
  batch_no        text not null,
  mfg_date        date,
  expiry_date     date not null,
  quantity        integer not null default 0 check (quantity >= 0),
  purchase_price  numeric(10, 2) not null default 0 check (purchase_price >= 0),
  sale_price      numeric(10, 2) not null default 0 check (sale_price >= 0),
  created_at      timestamptz not null default now(),
  unique (medicine_id, batch_no),
  check (mfg_date is null or mfg_date < expiry_date)
);

-- ---------------------------------------------------------------
-- Purchases
-- ---------------------------------------------------------------
create table public.purchases (
  id           bigint generated always as identity primary key,
  supplier_id  bigint not null references public.suppliers (id),
  invoice_no   text,
  purchased_at timestamptz not null default now(),
  created_by   uuid references public.profiles (id)
);

create table public.purchase_items (
  id           bigint generated always as identity primary key,
  purchase_id  bigint not null references public.purchases (id) on delete cascade,
  batch_id     bigint not null references public.batches (id),
  quantity     integer not null check (quantity > 0),
  unit_cost    numeric(10, 2) not null check (unit_cost >= 0)
);

-- ---------------------------------------------------------------
-- Sales and prescriptions
-- ---------------------------------------------------------------
create table public.customers (
  id     bigint generated always as identity primary key,
  name   text not null,
  phone  text
);

create table public.sales (
  id           bigint generated always as identity primary key,
  invoice_no   text not null unique,
  customer_id  bigint references public.customers (id),
  discount     numeric(10, 2) not null default 0 check (discount >= 0),
  sold_at      timestamptz not null default now(),
  cashier_id   uuid references public.profiles (id)
);

create table public.sale_items (
  id          bigint generated always as identity primary key,
  sale_id     bigint not null references public.sales (id) on delete cascade,
  batch_id    bigint not null references public.batches (id),
  quantity    integer not null check (quantity > 0),
  unit_price  numeric(10, 2) not null check (unit_price >= 0)
);

create table public.prescriptions (
  id           bigint generated always as identity primary key,
  sale_id      bigint references public.sales (id) on delete set null,
  customer_id  bigint references public.customers (id),
  doctor_name  text,
  notes        text,
  image_path   text,               -- file in Supabase Storage
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- AI shelf scans
-- ---------------------------------------------------------------
create table public.shelf_scans (
  id          bigint generated always as identity primary key,
  image_path  text not null,       -- file in Supabase Storage
  shelf_label text,
  scanned_by  uuid references public.profiles (id),
  scanned_at  timestamptz not null default now()
);

create table public.scan_results (
  id               bigint generated always as identity primary key,
  scan_id          bigint not null references public.shelf_scans (id) on delete cascade,
  medicine_id      bigint references public.medicines (id),
  detected_count   integer not null check (detected_count >= 0),
  recorded_count   integer not null check (recorded_count >= 0),
  confidence       real,
  ocr_expiry_date  date,
  confirmed        boolean not null default false
);

-- ---------------------------------------------------------------
-- Activity log
-- ---------------------------------------------------------------
create table public.activity_logs (
  id          bigint generated always as identity primary key,
  user_id     uuid references public.profiles (id),
  action      text not null,       -- e.g. 'medicine.create'
  details     jsonb,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------
-- Batches in stock with days left until expiry (negative = expired).
create view public.batch_expiry
with (security_invoker = true) as
select
  b.id as batch_id,
  m.id as medicine_id,
  m.name as medicine_name,
  m.strength,
  b.batch_no,
  b.expiry_date,
  b.quantity,
  (b.expiry_date - current_date) as days_left,
  case
    when b.expiry_date < current_date then 'expired'
    when b.expiry_date <= current_date + 30 then 'within_30_days'
    when b.expiry_date <= current_date + 60 then 'within_60_days'
    when b.expiry_date <= current_date + 90 then 'within_90_days'
    else 'ok'
  end as expiry_status
from public.batches b
join public.medicines m on m.id = b.medicine_id
where b.quantity > 0;

-- Total stock per medicine, with a low-stock flag.
create view public.medicine_stock
with (security_invoker = true) as
select
  m.id as medicine_id,
  m.name,
  m.strength,
  m.reorder_level,
  coalesce(sum(b.quantity) filter (where b.expiry_date >= current_date), 0) as usable_quantity,
  coalesce(sum(b.quantity) filter (where b.expiry_date >= current_date), 0) <= m.reorder_level as low_stock
from public.medicines m
left join public.batches b on b.medicine_id = m.id
group by m.id;

-- ---------------------------------------------------------------
-- Row Level Security
-- Every signed-in user can read; who can write depends on the role.
-- ---------------------------------------------------------------
alter table public.profiles       enable row level security;
alter table public.categories     enable row level security;
alter table public.suppliers      enable row level security;
alter table public.medicines      enable row level security;
alter table public.batches        enable row level security;
alter table public.purchases      enable row level security;
alter table public.purchase_items enable row level security;
alter table public.customers      enable row level security;
alter table public.sales          enable row level security;
alter table public.sale_items     enable row level security;
alter table public.prescriptions  enable row level security;
alter table public.shelf_scans    enable row level security;
alter table public.scan_results   enable row level security;
alter table public.activity_logs  enable row level security;

-- Profiles: users see their own profile; admins see and edit all.
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.current_user_role() = 'admin');
create policy "profiles: admin updates" on public.profiles
  for update to authenticated
  using (public.current_user_role() = 'admin');

-- Read access for all signed-in staff.
create policy "read" on public.categories     for select to authenticated using (true);
create policy "read" on public.suppliers      for select to authenticated using (true);
create policy "read" on public.medicines      for select to authenticated using (true);
create policy "read" on public.batches        for select to authenticated using (true);
create policy "read" on public.purchases      for select to authenticated using (true);
create policy "read" on public.purchase_items for select to authenticated using (true);
create policy "read" on public.customers      for select to authenticated using (true);
create policy "read" on public.sales          for select to authenticated using (true);
create policy "read" on public.sale_items     for select to authenticated using (true);
create policy "read" on public.prescriptions  for select to authenticated using (true);
create policy "read" on public.shelf_scans    for select to authenticated using (true);
create policy "read" on public.scan_results   for select to authenticated using (true);
create policy "read: admin" on public.activity_logs
  for select to authenticated using (public.current_user_role() = 'admin');

-- Inventory: admin and inventory manager.
create policy "write: inventory" on public.categories for all to authenticated
  using (public.current_user_role() in ('admin', 'inventory_manager'))
  with check (public.current_user_role() in ('admin', 'inventory_manager'));
create policy "write: inventory" on public.suppliers for all to authenticated
  using (public.current_user_role() in ('admin', 'inventory_manager'))
  with check (public.current_user_role() in ('admin', 'inventory_manager'));
create policy "write: inventory" on public.medicines for all to authenticated
  using (public.current_user_role() in ('admin', 'inventory_manager'))
  with check (public.current_user_role() in ('admin', 'inventory_manager'));
create policy "write: inventory" on public.batches for all to authenticated
  using (public.current_user_role() in ('admin', 'inventory_manager'))
  with check (public.current_user_role() in ('admin', 'inventory_manager'));
create policy "write: inventory" on public.purchases for all to authenticated
  using (public.current_user_role() in ('admin', 'inventory_manager'))
  with check (public.current_user_role() in ('admin', 'inventory_manager'));
create policy "write: inventory" on public.purchase_items for all to authenticated
  using (public.current_user_role() in ('admin', 'inventory_manager'))
  with check (public.current_user_role() in ('admin', 'inventory_manager'));
create policy "write: inventory" on public.shelf_scans for all to authenticated
  using (public.current_user_role() in ('admin', 'inventory_manager', 'pharmacist'))
  with check (public.current_user_role() in ('admin', 'inventory_manager', 'pharmacist'));
create policy "write: inventory" on public.scan_results for all to authenticated
  using (public.current_user_role() in ('admin', 'inventory_manager', 'pharmacist'))
  with check (public.current_user_role() in ('admin', 'inventory_manager', 'pharmacist'));

-- Sales: admin, pharmacist and cashier.
create policy "write: sales" on public.customers for all to authenticated
  using (public.current_user_role() in ('admin', 'pharmacist', 'cashier'))
  with check (public.current_user_role() in ('admin', 'pharmacist', 'cashier'));
create policy "write: sales" on public.sales for all to authenticated
  using (public.current_user_role() in ('admin', 'pharmacist', 'cashier'))
  with check (public.current_user_role() in ('admin', 'pharmacist', 'cashier'));
create policy "write: sales" on public.sale_items for all to authenticated
  using (public.current_user_role() in ('admin', 'pharmacist', 'cashier'))
  with check (public.current_user_role() in ('admin', 'pharmacist', 'cashier'));
create policy "write: sales" on public.prescriptions for all to authenticated
  using (public.current_user_role() in ('admin', 'pharmacist', 'cashier'))
  with check (public.current_user_role() in ('admin', 'pharmacist', 'cashier'));

-- Any signed-in user can add a log entry for themselves.
create policy "insert own log" on public.activity_logs
  for insert to authenticated with check (user_id = auth.uid());

-- =====================================================================
-- migrations/0002_operations.sql
-- =====================================================================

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

-- =====================================================================
-- migrations/0003_fixes.sql
-- =====================================================================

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

-- =====================================================================
-- migrations/0004_review_fixes.sql
-- =====================================================================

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


-- =====================================================================
-- AFTER RUNNING THIS FILE (do these by hand):
-- 1. Authentication > Users > Add user (email + password).
-- 2. New query, put your own email and name, then Run:
--
--    update public.profiles set role = 'admin', full_name = 'Your Name'
--    where id = (select id from auth.users where email = 'you@example.com');
-- =====================================================================
