create table public.rebuska_workspace (
  id boolean primary key default true check (id),
  revision bigint not null default 0,
  data jsonb not null
);
insert into public.rebuska_workspace (data) values (
  '{"reports":[],"lots":[],"requests":[],"notices":[],"points":{"members":[],"ledger":[],"rewards":[]}}'
);

create table public.rebuska_roles (
  user_id uuid primary key references auth.users(id),
  role text not null check (role in ('citizen','recycler','collection','buyer','logistics','operator'))
);

alter table public.rebuska_workspace enable row level security;
alter table public.rebuska_roles enable row level security;
revoke all on public.rebuska_workspace, public.rebuska_roles from public, anon, authenticated;
grant select, update on public.rebuska_workspace to service_role;
grant select, insert, update on public.rebuska_roles to service_role;

create function public.rebuska_assign_role(account_email text, account_role text)
returns boolean language plpgsql set search_path = ''
as $$
declare target uuid;
begin
  select id into target from auth.users where lower(email) = lower(trim(account_email)) and email_confirmed_at is not null;
  if target is null then return false; end if;
  insert into public.rebuska_roles (user_id, role) values (target, account_role)
  on conflict (user_id) do update set role = excluded.role;
  return true;
end;
$$;
revoke all on function public.rebuska_assign_role(text,text) from public, anon, authenticated;
grant execute on function public.rebuska_assign_role(text,text) to service_role;
