alter table public.rebuska_roles add column if not exists operator_enabled boolean not null default false;

create or replace function public.rebuska_set_operator(account_email text, allow_operator boolean)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare target uuid;
begin
  select u.id into target from auth.users u
    where lower(u.email) = lower(trim(account_email)) and u.email_confirmed_at is not null;
  if target is null then return false; end if;
  insert into public.rebuska_roles (user_id, role, operator_enabled)
    values (target, coalesce((select requested_role from public.rebuska_account_requests
      where email = lower(trim(account_email)) and status = 'approved' and requested_role <> 'operator'), 'citizen'), allow_operator)
    on conflict (user_id) do update
      set operator_enabled = excluded.operator_enabled,
          role = case when not excluded.operator_enabled and rebuska_roles.role = 'operator'
            then excluded.role else rebuska_roles.role end;
  return true;
end;
$$;
revoke all on function public.rebuska_set_operator(text, boolean) from public, anon, authenticated;
grant execute on function public.rebuska_set_operator(text, boolean) to service_role;

create or replace function public.rebuska_resolve_operator(account_email text)
returns uuid language sql stable security definer set search_path = ''
as $$
  select u.id
  from auth.users u
  left join public.rebuska_roles r on r.user_id = u.id
  left join public.rebuska_account_requests a on a.email = lower(u.email) and a.status = 'approved'
  where lower(u.email) = lower(trim(account_email))
    and u.email_confirmed_at is not null
    and (coalesce(r.operator_enabled, false) or coalesce(r.role, a.requested_role) = 'operator')
  limit 1
$$;
