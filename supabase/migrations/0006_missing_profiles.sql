-- Accounts created before 0001 was run have no row in profiles, so the app
-- treats them as Cashier and a role cannot be changed with UPDATE.
-- This gives every existing account a profile (new accounts already get one
-- from the on_auth_user_created trigger). Safe to run more than once.

insert into public.profiles (id, full_name)
select u.id, coalesce(u.raw_user_meta_data ->> 'full_name', '')
from auth.users u
on conflict (id) do nothing;

-- If the system has no admin at all, the oldest account becomes the admin.
update public.profiles
set role = 'admin'
where id = (select u.id from auth.users u order by u.created_at limit 1)
  and not exists (select 1 from public.profiles where role = 'admin');
