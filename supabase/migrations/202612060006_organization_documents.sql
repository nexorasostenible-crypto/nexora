create table public.organization_documents (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  organization_id uuid not null,
  representative_document text not null check (char_length(representative_document) between 1 and 30),
  primary key (owner_id, organization_id)
);
alter table public.organization_documents enable row level security;
grant select, insert, update on public.organization_documents to authenticated;
create policy "Own organization documents" on public.organization_documents for all to authenticated
using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
