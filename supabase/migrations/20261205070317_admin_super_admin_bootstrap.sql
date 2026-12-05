grant usage on schema private to service_role;
create table if not exists private.admin_bootstrap_state (
 singleton boolean primary key default true check(singleton=true),
 completed_at timestamptz,
 bootstrapped_user_id uuid references public.profiles(id) on delete set null
);
insert into private.admin_bootstrap_state(singleton) values(true) on conflict(singleton) do nothing;
alter table private.admin_bootstrap_state enable row level security;
revoke all on private.admin_bootstrap_state from public,anon,authenticated;

create or replace function private.bootstrap_initial_super_admin(p_user_id uuid,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_role_id uuid; v_completed timestamptz;
begin
 if coalesce(auth.role(),'')<>'service_role' then
  raise exception 'Initial Super Administrator bootstrap is restricted to the service role' using errcode='42501';
 end if;
 if p_user_id is null or length(trim(coalesce(p_reason,'')))<20 then
  raise exception 'A valid user and detailed bootstrap reason are required' using errcode='22023';
 end if;
 select completed_at into v_completed from private.admin_bootstrap_state where singleton=true for update;
 if v_completed is not null or exists(
  select 1 from public.admin_user_roles aur join public.admin_roles ar on ar.id=aur.role_id
  where ar.role_key='platform_super_admin'
 ) then
  raise exception 'Initial Super Administrator bootstrap has already been completed' using errcode='23505';
 end if;
 if not exists(
  select 1 from auth.users au join public.profiles pr on pr.id=au.id
  where au.id=p_user_id and au.email_confirmed_at is not null and pr.account_status='active'
 ) then
  raise exception 'The selected account must exist, have a confirmed email and be active' using errcode='22023';
 end if;
 select id into v_role_id from public.admin_roles where role_key='platform_super_admin' and is_active=true;
 if v_role_id is null then raise exception 'Platform Super Administrator role is unavailable' using errcode='P0002'; end if;

 insert into public.admin_user_roles(user_id,role_id,granted_by)
 values(p_user_id,v_role_id,null);
 update private.admin_bootstrap_state set completed_at=now(),bootstrapped_user_id=p_user_id where singleton=true;
 insert into public.admin_audit_logs(actor_id,actor_role,action,resource_type,resource_id,previous_value,new_value,reason,severity)
 values(null,'system','admin.bootstrap.super_admin','user',p_user_id,null,
  jsonb_build_object('role_key','platform_super_admin'),
  trim(p_reason),'critical');
end;
$$;
revoke all on function private.bootstrap_initial_super_admin(uuid,text) from public,anon,authenticated;
grant execute on function private.bootstrap_initial_super_admin(uuid,text) to service_role;

create or replace function public.bootstrap_initial_super_admin(user_id uuid,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.bootstrap_initial_super_admin(user_id,reason); $$;
revoke all on function public.bootstrap_initial_super_admin(uuid,text) from public,anon,authenticated;
grant execute on function public.bootstrap_initial_super_admin(uuid,text) to service_role;
