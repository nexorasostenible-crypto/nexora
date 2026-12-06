grant select on public.initiatives, public.measurements to authenticated;

create function public.record_progress(p_id uuid, p_initiative text, p_target numeric, p_actual numeric)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.initiatives (id, challenge) values (p_id, p_initiative)
  on conflict (id) do nothing;
  insert into public.measurements (id, initiative_id, target_kg, actual_kg)
  values (p_id, p_id, p_target, p_actual)
  on conflict (id) do nothing;
end;
$$;

grant insert on public.initiatives, public.measurements to authenticated;
revoke execute on function public.record_progress(uuid, text, numeric, numeric) from public, anon;
grant execute on function public.record_progress(uuid, text, numeric, numeric) to authenticated;
