-- Store IANA time-zone identifiers, never fixed UTC offsets.
alter table public.profiles
  add column if not exists timezone text not null default 'UTC';

alter table public.profiles
  drop constraint if exists profiles_timezone_iana_check;

alter table public.profiles
  add constraint profiles_timezone_iana_check
  check (timezone = 'UTC' or timezone ~ '^[A-Za-z_+-]+(/[A-Za-z0-9_+.-]+)+$');

-- The preference is private: users can read and update their own value only.
grant select (timezone) on public.profiles to authenticated;
grant update (timezone) on public.profiles to authenticated;

