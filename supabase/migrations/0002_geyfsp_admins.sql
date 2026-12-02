-- GEYFSP admin dashboard — who may sign in
-- Run after 0001. Admins sign in with Supabase Auth (email + password); this list decides who is an admin.
--
-- To add an admin:
--   1. Supabase → Authentication → Users → "Add user" (email + a strong password, tick "Auto confirm").
--   2. Run:  insert into public.geyfsp_admins (email, name) values ('person@bakwenagroup.co.za', 'Full Name');
-- To remove access at once:  update public.geyfsp_admins set active = false where email = '...';
--
-- Also: Authentication → Sign In / Providers → turn OFF "Allow new users to sign up".

create table if not exists public.geyfsp_admins (
  email          text primary key check (email = lower(email)),
  name           text not null,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  last_login_at  timestamptz
);

alter table public.geyfsp_admins enable row level security;
revoke all on public.geyfsp_admins from anon, authenticated;
grant select, insert, update, delete on public.geyfsp_admins to service_role;
