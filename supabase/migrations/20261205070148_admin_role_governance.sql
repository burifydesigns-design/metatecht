-- Controlled custom-role governance. System roles remain immutable.
alter table public.admin_roles add column if not exists is_active boolean not null default true;
alter table public.admin_roles add column if not exists updated_at timestamptz not null default now();
create index if not exists admin_roles_active_authority_idx on public.admin_roles(is_active,authority_level desc);

insert into public.admin_permissions(permission_key,description)
values ('admin.roles.manage','Create and manage custom administrative roles and permission grants.')
on conflict(permission_key) do update set description=excluded.description;
insert into public.admin_role_permissions(role_id,permission_id)
select r.id,p.id from public.admin_roles r cross join public.admin_permissions p
where r.role_key in ('platform_super_admin','platform_admin')
 and p.permission_key='admin.roles.manage'
on conflict do nothing;

create or replace function private.has_admin_permission(p_user_id uuid,p_permission_key text)
returns boolean language sql stable security definer
set search_path=pg_catalog,public,private as $$
 select p_user_id is not null and exists (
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
set search_path=pg_catalog,public,private as $$
 select uid is not null and exists (
  select 1 from public.admin_user_roles aur
  join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
  where aur.user_id=uid and ar.role_key in ('platform_super_admin','platform_admin')
   and exists(select 1 from public.profiles pr where pr.id=uid and pr.account_status='active')
 );
$$;

create or replace function public.get_admin_permissions()
returns text[] language sql stable security definer
set search_path=pg_catalog,public,private,auth as $$
 select coalesce(array_agg(distinct ap.permission_key),'{}'::text[])
 from public.admin_user_roles aur
 join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
 join public.admin_role_permissions arp on arp.role_id=aur.role_id
 join public.admin_permissions ap on ap.id=arp.permission_id
 where aur.user_id=auth.uid()
  and exists(select 1 from public.profiles pr where pr.id=auth.uid() and pr.account_status='active');
$$;

create or replace function private.write_admin_audit(
 p_action text,p_resource_type text,p_resource_id uuid default null,
 p_previous_value jsonb default null,p_new_value jsonb default null,
 p_reason text default null,p_severity text default 'info'
)
returns uuid language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_role text; v_id uuid;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.audit.write') then
  raise exception 'Insufficient permission to write administrative audit records' using errcode='42501';
 end if;
 select ar.role_key into v_role from public.admin_user_roles aur
 join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
 where aur.user_id=v_actor order by ar.authority_level desc limit 1;
 insert into public.admin_audit_logs(actor_id,actor_role,action,resource_type,resource_id,previous_value,new_value,reason,severity)
 values(v_actor,v_role,p_action,p_resource_type,p_resource_id,p_previous_value,p_new_value,
  nullif(trim(p_reason),''),p_severity) returning id into v_id;
 return v_id;
end;
$$;

create or replace function private.assign_admin_role(p_user_id uuid,p_role_key text,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_actor_level integer; v_target_level integer; v_role_id uuid; v_active boolean;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.roles.assign') then
  raise exception 'Insufficient permission to assign administrative roles' using errcode='42501';
 end if;
 if p_user_id is null or p_user_id=v_actor then raise exception 'Administrators cannot change their own role assignments' using errcode='22023'; end if;
 if not exists(select 1 from public.profiles where id=p_user_id and account_status='active') then
  raise exception 'Administrative roles can only be assigned to active accounts' using errcode='22023';
 end if;
 if length(trim(coalesce(p_reason,'')))<10 then raise exception 'A reason of at least 10 characters is required' using errcode='22023'; end if;
 select max(ar.authority_level) into v_actor_level from public.admin_user_roles aur
 join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true where aur.user_id=v_actor;
 select id,authority_level,is_active into v_role_id,v_target_level,v_active
 from public.admin_roles where role_key=p_role_key;
 if v_role_id is null or not v_active then raise exception 'Unknown or inactive administrative role' using errcode='22023'; end if;
 if v_target_level>=coalesce(v_actor_level,0) and not exists (
  select 1 from public.admin_user_roles aur join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
  where aur.user_id=v_actor and ar.role_key='platform_super_admin'
 ) then raise exception 'You cannot grant a role at or above your authority level' using errcode='42501'; end if;
 insert into public.admin_user_roles(user_id,role_id,granted_by) values(p_user_id,v_role_id,v_actor);
 perform private.write_admin_audit('admin.role.assigned','user',p_user_id,null,
  jsonb_build_object('role_key',p_role_key),p_reason,'high');
end;
$$;

create or replace function private.revoke_admin_role(p_user_id uuid,p_role_key text,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_actor_level integer; v_target_level integer; v_role_id uuid; v_super_count integer;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.roles.assign') then
  raise exception 'Insufficient permission to revoke administrative roles' using errcode='42501';
 end if;
 if p_user_id is null or p_user_id=v_actor then raise exception 'Administrators cannot change their own role assignments' using errcode='22023'; end if;
 if length(trim(coalesce(p_reason,'')))<10 then raise exception 'A reason of at least 10 characters is required' using errcode='22023'; end if;
 select max(ar.authority_level) into v_actor_level from public.admin_user_roles aur
 join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true where aur.user_id=v_actor;
 select id,authority_level into v_role_id,v_target_level from public.admin_roles where role_key=p_role_key;
 if v_role_id is null then raise exception 'Unknown administrative role' using errcode='22023'; end if;
 if v_target_level>=coalesce(v_actor_level,0) and not exists (
  select 1 from public.admin_user_roles aur join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
  where aur.user_id=v_actor and ar.role_key='platform_super_admin'
 ) then raise exception 'You cannot revoke a role at or above your authority level' using errcode='42501'; end if;
 if p_role_key='platform_super_admin' then
  select count(*) into v_super_count from public.admin_user_roles aur
  join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
  join public.profiles pr on pr.id=aur.user_id where ar.role_key='platform_super_admin' and pr.account_status='active';
  if v_super_count<=1 then raise exception 'The last active Super Administrator cannot be demoted or removed' using errcode='23514'; end if;
 end if;
 delete from public.admin_user_roles where user_id=p_user_id and role_id=v_role_id;
 if not found then raise exception 'The user does not hold this role' using errcode='P0002'; end if;
 perform private.write_admin_audit('admin.role.revoked','user',p_user_id,
  jsonb_build_object('role_key',p_role_key),null,p_reason,'high');
end;
$$;

create or replace function private.create_admin_role(
 p_role_key text,p_name text,p_description text,p_authority_level integer,
 p_permission_keys text[],p_reason text
)
returns uuid language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_actor_level integer; v_is_super boolean; v_id uuid;
 v_protected text[]:=array['admin.users.export','admin.roles.assign','admin.roles.manage','admin.security.read','admin.security.manage','admin.settings.read','admin.settings.manage','admin.audit.export','admin.roles.read','admin.finance.manage'];
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.roles.manage') then
  raise exception 'Insufficient permission to create administrative roles' using errcode='42501';
 end if;
 if p_role_key !~ '^[a-z][a-z0-9_]{2,49}$' or length(trim(coalesce(p_name,'')))<3
  or length(trim(coalesce(p_description,'')))<10 or p_authority_level<1
  or length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'Provide a valid role key, name, description, authority and reason' using errcode='22023';
 end if;
 select max(ar.authority_level),bool_or(ar.role_key='platform_super_admin') into v_actor_level,v_is_super
 from public.admin_user_roles aur join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
 where aur.user_id=v_actor;
 if p_authority_level>=coalesce(v_actor_level,0) then raise exception 'Custom role authority must be below your own' using errcode='42501'; end if;
 if coalesce(p_permission_keys,'{}') && v_protected and not coalesce(v_is_super,false) then
  raise exception 'Only the Super Administrator can grant protected permissions' using errcode='42501';
 end if;
 if exists(select 1 from unnest(coalesce(p_permission_keys,'{}')) k where not exists(select 1 from public.admin_permissions ap where ap.permission_key=k)) then
  raise exception 'One or more permission keys are invalid' using errcode='22023';
 end if;
 insert into public.admin_roles(role_key,name,description,authority_level,is_system,is_active)
 values(p_role_key,trim(p_name),trim(p_description),p_authority_level,false,true) returning id into v_id;
 insert into public.admin_role_permissions(role_id,permission_id)
 select v_id,ap.id from public.admin_permissions ap where ap.permission_key=any(coalesce(p_permission_keys,'{}'));
 perform private.write_admin_audit('admin.role.created','admin_role',v_id,null,
  jsonb_build_object('role_key',p_role_key,'name',p_name,'authority_level',p_authority_level,'permissions',p_permission_keys),p_reason,'high');
 return v_id;
end;
$$;

create or replace function private.update_admin_role(
 p_role_id uuid,p_name text,p_description text,p_authority_level integer,
 p_permission_keys text[],p_is_active boolean,p_reason text
)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_actor_level integer; v_is_super boolean; v_old record;
 v_protected text[]:=array['admin.users.export','admin.roles.assign','admin.roles.manage','admin.security.read','admin.security.manage','admin.settings.read','admin.settings.manage','admin.audit.export','admin.roles.read','admin.finance.manage'];
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.roles.manage') then
  raise exception 'Insufficient permission to update administrative roles' using errcode='42501';
 end if;
 if length(trim(coalesce(p_name,'')))<3 or length(trim(coalesce(p_description,'')))<10
  or p_authority_level<1 or p_reason is null or length(trim(p_reason))<10 then
  raise exception 'Provide a valid name, description, authority and reason' using errcode='22023';
 end if;
 select max(ar.authority_level),bool_or(ar.role_key='platform_super_admin') into v_actor_level,v_is_super
 from public.admin_user_roles aur join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
 where aur.user_id=v_actor;
 select id,role_key,name,description,authority_level,is_system,is_active into v_old
 from public.admin_roles where id=p_role_id for update;
 if not found then raise exception 'Role not found' using errcode='P0002'; end if;
 if v_old.is_system then raise exception 'System roles cannot be edited' using errcode='42501'; end if;
 if v_old.authority_level>=coalesce(v_actor_level,0) and not coalesce(v_is_super,false) then
  raise exception 'You cannot edit a role at or above your authority level' using errcode='42501';
 end if;
 if p_authority_level>=coalesce(v_actor_level,0) then raise exception 'Custom role authority must remain below your own' using errcode='42501'; end if;
 if coalesce(p_permission_keys,'{}') && v_protected and not coalesce(v_is_super,false) then
  raise exception 'Only the Super Administrator can grant protected permissions' using errcode='42501';
 end if;
 if exists(select 1 from unnest(coalesce(p_permission_keys,'{}')) k where not exists(select 1 from public.admin_permissions ap where ap.permission_key=k)) then
  raise exception 'One or more permission keys are invalid' using errcode='22023';
 end if;
 update public.admin_roles set name=trim(p_name),description=trim(p_description),
  authority_level=p_authority_level,is_active=p_is_active,updated_at=now() where id=p_role_id;
 delete from public.admin_role_permissions where role_id=p_role_id;
 insert into public.admin_role_permissions(role_id,permission_id)
 select p_role_id,ap.id from public.admin_permissions ap where ap.permission_key=any(coalesce(p_permission_keys,'{}'));
 perform private.write_admin_audit(case when p_is_active then 'admin.role.updated' else 'admin.role.deactivated' end,
  'admin_role',p_role_id,
  jsonb_build_object('name',v_old.name,'description',v_old.description,'authority_level',v_old.authority_level,'is_active',v_old.is_active),
  jsonb_build_object('name',p_name,'description',p_description,'authority_level',p_authority_level,'is_active',p_is_active,'permissions',p_permission_keys),
  p_reason,'high');
end;
$$;

create or replace function private.delete_admin_role(p_role_id uuid,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_actor_level integer; v_is_super boolean; v_role record; v_assignments integer;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.roles.manage') then
  raise exception 'Insufficient permission to delete administrative roles' using errcode='42501';
 end if;
 if length(trim(coalesce(p_reason,'')))<10 then raise exception 'A reason of at least 10 characters is required' using errcode='22023'; end if;
 select max(ar.authority_level),bool_or(ar.role_key='platform_super_admin') into v_actor_level,v_is_super
 from public.admin_user_roles aur join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
 where aur.user_id=v_actor;
 select id,role_key,name,authority_level,is_system into v_role from public.admin_roles where id=p_role_id for update;
 if not found then raise exception 'Role not found' using errcode='P0002'; end if;
 if v_role.is_system then raise exception 'System roles cannot be deleted' using errcode='42501'; end if;
 if v_role.authority_level>=coalesce(v_actor_level,0) and not coalesce(v_is_super,false) then
  raise exception 'You cannot delete a role at or above your authority level' using errcode='42501';
 end if;
 select count(*) into v_assignments from public.admin_user_roles where role_id=p_role_id;
 if v_assignments>0 then raise exception 'This role still has assignments. Deactivate it or reassign its users before deletion.' using errcode='23503'; end if;
 delete from public.admin_role_permissions where role_id=p_role_id;
 delete from public.admin_roles where id=p_role_id;
 perform private.write_admin_audit('admin.role.deleted','admin_role',p_role_id,
  jsonb_build_object('role_key',v_role.role_key,'name',v_role.name),null,p_reason,'high');
end;
$$;

create or replace function public.create_admin_role(role_key text,name text,description text,authority_level integer,permission_keys text[],reason text)
returns uuid language sql security invoker set search_path=pg_catalog,private
as $$ select private.create_admin_role(role_key,name,description,authority_level,permission_keys,reason); $$;
create or replace function public.update_admin_role(role_id uuid,name text,description text,authority_level integer,permission_keys text[],is_active boolean,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.update_admin_role(role_id,name,description,authority_level,permission_keys,is_active,reason); $$;
create or replace function public.delete_admin_role(role_id uuid,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.delete_admin_role(role_id,reason); $$;

revoke all on function private.create_admin_role(text,text,text,integer,text[],text) from public,anon;
revoke all on function private.update_admin_role(uuid,text,text,integer,text[],boolean,text) from public,anon;
revoke all on function private.delete_admin_role(uuid,text) from public,anon;
grant execute on function private.create_admin_role(text,text,text,integer,text[],text) to authenticated;
grant execute on function private.update_admin_role(uuid,text,text,integer,text[],boolean,text) to authenticated;
grant execute on function private.delete_admin_role(uuid,text) to authenticated;
revoke all on function public.create_admin_role(text,text,text,integer,text[],text) from public,anon;
revoke all on function public.update_admin_role(uuid,text,text,integer,text[],boolean,text) from public,anon;
revoke all on function public.delete_admin_role(uuid,text) from public,anon;
grant execute on function public.create_admin_role(text,text,text,integer,text[],text) to authenticated;
grant execute on function public.update_admin_role(uuid,text,text,integer,text[],boolean,text) to authenticated;
grant execute on function public.delete_admin_role(uuid,text) to authenticated;
