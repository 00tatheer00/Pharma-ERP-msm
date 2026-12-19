-- Returns, purchase checks, demo data tools. Run after 0004_review_fixes.sql.

-- ---------------------------------------------------------------
-- 1. Sale returns: items come back into stock and the refund is kept.
-- Only through return_sale(), like sales and purchases.
-- ---------------------------------------------------------------
create table public.sale_returns (
  id           bigint generated always as identity primary key,
  sale_id      bigint not null references public.sales (id),
  reason       text,
  refund       numeric(10, 2) not null default 0 check (refund >= 0),
  returned_at  timestamptz not null default now(),
  returned_by  uuid references public.profiles (id)
);

create table public.sale_return_items (
  id            bigint generated always as identity primary key,
  return_id     bigint not null references public.sale_returns (id) on delete cascade,
  sale_item_id  bigint not null references public.sale_items (id),
  quantity      integer not null check (quantity > 0),
  amount        numeric(10, 2) not null check (amount >= 0)
);

create index on public.sale_returns (sale_id);
create index on public.sale_return_items (sale_item_id);

alter table public.sale_returns      enable row level security;
alter table public.sale_return_items enable row level security;
create policy "read" on public.sale_returns      for select to authenticated using (true);
create policy "read" on public.sale_return_items for select to authenticated using (true);
grant select on public.sale_returns, public.sale_return_items to authenticated;

-- p_items = [{"sale_item_id": 1, "quantity": 2}, ...]
-- The refund follows the bill's discount: on a bill with 10% off, the
-- customer gets back 10% less than the full price of what they return.
create function public.return_sale(
  p_sale_id bigint,
  p_items jsonb,
  p_reason text default null
)
returns bigint
language plpgsql
security definer set search_path = ''
as $$
declare
  v_return_id bigint;
  v_item jsonb;
  v_line public.sale_items%rowtype;
  v_qty integer;
  v_done integer;
  v_subtotal numeric;
  v_discount numeric;
  v_factor numeric;
  v_amount numeric;
  v_refund numeric := 0;
begin
  if public.current_user_role() is null
     or public.current_user_role() not in ('admin', 'pharmacist') then
    raise exception 'Only admin or pharmacist can take back a sale';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Choose what is being returned';
  end if;

  select s.discount, coalesce(sum(si.quantity * si.unit_price), 0)
    into v_discount, v_subtotal
  from public.sales s
  left join public.sale_items si on si.sale_id = s.id
  where s.id = p_sale_id
  group by s.id;
  if not found then
    raise exception 'Sale % not found', p_sale_id;
  end if;
  v_factor := case when v_subtotal > 0 then greatest(v_subtotal - v_discount, 0) / v_subtotal else 0 end;

  insert into public.sale_returns (sale_id, reason, returned_by)
  values (p_sale_id, nullif(trim(p_reason), ''), auth.uid())
  returning id into v_return_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty is null or v_qty <= 0 then
      continue;
    end if;

    select * into v_line from public.sale_items
    where id = (v_item ->> 'sale_item_id')::bigint and sale_id = p_sale_id
    for update;
    if not found then
      raise exception 'That item is not on this bill';
    end if;

    select coalesce(sum(quantity), 0) into v_done
    from public.sale_return_items where sale_item_id = v_line.id;
    if v_qty > v_line.quantity - v_done then
      raise exception 'Only % of this item can still be returned', v_line.quantity - v_done;
    end if;

    v_amount := round(v_qty * v_line.unit_price * v_factor, 2);
    insert into public.sale_return_items (return_id, sale_item_id, quantity, amount)
    values (v_return_id, v_line.id, v_qty, v_amount);
    update public.batches set quantity = quantity + v_qty where id = v_line.batch_id;
    v_refund := v_refund + v_amount;
  end loop;

  if v_refund = 0 and not exists (select 1 from public.sale_return_items where return_id = v_return_id) then
    raise exception 'Enter how many of each item is being returned';
  end if;

  update public.sale_returns set refund = v_refund where id = v_return_id;
  insert into public.activity_logs (user_id, action, details)
  values (auth.uid(), 'sale.return', jsonb_build_object('sale_id', p_sale_id, 'return_id', v_return_id, 'refund', v_refund));
  return v_return_id;
end;
$$;

revoke execute on function public.return_sale(bigint, jsonb, text) from public, anon;
grant execute on function public.return_sale(bigint, jsonb, text) to authenticated;

-- Bill totals now also show what was refunded and what was kept (net).
create or replace view public.sale_totals
with (security_invoker = true) as
select
  s.id as sale_id,
  s.invoice_no,
  s.sold_at,
  s.discount,
  c.name as customer_name,
  coalesce(sum(si.quantity * si.unit_price), 0) as subtotal,
  greatest(coalesce(sum(si.quantity * si.unit_price), 0) - s.discount, 0) as total,
  coalesce(sum(si.quantity), 0) as items,
  coalesce((select sum(r.refund) from public.sale_returns r where r.sale_id = s.id), 0) as refunded,
  greatest(coalesce(sum(si.quantity * si.unit_price), 0) - s.discount, 0)
    - coalesce((select sum(r.refund) from public.sale_returns r where r.sale_id = s.id), 0) as net
from public.sales s
left join public.customers c on c.id = s.customer_id
left join public.sale_items si on si.sale_id = s.id
group by s.id, c.name;

-- ---------------------------------------------------------------
-- 2. create_purchase: refuses stock that has already expired.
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
    -- New: stock that has already expired cannot be bought in.
    if v_expiry is null then
      raise exception 'Enter the expiry date';
    end if;
    if v_expiry < public.pk_today() then
      raise exception 'Batch % expired on %; expired stock cannot be purchased', trim(v_item ->> 'batch_no'), v_expiry;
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


-- ---------------------------------------------------------------
-- 3. Demo data tools (admin only). They touch only demo rows:
-- batches numbered "DM-...", purchases "PI-DEMO-...", and medicines
-- with barcodes starting 209 (a GS1 prefix kept for in-store use).
-- ---------------------------------------------------------------

-- Moves a demo sale back in time, so charts show a history.
create function public.demo_backdate_sale(p_sale_id bigint, p_days integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_when timestamptz;
begin
  if public.current_user_role() is distinct from 'admin' then
    raise exception 'Only admin can change demo data';
  end if;
  if p_days < 0 or p_days > 60 then
    raise exception 'Days must be between 0 and 60';
  end if;
  if exists (
    select 1 from public.sale_items si
    join public.batches b on b.id = si.batch_id
    where si.sale_id = p_sale_id and b.batch_no not like 'DM-%'
  ) or not exists (select 1 from public.sale_items where sale_id = p_sale_id) then
    raise exception 'Only demo sales can be moved';
  end if;

  update public.sales
  set sold_at = sold_at - make_interval(days => p_days)
  where id = p_sale_id
  returning sold_at into v_when;
  -- Keep the date inside the invoice number in step: INV-YYMMDD-00001
  update public.sales
  set invoice_no = 'INV-' || to_char(v_when at time zone 'Asia/Karachi', 'YYMMDD') || substr(invoice_no, 11)
  where id = p_sale_id;
end;
$$;

-- Moves a demo purchase back in time.
create function public.demo_backdate_purchase(p_purchase_id bigint, p_days integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  if public.current_user_role() is distinct from 'admin' then
    raise exception 'Only admin can change demo data';
  end if;
  update public.purchases
  set purchased_at = purchased_at - make_interval(days => least(greatest(p_days, 0), 90))
  where id = p_purchase_id and invoice_no like 'PI-DEMO-%';
end;
$$;

-- Removes all demo data, so the real pharmacy starts clean.
create function public.remove_demo_data()
returns jsonb
language plpgsql
security definer set search_path = ''
as $$
declare
  v_sales bigint[];
  v_customers bigint[];
  v_batches bigint[];
  v_n_sales integer;
  v_n_meds integer;
begin
  if public.current_user_role() is distinct from 'admin' then
    raise exception 'Only admin can remove demo data';
  end if;

  select array_agg(id) into v_batches from public.batches where batch_no like 'DM-%';
  v_batches := coalesce(v_batches, '{}');

  -- Sales made from demo batches only (real sales are never touched).
  select array_agg(s.id), array_agg(distinct s.customer_id) filter (where s.customer_id is not null)
    into v_sales, v_customers
  from public.sales s
  where exists (select 1 from public.sale_items si where si.sale_id = s.id)
    and not exists (
      select 1 from public.sale_items si
      where si.sale_id = s.id and not (si.batch_id = any (v_batches))
    );
  v_sales := coalesce(v_sales, '{}');
  v_n_sales := cardinality(v_sales);

  if exists (select 1 from public.sale_items si where si.batch_id = any (v_batches) and not (si.sale_id = any (v_sales))) then
    raise exception 'Some real bills include demo stock, so demo data cannot be removed automatically';
  end if;

  delete from public.sale_returns where sale_id = any (v_sales);
  delete from public.prescriptions where sale_id = any (v_sales);
  delete from public.sale_items where sale_id = any (v_sales);
  delete from public.sales where id = any (v_sales);
  delete from public.customers c
  where c.id = any (coalesce(v_customers, '{}'))
    and not exists (select 1 from public.sales s where s.customer_id = c.id)
    and not exists (select 1 from public.prescriptions p where p.customer_id = c.id);

  delete from public.purchase_items where batch_id = any (v_batches);
  delete from public.purchases p
  where p.invoice_no like 'PI-DEMO-%'
    and not exists (select 1 from public.purchase_items pi where pi.purchase_id = p.id);
  delete from public.batches where id = any (v_batches);

  with gone as (
    delete from public.medicines m
    where m.barcode like '209%'
      and not exists (select 1 from public.batches b where b.medicine_id = m.id)
      and not exists (select 1 from public.scan_results sr where sr.medicine_id = m.id)
    returning 1
  )
  select count(*) into v_n_meds from gone;

  delete from public.suppliers s
  where s.name in ('Al-Shifa Distributors', 'Indus Medical Supplies', 'Crescent Drug Company',
                   'MediLink Traders', 'Frontier Pharma House')
    and not exists (select 1 from public.batches b where b.supplier_id = s.id)
    and not exists (select 1 from public.purchases p where p.supplier_id = s.id);
  delete from public.categories c
  where c.name in ('Analgesics', 'Antibiotics', 'Antidiabetics', 'Cardiovascular', 'Gastrointestinal',
                   'Respiratory', 'Antihistamines', 'Vitamins and supplements', 'Dermatology')
    and not exists (select 1 from public.medicines m where m.category_id = c.id);

  insert into public.activity_logs (user_id, action, details)
  values (auth.uid(), 'demo.remove', jsonb_build_object('sales', v_n_sales, 'medicines', v_n_meds));
  return jsonb_build_object('sales', v_n_sales, 'medicines', v_n_meds);
end;
$$;

revoke execute on function public.demo_backdate_sale(bigint, integer) from public, anon;
revoke execute on function public.demo_backdate_purchase(bigint, integer) from public, anon;
revoke execute on function public.remove_demo_data() from public, anon;
grant execute on function public.demo_backdate_sale(bigint, integer) to authenticated;
grant execute on function public.demo_backdate_purchase(bigint, integer) to authenticated;
grant execute on function public.remove_demo_data() to authenticated;

-- ---------------------------------------------------------------
-- 4. Photo uploads only by the roles that can scan.
-- ---------------------------------------------------------------
drop policy "scans: staff upload" on storage.objects;
create policy "scans: staff upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'scans'
    and public.current_user_role() in ('admin', 'inventory_manager', 'pharmacist')
  );
