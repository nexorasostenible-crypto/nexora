create or replace function public.update_nexora_portal_images(p_cover text default null, p_emblem text default null)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  membership record;
  current_snapshot jsonb;
  updated_organization jsonb;
  revision_id uuid := gen_random_uuid();
begin
  if (p_cover is not null and p_cover <> '' and (length(p_cover) > 300000 or p_cover !~ '^data:image/webp;base64,UklGR[A-Za-z0-9+/]*={0,2}$'))
    or (p_emblem is not null and p_emblem <> '' and (length(p_emblem) > 300000 or p_emblem !~ '^data:image/webp;base64,UklGR[A-Za-z0-9+/]*={0,2}$')) then
    raise exception 'Invalid portal image' using errcode = '22023';
  end if;

  select p.owner_id,p.organization_id into membership
  from nexora_private.portal_accounts p
  join auth.users u on u.id = auth.uid() and lower(u.email) = p.email
  where u.raw_app_meta_data->>'nexora_role' = 'organization'
    and u.raw_app_meta_data->>'nexora_organization' = p.organization_id::text
  for update of p;
  if not found then raise exception 'Portal access required' using errcode = '42501'; end if;

  if exists (select from public.deleted_ecosystems d where d.owner_id = membership.owner_id
    and d.initiative_id::text = membership.organization_id::text)
    or (select r.snapshot->>'visibility' from public.ecosystem_revisions r
      where r.owner_id = membership.owner_id and r.snapshot->>'initiativeId' = membership.organization_id::text
        and r.snapshot ? 'visibility' order by r.snapshot->>'savedAt' desc,r.id desc limit 1) = 'trashed' then
    raise exception 'Portal access required' using errcode = '42501';
  end if;

  select r.snapshot into current_snapshot from public.ecosystem_revisions r
  where r.owner_id = membership.owner_id and r.snapshot->>'initiativeId' = membership.organization_id::text
    and not (r.snapshot ? 'visibility') order by r.snapshot->>'savedAt' desc,r.id desc limit 1;
  if current_snapshot is null or current_snapshot->>'kind' is distinct from 'organization' then
    raise exception 'Portal access required' using errcode = '42501';
  end if;

  updated_organization := current_snapshot->'organization';
  if p_cover is not null then updated_organization := updated_organization || jsonb_build_object('cover',p_cover); end if;
  if p_emblem is not null then updated_organization := updated_organization || jsonb_build_object('emblem',p_emblem); end if;
  if updated_organization is distinct from current_snapshot->'organization' then
    insert into public.ecosystem_revisions(id,owner_id,snapshot)
    values (revision_id,membership.owner_id,current_snapshot || jsonb_build_object(
      'id',revision_id,'savedAt',to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'organization',updated_organization));
  end if;
  return jsonb_build_object('cover',updated_organization->>'cover','emblem',updated_organization->>'emblem');
end;
$function$;
revoke all on function public.update_nexora_portal_images(text,text) from public, anon, authenticated;
grant execute on function public.update_nexora_portal_images(text,text) to authenticated;
