create schema if not exists nexora_private;
create table nexora_private.preview_emails (
  email text primary key check (email = lower(email))
);
alter table nexora_private.preview_emails enable row level security;

create function nexora_private.check_preview_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from nexora_private.preview_emails allowed
    where allowed.email = lower(new.email)
  ) then
    raise exception 'Email not enabled for NEXORA preview';
  end if;
  return new;
end;
$$;

create trigger nexora_preview_signup
before insert on auth.users
for each row execute function nexora_private.check_preview_signup();
