-- The application authenticates the administrator before invoking this RPC.
-- The service key must not receive direct read access to auth.users.
alter function public.rebuska_assign_role(text, text) security definer;
revoke execute on function public.rebuska_assign_role(text, text) from public, anon, authenticated;
grant execute on function public.rebuska_assign_role(text, text) to service_role;
