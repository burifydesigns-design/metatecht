create or replace function private.is_admin_user(p_user_id uuid)
returns boolean language sql stable security definer
set search_path=pg_catalog,public,private as $$
 select p_user_id is not null
  and exists(select 1 from public.profiles pr where pr.id=p_user_id and pr.account_status='active')
  and exists(
   select 1 from public.admin_user_roles aur
   join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
   where aur.user_id=p_user_id
  );
$$;
create or replace function public.is_admin_user()
returns boolean language sql stable security definer
set search_path=pg_catalog,public,private,auth as $$
 select private.is_admin_user(auth.uid());
$$;
revoke all on function private.is_admin_user(uuid) from public,anon,authenticated;
grant execute on function private.is_admin_user(uuid) to authenticated;
revoke all on function public.is_admin_user() from public,anon;
grant execute on function public.is_admin_user() to authenticated;

create or replace function private.has_admin_permission(p_user_id uuid,p_permission_key text)
returns boolean language sql stable security definer
set search_path=pg_catalog,public,private,auth as $$
 select p_user_id is not null
  and coalesce(auth.jwt()->>'aal','aal1')='aal2'
  and exists (
   select 1 from public.admin_user_roles aur
   join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
   join public.admin_role_permissions arp on arp.role_id=aur.role_id
   join public.admin_permissions ap on ap.id=arp.permission_id
   where aur.user_id=p_user_id and ap.permission_key=p_permission_key
    and exists(select 1 from public.profiles pr where pr.id=p_user_id and pr.account_status='active')
  );
$$;

create or replace function private.is_platform_admin(uid uuid)
returns boolean language sql stable security definer
set search_path=pg_catalog,public,private,auth as $$
 select uid is not null and coalesce(auth.jwt()->>'aal','aal1')='aal2' and exists (
  select 1 from public.admin_user_roles aur
  join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
  where aur.user_id=uid and ar.role_key in ('platform_super_admin','platform_admin')
   and exists(select 1 from public.profiles pr where pr.id=uid and pr.account_status='active')
 );
$$;

create or replace function public.get_admin_permissions()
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
