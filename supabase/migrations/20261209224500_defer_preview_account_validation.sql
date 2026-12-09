create or replace function nexora_private.check_preview_signup()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  account auth.users%rowtype;
begin
  select * into account from auth.users where id = new.id;
  if not found then return null; end if;

  if not exists (
    select from nexora_private.preview_emails
    where email = lower(account.email)
  ) and not exists (
    select from nexora_private.portal_accounts
    where email = lower(account.email)
      and account.raw_app_meta_data->>'nexora_role' = 'organization'
      and organization_id::text = account.raw_app_meta_data->>'nexora_organization'
  ) then
    raise exception 'Email not enabled for NEXORA preview';
  end if;

  return null;
end;
$function$;

drop trigger nexora_preview_signup on auth.users;
create constraint trigger nexora_preview_signup
after insert on auth.users
deferrable initially deferred
for each row execute function nexora_private.check_preview_signup();
