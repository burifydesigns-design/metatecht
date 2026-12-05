create or replace function private.update_system_setting(p_setting_key text,p_value jsonb,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_old jsonb; v_sensitive boolean; v_text_value text;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.settings.manage') then
  raise exception 'Insufficient permission to change platform settings' using errcode='42501';
 end if;
 if length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A reason of at least 10 characters is required' using errcode='22023';
 end if;
 select setting_value,is_sensitive into v_old,v_sensitive from public.system_settings
 where setting_key=p_setting_key for update;
 if not found then raise exception 'Unknown setting key' using errcode='P0002'; end if;
 if v_sensitive then raise exception 'Sensitive settings cannot be changed through the dashboard' using errcode='42501'; end if;

 if p_setting_key in ('registration.enabled','maintenance.enabled') and jsonb_typeof(p_value)<>'boolean' then
  raise exception 'This setting requires a JSON boolean value' using errcode='22023';
 end if;
 if p_setting_key='platform.name' then
  if jsonb_typeof(p_value)<>'string' or length(trim(p_value #>> '{}')) not between 2 and 80 then
   raise exception 'Platform name must be a string between 2 and 80 characters' using errcode='22023';
  end if;
 end if;
 if p_setting_key='localization.default_timezone' then
  if jsonb_typeof(p_value)<>'string' then raise exception 'Default time zone must be an IANA identifier string' using errcode='22023'; end if;
  v_text_value:=p_value #>> '{}';
  if not exists(select 1 from pg_catalog.pg_timezone_names where name=v_text_value) then
   raise exception 'Default time zone must be a valid IANA time zone' using errcode='22023';
  end if;
 end if;
 if p_setting_key='communications.email_provider' and jsonb_typeof(p_value)<>'string' then
  raise exception 'Email provider status must be a string' using errcode='22023';
 end if;

 update public.system_settings set setting_value=p_value,updated_by=v_actor,updated_at=now()
 where setting_key=p_setting_key;
 perform private.write_admin_audit('settings.changed','system_setting',null,
  jsonb_build_object('key',p_setting_key,'value',v_old),
  jsonb_build_object('key',p_setting_key,'value',p_value),p_reason,'high');
end;
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path=pg_catalog,public as $$
declare v_registration_enabled boolean;
begin
 select (setting_value #>> '{}')::boolean into v_registration_enabled
 from public.system_settings where setting_key='registration.enabled';
 if coalesce(v_registration_enabled,true)=false then
  raise exception 'New account registration is currently disabled' using errcode='55000';
 end if;
 insert into public.profiles (id,full_name,contact_email)
 values (new.id,coalesce(new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'name'),new.email)
 on conflict (id) do nothing;
 insert into public.user_platform_roles(user_id,role)
 values(new.id,'user') on conflict(user_id) do nothing;
 return new;
end;
$$;
