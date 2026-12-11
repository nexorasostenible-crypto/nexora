create or replace function public.rebuska_resolve_recycler(account_email text)
returns uuid language sql stable security definer set search_path = ''
as $$
  select u.id
  from auth.users u
  left join public.rebuska_roles r on r.user_id = u.id
  left join public.rebuska_account_requests a on a.email = lower(u.email) and a.status = 'approved'
  where lower(u.email) = lower(trim(account_email))
    and u.email_confirmed_at is not null
    and not coalesce(r.access_suspended, false)
    and coalesce(nullif(r.role, 'operator'), a.requested_role) = 'recycler'
  limit 1
$$;
revoke all on function public.rebuska_resolve_recycler(text) from public, anon, authenticated;
grant execute on function public.rebuska_resolve_recycler(text) to service_role;
