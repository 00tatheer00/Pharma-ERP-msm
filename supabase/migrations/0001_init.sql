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
