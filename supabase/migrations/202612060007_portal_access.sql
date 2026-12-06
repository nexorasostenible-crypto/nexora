create table nexora_private.portal_accounts (
  organization_id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  email text not null unique
);
create table nexora_private.pin_attempts (
  key text primary key,
  started_at timestamptz not null,
  attempts integer not null
);
alter table nexora_private.portal_accounts enable row level security;
alter table nexora_private.pin_attempts enable row level security;

create function public.limit_nexora_pin(p_account text, p_network text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  account_count integer;
  network_count integer := 0;
begin
  delete from nexora_private.pin_attempts where started_at < now() - interval '1 day';
  insert into nexora_private.pin_attempts as attempts values ('account:' || p_account, now(), 1)
  on conflict (key) do update set
    started_at = case when attempts.started_at < now() - interval '15 minutes' then now() else attempts.started_at end,
    attempts = case when attempts.started_at < now() - interval '15 minutes' then 1 else attempts.attempts + 1 end
  returning attempts.attempts into account_count;
  if p_network is not null then
    insert into nexora_private.pin_attempts as attempts values ('network:' || p_network, now(), 1)
    on conflict (key) do update set
      started_at = case when attempts.started_at < now() - interval '15 minutes' then now() else attempts.started_at end,
      attempts = case when attempts.started_at < now() - interval '15 minutes' then 1 else attempts.attempts + 1 end
    returning attempts.attempts into network_count;
  end if;
  return account_count <= 5 and network_count <= 40;
end;
$$;

create function public.reserve_nexora_portal(p_owner uuid, p_organization uuid, p_email text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select from public.ecosystem_revisions
    where owner_id = p_owner and snapshot->>'initiativeId' = p_organization::text and snapshot->>'kind' = 'organization'
  ) then return false; end if;
  if exists (select from auth.users where lower(email) = p_email and (
    raw_app_meta_data->>'nexora_role' is distinct from 'organization'
    or raw_app_meta_data->>'nexora_organization' is distinct from p_organization::text
  )) then return false; end if;
  if exists (select from nexora_private.portal_accounts where email = p_email and organization_id <> p_organization)
  then return false; end if;
  insert into nexora_private.portal_accounts as existing(organization_id, owner_id, email)
  values (p_organization, p_owner, p_email) on conflict (organization_id) do update set email = excluded.email
  where existing.owner_id = excluded.owner_id and not exists (
    select from auth.users where lower(email) = existing.email
  );
  if not exists (
    select from nexora_private.portal_accounts
    where organization_id = p_organization and owner_id = p_owner and email = p_email
  ) then return false; end if;
  return true;
end;
$$;

-- Keep public sign-up limited to the original preview administrator.
-- A member account must be provisioned by the server with trusted app metadata.
create or replace function nexora_private.check_preview_signup()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select from nexora_private.preview_emails where email = lower(new.email))
    and not exists (
      select from nexora_private.portal_accounts
      where email = lower(new.email)
        and new.raw_app_meta_data->>'nexora_role' = 'organization'
        and organization_id::text = new.raw_app_meta_data->>'nexora_organization'
    ) then raise exception 'Email not enabled for NEXORA preview'; end if;
  return new;
end;
$$;

create function public.resolve_nexora_portal_user(p_owner uuid, p_organization uuid, p_email text)
returns uuid language sql security definer set search_path = '' as $$
  select u.id from auth.users u
  join nexora_private.portal_accounts p on lower(u.email) = p.email
  where p.owner_id = p_owner and p.organization_id = p_organization and p.email = p_email
    and u.raw_app_meta_data->>'nexora_role' = 'organization'
    and u.raw_app_meta_data->>'nexora_organization' = p_organization::text;
$$;

create function public.read_nexora_portal()
returns jsonb language sql security definer set search_path = '' as $$
  with membership as (
    select p.owner_id, p.organization_id from nexora_private.portal_accounts p
    join auth.users u on u.id = auth.uid() and lower(u.email) = p.email
    where u.raw_app_meta_data->>'nexora_role' = 'organization'
      and u.raw_app_meta_data->>'nexora_organization' = p.organization_id::text
  ), latest as (
    select distinct on (r.snapshot->>'initiativeId') r.snapshot
    from public.ecosystem_revisions r join membership m on r.owner_id = m.owner_id
    where not (r.snapshot ? 'visibility')
    order by r.snapshot->>'initiativeId', r.snapshot->>'savedAt' desc, r.id desc
  ), visibility as (
    select distinct on (r.snapshot->>'initiativeId') r.snapshot
    from public.ecosystem_revisions r join membership m on r.owner_id = m.owner_id
    where r.snapshot ? 'visibility'
    order by r.snapshot->>'initiativeId', r.snapshot->>'savedAt' desc, r.id desc
  )
  select jsonb_build_object(
    'organization', (l.snapshot->'organization') - 'representative' - 'email',
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'initiativeId', p.snapshot->'initiativeId', 'challenge', p.snapshot->'challenge',
        'actionPlan', p.snapshot->'actionPlan', 'solution', p.snapshot->'solution',
        'connections', p.snapshot->'connections', 'simulations', p.snapshot->'simulations',
        'progress', p.snapshot->'progress'
      )) from latest p left join visibility v on p.snapshot->>'initiativeId' = v.snapshot->>'initiativeId'
      where p.snapshot->>'organizationId' = m.organization_id::text
        and coalesce(v.snapshot->>'visibility', '') <> 'trashed'
    ), '[]'::jsonb)
  )
  from membership m join latest l on l.snapshot->>'initiativeId' = m.organization_id::text
  where l.snapshot->>'kind' = 'organization';
$$;

revoke execute on function public.limit_nexora_pin(text,text), public.reserve_nexora_portal(uuid,uuid,text),
  public.resolve_nexora_portal_user(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.limit_nexora_pin(text,text), public.reserve_nexora_portal(uuid,uuid,text),
  public.resolve_nexora_portal_user(uuid,uuid,text) to service_role;
revoke execute on function public.read_nexora_portal() from public, anon;
grant execute on function public.read_nexora_portal() to authenticated;
