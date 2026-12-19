\set ON_ERROR_STOP 0
insert into auth.users (id, raw_user_meta_data) values
 ('11111111-1111-1111-1111-111111111111', '{"full_name":"Admin"}'),
 ('22222222-2222-2222-2222-222222222222', '{"full_name":"Cashier"}'),
 ('33333333-3333-3333-3333-333333333333', '{"full_name":"Inv"}');
update public.profiles set role='admin' where id='11111111-1111-1111-1111-111111111111';
update public.profiles set role='inventory_manager' where id='33333333-3333-3333-3333-333333333333';
select full_name, role from public.profiles order by full_name;

-- Inventory manager adds catalogue and a purchase
set role authenticated; select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',false);
insert into public.categories(name) values ('Painkiller');
insert into public.suppliers(name) values ('ABC Pharma');
insert into public.medicines(name, strength, dosage_form, category_id, reorder_level) values ('Panadol','500 mg','tablet',1,20),('Brufen','400 mg','tablet',1,10);
select public.create_purchase(1, '[{"medicine_id":1,"batch_no":"P1","expiry_date":"2028-01-31","quantity":100,"unit_cost":2,"sale_price":3},{"medicine_id":2,"batch_no":"B1","expiry_date":"2027-01-10","quantity":5,"unit_cost":5,"sale_price":8}]', 'SUP-1') as purchase_id;
select public.create_purchase(1, '[{"medicine_id":1,"batch_no":"P1","expiry_date":"2028-01-31","quantity":20,"unit_cost":2,"sale_price":3}]') as purchase_again;
insert into public.batches(medicine_id, batch_no, expiry_date, quantity, sale_price) values (2,'OLD',current_date - 5, 7, 8);
select public.create_purchase(1, '[{"medicine_id":1,"batch_no":"P1","expiry_date":"2029-06-30","quantity":5}]'); -- same batch, different expiry: should fail
select batch_no, quantity from public.batches order by id;

-- Cashier: may not edit medicines, may sell
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
insert into public.medicines(name) values ('Hack');      -- should fail (RLS)
select public.create_purchase(1,'[{"medicine_id":1,"batch_no":"X","expiry_date":"2029-01-01","quantity":1}]'); -- should fail
select public.create_sale('[{"batch_id":1,"quantity":10},{"batch_id":2,"quantity":2}]','Ali','0300', 5, 'Dr Khan', 'Fever') as sale_id;
select public.create_sale(jsonb_build_array(jsonb_build_object('batch_id',(select id from public.batches where batch_no='OLD'),'quantity',1)));   -- expired: should fail
select public.create_sale('[{"batch_id":2,"quantity":50}]');  -- too many: should fail
select invoice_no, customer_name, subtotal, total, items from public.sale_totals;
select batch_no, quantity from public.batches order by id;
select medicine_name, batch_no, days_left >= 0 as not_expired, expiry_status from public.batch_expiry order by days_left;
select name, usable_quantity, low_stock from public.medicine_stock order by name;
select doctor_name, notes from public.prescriptions;
delete from public.sales;                                  -- cashier may not delete bills: 0 rows
update public.sale_items set quantity = 1;                 -- nor edit them: 0 rows
select count(*) as sales_still_there from public.sales;
select public.create_sale('[{"batch_id":1,"quantity":1}]', null, null, 9999);  -- discount above the bill: should fail
update public.prescriptions set doctor_name = 'Changed';    -- cashier may not edit prescriptions: 0 rows
delete from public.prescriptions;                          -- nor delete them: 0 rows
delete from public.customers;                              -- nor customers: 0 rows
select count(*) as prescriptions_still_there from public.prescriptions;
select count(*) as logs_visible_to_cashier from public.activity_logs;
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
select action from public.activity_logs order by id;
select count(*) as profiles_visible_to_admin from public.profiles;
delete from public.purchases;                              -- even admin: purchases only via create_purchase, 0 rows
select count(*) as purchases_still_there from public.purchases;
select public.pk_today() between current_date - 1 and current_date + 1 as pk_today_ok;

-- Returns (0005): admin takes back 2 of the first bill's items
select public.return_sale(1, (select jsonb_agg(jsonb_build_object('sale_item_id', id, 'quantity', 2)) from public.sale_items where sale_id = 1 and quantity >= 2), 'Wrong medicine') as return_id;
select invoice_no, total, refunded, net from public.sale_totals where sale_id = 1;
select public.return_sale(1, (select jsonb_agg(jsonb_build_object('sale_item_id', id, 'quantity', 999)) from public.sale_items where sale_id = 1)); -- more than sold: should fail
select public.create_purchase(1, '[{"medicine_id":1,"batch_no":"EXP1","expiry_date":"2020-01-01","quantity":5}]'); -- expired stock: should fail
select public.remove_demo_data() as removed_nothing;
select public.demo_backdate_sale(1, 3); -- real sale: should fail
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
select public.return_sale(1, '[{"sale_item_id":1,"quantity":1}]'); -- cashier: should fail
select public.remove_demo_data(); -- cashier: should fail
