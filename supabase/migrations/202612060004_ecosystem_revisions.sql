create table public.ecosystem_revisions (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  snapshot jsonb not null check (
    jsonb_typeof(snapshot) = 'object'
    and snapshot ? 'id'
    and snapshot ? 'initiativeId'
    and snapshot ? 'savedAt'
    and snapshot->>'id' = id::text
    and octet_length(snapshot::text) <= 1048576
  )
);
create index ecosystem_revisions_owner_id_idx on public.ecosystem_revisions(owner_id, id);
alter table public.ecosystem_revisions enable row level security;
grant select, insert on public.ecosystem_revisions to authenticated;
create policy "Read own ecosystem revisions" on public.ecosystem_revisions for select to authenticated
using ((select auth.uid()) = owner_id);
create policy "Save own ecosystem revisions" on public.ecosystem_revisions for insert to authenticated
with check ((select auth.uid()) = owner_id);
