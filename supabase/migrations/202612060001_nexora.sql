create table public.initiatives (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  challenge text not null check (char_length(challenge) between 12 and 1500),
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);

create table public.measurements (
  id uuid primary key default gen_random_uuid(),
  initiative_id uuid not null,
  owner_id uuid not null default auth.uid(),
  target_kg numeric not null check (target_kg > 0 and target_kg <= 100000000),
  actual_kg numeric not null check (actual_kg between 0 and 100000000),
  recorded_at timestamptz not null default now(),
  foreign key (initiative_id, owner_id) references public.initiatives(id, owner_id) on delete cascade
);

create index initiatives_owner_idx on public.initiatives(owner_id);
create index measurements_owner_initiative_idx on public.measurements(owner_id, initiative_id);

alter table public.initiatives enable row level security;
alter table public.measurements enable row level security;

create policy "Own initiatives" on public.initiatives for all to authenticated
using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create policy "Own measurements" on public.measurements for all to authenticated
using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
