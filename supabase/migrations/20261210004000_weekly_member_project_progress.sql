create or replace function public.save_nexora_portal_project(p_action text, p_data jsonb, p_project uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  member record;
  snap jsonb;
  updated jsonb;
  revision uuid := gen_random_uuid();
  project_id uuid := p_project;
  saved_at text := to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  title text := btrim(coalesce(p_data->>'title',''));
  description text := btrim(coalesce(p_data->>'description',''));
  volume numeric;
  rate numeric;
  price numeric;
  cost numeric;
  actual numeric;
  target numeric;
  recovered numeric;
  plan_week integer;
  week_status text;
begin
  if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>8000 then raise exception 'Invalid project data'; end if;
  select p.owner_id,p.organization_id into member
  from nexora_private.portal_accounts p join auth.users u on u.id=auth.uid() and lower(u.email)=p.email
  where u.raw_app_meta_data->>'nexora_role'='organization'
    and u.raw_app_meta_data->>'nexora_organization'=p.organization_id::text for update of p;
  if not found then raise exception 'Portal access required' using errcode='42501'; end if;
  if exists (select from public.deleted_ecosystems d where d.owner_id=member.owner_id and d.initiative_id::text in (member.organization_id::text,p_project::text))
    or exists (select from (select distinct on (r.snapshot->>'initiativeId') r.snapshot
      from public.ecosystem_revisions r where r.owner_id=member.owner_id and r.snapshot ? 'visibility'
      and r.snapshot->>'initiativeId' in (member.organization_id::text,p_project::text)
      order by r.snapshot->>'initiativeId',r.snapshot->>'savedAt' desc,r.id desc) v
      where v.snapshot->>'visibility'='trashed') then raise exception 'Portal access required' using errcode='42501'; end if;
  if p_action='need' then
    if char_length(title) not between 4 and 200 then raise exception 'Invalid need'; end if;
    project_id := gen_random_uuid();
    snap := jsonb_build_object('initiativeId',project_id,'organizationId',member.organization_id,'challenge',title,
      'result',jsonb_build_object('summary',left(description,1500),'solutions','[]'::jsonb,'partners','[]'::jsonb,'questions','[]'::jsonb),'connections','[]'::jsonb,'simulations','[]'::jsonb,'progress','[]'::jsonb);
    updated := snap;
  else
    select r.snapshot into snap from public.ecosystem_revisions r where r.owner_id=member.owner_id
      and r.snapshot->>'initiativeId'=p_project::text and not(r.snapshot ? 'visibility')
      order by r.snapshot->>'savedAt' desc,r.id desc limit 1;
    if snap is null or snap->>'organizationId' is distinct from member.organization_id::text then raise exception 'Project access required' using errcode='42501'; end if;
    case p_action
    when 'plan' then
      if char_length(title) not between 3 and 180 or char_length(description) not between 5 and 2000 then raise exception 'Invalid plan'; end if;
      updated := snap || jsonb_build_object('actionPlan',description,'solution',coalesce(snap->'solution','{}'::jsonb) || jsonb_build_object('title',title,'detail',description));
    when 'ally' then
      if char_length(title) not between 3 and 180 or p_data->>'status' not in ('Por contactar','En conversación','Confirmado') or p_data->>'status' is null then raise exception 'Invalid ally'; end if;
      updated := snap || jsonb_build_object('connections',coalesce(snap->'connections','[]'::jsonb) || jsonb_build_array(jsonb_build_object('id',revision,'organization',title,'status',p_data->>'status','notes',left(description,500))));
    when 'simulation' then
      volume := (p_data->>'volume')::numeric; rate := (p_data->>'rate')::numeric;
      price := (p_data->>'price')::numeric; cost := (p_data->>'cost')::numeric;
      if not coalesce(volume between 0.01 and 1000000 and rate between 0 and 100 and price between 0 and 10000000 and cost between 0 and 1000000000,false) then raise exception 'Invalid simulation'; end if;
      recovered := round(volume*rate/100,2);
      updated := snap || jsonb_build_object('simulations',coalesce(snap->'simulations','[]'::jsonb) || jsonb_build_array(jsonb_build_object('id',revision,
        'scenario',jsonb_build_object('volume',volume,'rate',rate,'saving',price,'cost',cost,'unit','kg','participants',0),
        'estimate',jsonb_build_object('recovered',recovered,'net',round(recovered*price-cost,2),'participants',0))));
    when 'progress' then
      actual := (p_data->>'actual')::numeric; target := (p_data->>'target')::numeric;
      if p_data ? 'week' then
        plan_week := (p_data->>'week')::integer;
        week_status := p_data->>'weekStatus';
        if not coalesce(plan_week between 1 and 52 and week_status in ('En curso','Completada','Pendiente'),false) then
          raise exception 'Invalid project week';
        end if;
      end if;
      if char_length(title) not between 3 and 180 or not coalesce(actual between 0 and 1000000 and target between 0.01 and 1000000,false) then raise exception 'Invalid progress'; end if;
      updated := snap || jsonb_build_object('progress',jsonb_build_array(jsonb_build_object('id',revision,'initiative',title,
        'indicator',title,'actual',actual,'target',target,'unit','kg','date',saved_at,'notes',left(description,1000),'dimension','ambiental','verification','resultado reportado por usuario','week',plan_week,'weekStatus',week_status)) || coalesce(snap->'progress','[]'::jsonb));
    else raise exception 'Invalid action';
    end case;
  end if;
  insert into public.ecosystem_revisions(id,owner_id,snapshot) values(revision,member.owner_id,updated || jsonb_build_object('id',revision,'savedAt',saved_at));
  return project_id;
end; $$;
revoke all on function public.save_nexora_portal_project(text,jsonb,uuid) from public, anon, authenticated;
grant execute on function public.save_nexora_portal_project(text,jsonb,uuid) to authenticated;

