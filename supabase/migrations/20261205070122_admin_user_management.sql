-- Account lifecycle, session revocation and privacy-aware user export.
alter table public.profiles
  add column if not exists account_status text not null default 'active';
do $$
begin
  alter table public.profiles add constraint profiles_account_status_check
    check (account_status in ('active','suspended','deactivated','restricted'));
exception when duplicate_object then null;
end $$;
update public.profiles
set account_status=case when is_suspended then 'suspended' else 'active' end
where account_status is null or (account_status='active' and is_suspended=true);
create index if not exists profiles_account_status_idx on public.profiles(account_status,created_at desc);

create or replace function private.set_user_account_status(p_user_id uuid,p_status text,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare
 v_actor uuid:=auth.uid(); v_actor_level integer; v_target_level integer;
 v_old_status text; v_super_count integer; v_banned boolean;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.users.manage') then
  raise exception 'Insufficient permission to manage platform users' using errcode='42501';
 end if;
 if p_user_id is null or p_user_id=v_actor then
  raise exception 'Administrators cannot change their own account status' using errcode='22023';
 end if;
 if p_status is null or p_status not in ('active','suspended','deactivated','restricted')
  or length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A valid account status and reason of at least 10 characters are required' using errcode='22023';
 end if;
 select max(ar.authority_level) into v_actor_level from public.admin_user_roles aur
 join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true where aur.user_id=v_actor;
 select coalesce(max(ar.authority_level),0) into v_target_level from public.admin_user_roles aur
 join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true where aur.user_id=p_user_id;
 if v_target_level>=coalesce(v_actor_level,0) and not exists (
  select 1 from public.admin_user_roles aur join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
  where aur.user_id=v_actor and ar.role_key='platform_super_admin'
 ) then raise exception 'You cannot change an account at or above your authority level' using errcode='42501'; end if;
 select account_status into v_old_status from public.profiles where id=p_user_id for update;
 if not found then raise exception 'User profile not found' using errcode='P0002'; end if;
 if p_status<>'active' and exists (
  select 1 from public.admin_user_roles aur join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
  where aur.user_id=p_user_id and ar.role_key='platform_super_admin'
 ) then
  select count(*) into v_super_count from public.admin_user_roles aur
  join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true join public.profiles pr on pr.id=aur.user_id
  where ar.role_key='platform_super_admin' and pr.account_status='active';
  if v_super_count<=1 then raise exception 'The last active Super Administrator cannot be suspended, restricted or deactivated' using errcode='23514'; end if;
 end if;
 v_banned:=p_status<>'active';
 update public.profiles set account_status=p_status,is_suspended=v_banned,
  suspended_reason=case when v_banned then trim(p_reason) else null end,updated_at=now()
 where id=p_user_id;
 update auth.users set banned_until=case when v_banned then now()+interval '100 years' else null end,
  updated_at=now() where id=p_user_id;
 perform private.write_admin_audit('user.account_status.changed','user',p_user_id,
  jsonb_build_object('account_status',v_old_status),
  jsonb_build_object('account_status',p_status),p_reason,
  case when p_status='active' then 'warning' else 'high' end);
end;
$$;

create or replace function private.set_user_suspension(p_user_id uuid,p_suspended boolean,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
begin
 perform private.set_user_account_status(p_user_id,case when p_suspended then 'suspended' else 'active' end,p_reason);
end;
$$;

create or replace function private.record_user_session_revocation(p_user_id uuid,p_reason text)
returns integer language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_actor_level integer; v_target_level integer;
 v_sessions integer:=0; v_tokens integer:=0;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.users.manage') then
  raise exception 'Insufficient permission to revoke user sessions' using errcode='42501';
 end if;
 if p_user_id is null or p_user_id=v_actor or length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'Choose another account and provide a reason of at least 10 characters' using errcode='22023';
 end if;
 select max(ar.authority_level) into v_actor_level from public.admin_user_roles aur
 join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true where aur.user_id=v_actor;
 select coalesce(max(ar.authority_level),0) into v_target_level from public.admin_user_roles aur
 join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true where aur.user_id=p_user_id;
 if v_target_level>=coalesce(v_actor_level,0) and not exists (
  select 1 from public.admin_user_roles aur join public.admin_roles ar on ar.id=aur.role_id and ar.is_active=true
  where aur.user_id=v_actor and ar.role_key='platform_super_admin'
 ) then raise exception 'You cannot revoke sessions for an account at or above your authority level' using errcode='42501'; end if;
 update auth.refresh_tokens set revoked=true,updated_at=now()
 where user_id=p_user_id::text and revoked=false;
 get diagnostics v_tokens=row_count;
 delete from auth.sessions where user_id=p_user_id;
 get diagnostics v_sessions=row_count;
 perform private.write_admin_audit('user.sessions.revoked','user',p_user_id,null,
  jsonb_build_object('sessions_deleted',v_sessions,'refresh_tokens_revoked',v_tokens),
  p_reason,'high');
 return v_sessions;
end;
$$;

create or replace function public.set_user_account_status(target_user_id uuid,status text,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.set_user_account_status(target_user_id,status,reason); $$;
create or replace function public.record_user_session_revocation(target_user_id uuid,reason text)
returns integer language sql security invoker set search_path=pg_catalog,private
as $$ select private.record_user_session_revocation(target_user_id,reason); $$;
create or replace function public.record_user_export(row_count integer,reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
begin
 if not private.has_admin_permission((select auth.uid()),'admin.users.export')
  or not private.has_admin_permission((select auth.uid()),'admin.audit.write') then
  raise exception 'Insufficient permission to export user records' using errcode='42501';
 end if;
 if row_count<0 or length(trim(coalesce(reason,'')))<10 then
  raise exception 'A valid row count and export reason are required' using errcode='22023';
 end if;
 perform private.write_admin_audit('user.data.exported','user_export',null,null,
  jsonb_build_object('row_count',row_count,'fields','id,name,email,country,account_type,status,created_at,admin_roles'),
  reason,'warning');
end;
$$;

revoke all on function private.set_user_account_status(uuid,text,text) from public,anon;
revoke all on function private.record_user_session_revocation(uuid,text) from public,anon;
grant execute on function private.set_user_account_status(uuid,text,text) to authenticated;
grant execute on function private.record_user_session_revocation(uuid,text) to authenticated;
revoke all on function public.set_user_account_status(uuid,text,text) from public,anon;
revoke all on function public.record_user_session_revocation(uuid,text) from public,anon;
revoke all on function public.record_user_export(integer,text) from public,anon;
grant execute on function public.set_user_account_status(uuid,text,text) to authenticated;
grant execute on function public.record_user_session_revocation(uuid,text) to authenticated;
grant execute on function public.record_user_export(integer,text) to authenticated;
