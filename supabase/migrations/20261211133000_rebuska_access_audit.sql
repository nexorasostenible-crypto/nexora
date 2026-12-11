alter table public.rebuska_roles add column if not exists access_suspended boolean not null default false;

create table if not exists public.rebuska_session_audit (
  user_id uuid not null,
  session_id uuid not null,
  profile text not null,
  email text not null,
  entered_at timestamptz not null default now(),
  signed_out_at timestamptz,
  primary key (user_id, session_id, profile)
);
create index if not exists rebuska_session_audit_recent on public.rebuska_session_audit (entered_at desc);
alter table public.rebuska_session_audit enable row level security;
revoke all on public.rebuska_session_audit from public, anon, authenticated;
grant select, insert, update on public.rebuska_session_audit to service_role;

create or replace function public.rebuska_manage_access(account_email text, suspend_access boolean default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare target uuid;
declare approved_role text;
declare settings public.rebuska_roles%rowtype;
begin
  select id into target from auth.users where lower(email) = lower(trim(account_email)) and email_confirmed_at is not null;
  if target is null then return null; end if;
  select requested_role into approved_role from public.rebuska_account_requests
    where email = lower(trim(account_email)) and status = 'approved';
  if suspend_access is not null then
    insert into public.rebuska_roles (user_id, role, access_suspended)
      values (target, coalesce(approved_role, 'citizen'), suspend_access)
      on conflict (user_id) do update set access_suspended = excluded.access_suspended;
  end if;
  select * into settings from public.rebuska_roles where user_id = target;
  return jsonb_build_object(
    'email', lower(trim(account_email)),
    'role', coalesce(settings.role, approved_role, 'citizen'),
    'suspended', coalesce(settings.access_suspended, false),
    'operator', coalesce(settings.operator_enabled, false) or coalesce(settings.role, approved_role, 'citizen') = 'operator'
  );
end;
$$;
revoke all on function public.rebuska_manage_access(text, boolean) from public, anon, authenticated;
grant execute on function public.rebuska_manage_access(text, boolean) to service_role;

create or replace function public.rebuska_resolve_operator(account_email text)
returns uuid language sql stable security definer set search_path = ''
as $$
  select u.id from auth.users u
  left join public.rebuska_roles r on r.user_id = u.id
  left join public.rebuska_account_requests a on a.email = lower(u.email) and a.status = 'approved'
  where lower(u.email) = lower(trim(account_email))
    and u.email_confirmed_at is not null
    and not coalesce(r.access_suspended, false)
    and (coalesce(r.operator_enabled, false) or coalesce(r.role, a.requested_role) = 'operator')
  limit 1
$$;
