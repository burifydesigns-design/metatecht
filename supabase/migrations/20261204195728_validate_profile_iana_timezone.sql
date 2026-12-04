create or replace function private.validate_profile_timezone()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_timezone_names
    where name = new.timezone
  ) then
    raise exception 'Invalid IANA time zone: %', new.timezone
      using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke all on function private.validate_profile_timezone() from public, anon, authenticated;

drop trigger if exists profiles_validate_timezone on public.profiles;
create trigger profiles_validate_timezone
before insert or update of timezone on public.profiles
for each row execute function private.validate_profile_timezone();

