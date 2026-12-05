-- Organisation governance, member administration and ownership history.
create table if not exists public.organization_ownership_changes (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete restrict,
 previous_owner_id uuid not null references public.profiles(id) on delete restrict,
 new_owner_id uuid not null references public.profiles(id) on delete restrict,
 actor_id uuid references public.profiles(id) on delete set null,
 reason text not null,
 created_at timestamptz not null default now()
);
create index if not exists organization_ownership_changes_org_idx
 on public.organization_ownership_changes(organization_id,created_at desc);
alter table public.organization_ownership_changes enable row level security;
create policy organization_ownership_changes_read on public.organization_ownership_changes
 for select to authenticated
 using (private.has_admin_permission((select auth.uid()),'admin.organizations.read'));
revoke all on public.organization_ownership_changes from anon,authenticated;
grant select on public.organization_ownership_changes to authenticated;
revoke insert,update,delete on public.organization_ownership_changes from authenticated;

drop policy if exists organization_members_select on public.organization_members;
create policy organization_members_select on public.organization_members for select to authenticated
using (
 user_id=(select auth.uid())
 or private.is_org_member(organization_id,(select auth.uid()))
 or private.has_admin_permission((select auth.uid()),'admin.organizations.read')
);
drop policy if exists organization_members_insert on public.organization_members;
create policy organization_members_insert on public.organization_members for insert to authenticated
with check (
 private.has_org_role(organization_id,(select auth.uid()),array['owner','administrator']::public.org_role[])
);
drop policy if exists organization_members_update on public.organization_members;
create policy organization_members_update on public.organization_members for update to authenticated
using (private.has_org_role(organization_id,(select auth.uid()),array['owner','administrator']::public.org_role[]))
with check (private.has_org_role(organization_id,(select auth.uid()),array['owner','administrator']::public.org_role[]));
drop policy if exists organization_members_delete on public.organization_members;
create policy organization_members_delete on public.organization_members for delete to authenticated
using (
 user_id=(select auth.uid())
 or private.has_org_role(organization_id,(select auth.uid()),array['owner','administrator']::public.org_role[])
);

create or replace function private.guard_organization_owner_change()
returns trigger language plpgsql
set search_path=pg_catalog,public,private,auth as $$
declare v_reason text; v_actor uuid:=auth.uid();
begin
 if new.owner_id is distinct from old.owner_id then
  v_reason:=current_setting('metatecht.organization_owner_change_reason',true);
  if length(trim(coalesce(v_reason,'')))<10 then
   raise exception 'Organisation ownership changes must use the audited transfer workflow' using errcode='42501';
  end if;
  insert into public.organization_ownership_changes(organization_id,previous_owner_id,new_owner_id,actor_id,reason)
  values(old.id,old.owner_id,new.owner_id,v_actor,trim(v_reason));
  perform private.write_admin_audit('organization.owner.transferred','organization',old.id,
   jsonb_build_object('owner_id',old.owner_id),jsonb_build_object('owner_id',new.owner_id),v_reason,'high');
 end if;
 return new;
end;
$$;
revoke all on function private.guard_organization_owner_change() from public,anon,authenticated;
drop trigger if exists organizations_guard_owner_change on public.organizations;
create trigger organizations_guard_owner_change before update of owner_id on public.organizations
for each row execute function private.guard_organization_owner_change();

create or replace function private.set_organization_member_role(
 p_organization_id uuid,p_user_id uuid,p_role text,p_reason text
)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_old text;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.organizations.manage') then
  raise exception 'Insufficient permission to manage organisation members' using errcode='42501';
 end if;
 if p_user_id is null or p_role is null or p_role not in ('administrator','project_manager','member','viewer')
  or length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A valid member, non-owner role and reason of at least 10 characters are required' using errcode='22023';
 end if;
 if not exists(select 1 from public.organizations where id=p_organization_id) then
  raise exception 'Organisation not found' using errcode='P0002';
 end if;
 if not exists(select 1 from public.profiles where id=p_user_id) then
  raise exception 'Member profile not found' using errcode='P0002';
 end if;
 select role::text into v_old from public.organization_members
 where organization_id=p_organization_id and user_id=p_user_id for update;
 if v_old='owner' or exists(select 1 from public.organizations where id=p_organization_id and owner_id=p_user_id) then
  raise exception 'Transfer organisation ownership before changing the current owner role' using errcode='23514';
 end if;
 insert into public.organization_members(organization_id,user_id,role,invited_by,joined_at)
 values(p_organization_id,p_user_id,p_role::public.org_role,v_actor,now())
 on conflict(organization_id,user_id) do update set role=excluded.role,updated_at=now();
 perform private.write_admin_audit('organization.member.role.changed','organization_member',p_user_id,
  jsonb_build_object('organization_id',p_organization_id,'role',v_old),
  jsonb_build_object('organization_id',p_organization_id,'role',p_role),p_reason,'high');
end;
$$;

create or replace function private.remove_organization_member(
 p_organization_id uuid,p_user_id uuid,p_reason text
)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_old text;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.organizations.manage') then
  raise exception 'Insufficient permission to manage organisation members' using errcode='42501';
 end if;
 if length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A reason of at least 10 characters is required' using errcode='22023';
 end if;
 if exists(select 1 from public.organizations where id=p_organization_id and owner_id=p_user_id) then
  raise exception 'Transfer organisation ownership before removing its owner' using errcode='23514';
 end if;
 select role::text into v_old from public.organization_members
 where organization_id=p_organization_id and user_id=p_user_id for update;
 if not found then raise exception 'Organisation member not found' using errcode='P0002'; end if;
 delete from public.organization_members where organization_id=p_organization_id and user_id=p_user_id;
 perform private.write_admin_audit('organization.member.removed','organization_member',p_user_id,
  jsonb_build_object('organization_id',p_organization_id,'role',v_old),null,p_reason,'high');
end;
$$;

create or replace function private.transfer_organization_ownership(
 p_organization_id uuid,p_new_owner_id uuid,p_reason text
)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_old_owner uuid;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.organizations.manage') then
  raise exception 'Insufficient permission to transfer organisation ownership' using errcode='42501';
 end if;
 if p_new_owner_id is null or length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A new owner and reason of at least 10 characters are required' using errcode='22023';
 end if;
 if not exists(select 1 from public.profiles where id=p_new_owner_id) then
  raise exception 'The new owner must have a platform profile' using errcode='23503';
 end if;
 select owner_id into v_old_owner from public.organizations where id=p_organization_id for update;
 if not found then raise exception 'Organisation not found' using errcode='P0002'; end if;
 if v_old_owner=p_new_owner_id then raise exception 'The selected user is already the organisation owner' using errcode='22023'; end if;
 insert into public.organization_members(organization_id,user_id,role,invited_by,joined_at)
 values(p_organization_id,p_new_owner_id,'owner',v_actor,now())
 on conflict(organization_id,user_id) do update set role='owner',updated_at=now();
 insert into public.organization_members(organization_id,user_id,role,invited_by,joined_at)
 values(p_organization_id,v_old_owner,'administrator',v_actor,now())
 on conflict(organization_id,user_id) do update set role='administrator',updated_at=now();
 perform set_config('metatecht.organization_owner_change_reason',trim(p_reason),true);
 update public.organizations set owner_id=p_new_owner_id,updated_at=now() where id=p_organization_id;
end;
$$;

create or replace function public.set_organization_member_role(organization_id uuid,user_id uuid,role text,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.set_organization_member_role(organization_id,user_id,role,reason); $$;
create or replace function public.remove_organization_member(organization_id uuid,user_id uuid,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.remove_organization_member(organization_id,user_id,reason); $$;
create or replace function public.transfer_organization_ownership(organization_id uuid,new_owner_id uuid,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.transfer_organization_ownership(organization_id,new_owner_id,reason); $$;

revoke all on function private.set_organization_member_role(uuid,uuid,text,text) from public,anon;
revoke all on function private.remove_organization_member(uuid,uuid,text) from public,anon;
revoke all on function private.transfer_organization_ownership(uuid,uuid,text) from public,anon;
grant execute on function private.set_organization_member_role(uuid,uuid,text,text) to authenticated;
grant execute on function private.remove_organization_member(uuid,uuid,text) to authenticated;
grant execute on function private.transfer_organization_ownership(uuid,uuid,text) to authenticated;
revoke all on function public.set_organization_member_role(uuid,uuid,text,text) from public,anon;
revoke all on function public.remove_organization_member(uuid,uuid,text) from public,anon;
revoke all on function public.transfer_organization_ownership(uuid,uuid,text) from public,anon;
grant execute on function public.set_organization_member_role(uuid,uuid,text,text) to authenticated;
grant execute on function public.remove_organization_member(uuid,uuid,text) to authenticated;
grant execute on function public.transfer_organization_ownership(uuid,uuid,text) to authenticated;
