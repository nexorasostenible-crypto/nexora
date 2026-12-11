create function public.rebuska_resolve_operator(account_email text)
returns uuid language sql stable security definer set search_path = ''
as $$
  select u.id
  from auth.users u
  left join public.rebuska_roles r on r.user_id = u.id
  left join public.rebuska_account_requests a on a.email = lower(u.email) and a.status = 'approved'
  where lower(u.email) = lower(trim(account_email))
    and u.email_confirmed_at is not null
    and coalesce(r.role, a.requested_role) = 'operator'
  limit 1
$$;
revoke all on function public.rebuska_resolve_operator(text) from public, anon, authenticated;
grant execute on function public.rebuska_resolve_operator(text) to service_role;
