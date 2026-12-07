-- Preserve the account type selected during Supabase Auth registration.
-- Keep the platform registration gate and default-user role bootstrap intact.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_registration_enabled boolean;
  v_requested_account_type text;
  v_account_type public.account_type;
begin
  select (setting_value #>> '{}')::boolean
    into v_registration_enabled
  from public.system_settings
  where setting_key = 'registration.enabled';

  if coalesce(v_registration_enabled, true) = false then
    raise exception 'New account registration is currently disabled'
      using errcode = '55000';
  end if;

  v_requested_account_type := new.raw_user_meta_data->>'account_type';
  if v_requested_account_type in (
    'individual', 'organization', 'client', 'student', 'supplier', 'contractor', 'other'
  ) then
    v_account_type := v_requested_account_type::public.account_type;
  else
    v_account_type := null;
  end if;

  insert into public.profiles (id, account_type, full_name, contact_email)
  values (
    new.id,
    v_account_type,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.email
  )
  on conflict (id) do nothing;

  insert into public.user_platform_roles (user_id, role)
  values (new.id, 'user')
  on conflict (user_id) do nothing;

  return new;
end;
$$;
