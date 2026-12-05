-- Exposed RPCs use invoker rights. Privileged table access stays in narrowly scoped private helpers.
create or replace function private.get_admin_permissions()
returns text[] language sql stable security definer
set search_path=pg_catalog,public,private,auth as $$
 select case when coalesce(auth.jwt()->>'aal','aal1')='aal2'
  then coalesce(array_agg(distinct ap.permission_key),'{}'::text[])
  else '{}'::text[]
 end
 from public.admin_user_roles aur
 join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
 join public.admin_role_permissions arp on arp.role_id=aur.role_id
 join public.admin_permissions ap on ap.id=arp.permission_id
 where aur.user_id=auth.uid()
  and exists(select 1 from public.profiles pr where pr.id=auth.uid() and pr.account_status='active');
$$;
revoke all on function private.get_admin_permissions() from public,anon;
grant execute on function private.get_admin_permissions() to authenticated;

create or replace function public.get_admin_permissions()
returns text[] language sql stable security invoker
set search_path=pg_catalog,private
as $$ select private.get_admin_permissions(); $$;
revoke all on function public.get_admin_permissions() from public,anon;
grant execute on function public.get_admin_permissions() to authenticated;

create or replace function public.is_admin_user()
returns boolean language sql stable security invoker
set search_path=pg_catalog,private,auth
as $$ select private.is_admin_user(auth.uid()); $$;
revoke all on function public.is_admin_user() from public,anon;
grant execute on function public.is_admin_user() to authenticated;

create or replace function private.get_public_platform_settings()
returns jsonb language sql stable security definer
set search_path=pg_catalog,public as $$
 select coalesce(jsonb_object_agg(setting_key,setting_value),'{}'::jsonb)
 from public.system_settings
 where setting_key in ('platform.name','registration.enabled','maintenance.enabled','localization.default_timezone');
$$;
revoke all on function private.get_public_platform_settings() from public;
grant execute on function private.get_public_platform_settings() to anon,authenticated;

create or replace function public.get_public_platform_settings()
returns jsonb language sql stable security invoker
set search_path=pg_catalog,private
as $$ select private.get_public_platform_settings(); $$;
revoke all on function public.get_public_platform_settings() from public;
grant execute on function public.get_public_platform_settings() to anon,authenticated;

alter function public.record_user_export(integer,text) security invoker;
alter function public.record_audit_export(integer,text) security invoker;

revoke all on function private.write_admin_audit(text,text,uuid,jsonb,jsonb,text,text) from public,anon;
grant execute on function private.write_admin_audit(text,text,uuid,jsonb,jsonb,text,text) to authenticated;
