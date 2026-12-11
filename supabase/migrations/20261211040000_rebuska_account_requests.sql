create table public.rebuska_account_requests (
  email text primary key,
  name text not null,
  requested_role text not null check (requested_role in ('citizen','recycler','entrepreneur','operator','buyer','collection','logistics')),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
alter table public.rebuska_account_requests enable row level security;
revoke all on public.rebuska_account_requests from public, anon, authenticated;
grant select, insert, update on public.rebuska_account_requests to service_role;
alter table public.rebuska_roles drop constraint rebuska_roles_role_check;
alter table public.rebuska_roles add constraint rebuska_roles_role_check
  check (role in ('citizen','recycler','collection','buyer','logistics','operator','entrepreneur'));

create or replace function nexora_private.check_preview_signup()
returns trigger language plpgsql security definer set search_path to ''
as $$
declare account auth.users%rowtype;
begin
  select * into account from auth.users where id = new.id;
  if not found then return null; end if;
  if not exists (
    select from nexora_private.preview_emails where email = lower(account.email)
  ) and not exists (
    select from nexora_private.portal_accounts
    where email = lower(account.email)
      and account.raw_app_meta_data->>'nexora_role' = 'organization'
      and organization_id::text = account.raw_app_meta_data->>'nexora_organization'
  ) and not exists (
    select from public.rebuska_account_requests
    where email = lower(account.email) and status = 'approved'
  ) then
    raise exception 'Email not enabled for NEXORA preview';
  end if;
  return null;
end;
$$;
