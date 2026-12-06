create table public.deleted_ecosystems (
  owner_id uuid not null references auth.users(id) on delete cascade,
  initiative_id uuid not null,
  primary key (owner_id, initiative_id)
);

alter table public.deleted_ecosystems enable row level security;
grant select on public.deleted_ecosystems to authenticated;
create policy "Read own deleted projects" on public.deleted_ecosystems for select to authenticated
using ((select auth.uid()) = owner_id);

create index ecosystem_revisions_owner_initiative_idx
on public.ecosystem_revisions(owner_id, (snapshot->>'initiativeId'));

create function nexora_private.skip_deleted_ecosystems()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is distinct from new.owner_id then return new; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.owner_id::text || ':' || (new.snapshot->>'initiativeId'), 0));
  if exists (
    select from public.deleted_ecosystems
    where owner_id = new.owner_id and initiative_id::text = new.snapshot->>'initiativeId'
  ) then
    return null;
  end if;
  return new;
end;
$$;

create trigger prevent_deleted_ecosystem_revisions
before insert on public.ecosystem_revisions
for each row execute function nexora_private.skip_deleted_ecosystems();

create function public.delete_ecosystem(p_initiative_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null or p_initiative_id is null then
    raise exception 'Missing owner or project';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(caller::text || ':' || p_initiative_id::text, 0));
  insert into public.deleted_ecosystems(owner_id, initiative_id)
  values (caller, p_initiative_id) on conflict do nothing;
  delete from public.ecosystem_revisions
  where owner_id = caller and snapshot->>'initiativeId' = p_initiative_id::text;
end;
$$;

revoke execute on function public.delete_ecosystem(uuid) from public, anon;
grant execute on function public.delete_ecosystem(uuid) to authenticated;
