-- Additive administrative RBAC foundation for Metatecht.
create table if not exists public.admin_roles (
  id uuid primary key default gen_random_uuid(),
  role_key text not null unique check (role_key ~ '^[a-z][a-z0-9_]*$'),
  name text not null,
  description text,
  authority_level integer not null check (authority_level between 1 and 100),
  is_system boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.admin_permissions (
  id uuid primary key default gen_random_uuid(),
  permission_key text not null unique,
  description text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.admin_role_permissions (
  role_id uuid not null references public.admin_roles(id) on delete cascade,
  permission_id uuid not null references public.admin_permissions(id) on delete cascade,
  primary key (role_id, permission_id)
);
create table if not exists public.admin_user_roles (
  user_id uuid not null references public.profiles(id) on delete restrict,
  role_id uuid not null references public.admin_roles(id) on delete restrict,
  granted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role_id)
);
create index if not exists admin_user_roles_role_idx on public.admin_user_roles(role_id);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text,
  action text not null,
  resource_type text not null,
  resource_id uuid,
  previous_value jsonb,
  new_value jsonb,
  reason text,
  severity text not null default 'info' check (severity in ('info','warning','high','critical')),
  request_id text,
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_logs_created_idx on public.admin_audit_logs(created_at desc);
create index if not exists admin_audit_logs_actor_idx on public.admin_audit_logs(actor_id, created_at desc);

create table if not exists public.professional_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  professional_category text not null,
  qualification_title text,
  qualification_institution text,
  registration_number text,
  licensing_body text,
  country_of_registration text not null,
  document_path text not null,
  document_issue_date date,
  document_expiry_date date,
  status text not null default 'pending'
    check (status in ('pending','under_review','approved','rejected','additional_documents_requested','expired')),
  reviewer_id uuid references public.profiles(id) on delete set null,
  review_reason text,
  requested_documents text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (document_expiry_date is null or document_issue_date is null or document_expiry_date >= document_issue_date)
);
create index if not exists professional_verifications_status_idx on public.professional_verifications(status, submitted_at);
create index if not exists professional_verifications_user_idx on public.professional_verifications(user_id, submitted_at desc);

create table if not exists public.organization_verifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  submitted_by uuid not null references public.profiles(id) on delete restrict,
  registration_number text,
  regulatory_body text,
  country_of_registration text not null,
  document_path text not null,
  status text not null default 'pending'
    check (status in ('pending','under_review','approved','rejected','additional_documents_requested','expired')),
  reviewer_id uuid references public.profiles(id) on delete set null,
  review_reason text,
  requested_documents text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists organization_verifications_status_idx on public.organization_verifications(status, submitted_at);

insert into public.admin_roles (role_key,name,description,authority_level) values
 ('platform_super_admin','Platform Super Administrator','Full platform authority and role governance.',100),
 ('platform_admin','Platform Administrator','Operational administration across the platform.',80),
 ('operations_admin','Operations Administrator','Manages day-to-day organisation, project and marketplace operations.',65),
 ('verification_officer','Verification Officer','Reviews professional and organisation verification submissions.',45),
 ('support_agent','Support Agent','Manages support tickets and user assistance.',40),
 ('finance_admin','Finance Administrator','Manages supported finance and subscription operations.',40),
 ('content_moderator','Content Moderator','Moderates published content and announcements.',40),
 ('analyst','Platform Analyst','Reads permission-scoped analytics and audit reports.',30)
on conflict (role_key) do update set name=excluded.name,description=excluded.description,authority_level=excluded.authority_level;

insert into public.admin_permissions (permission_key,description) values
 ('admin.dashboard.view','View the administrative overview.'),
 ('admin.users.read','View platform user records.'),
 ('admin.users.manage','Suspend and reactivate platform accounts.'),
 ('admin.users.export','Export privacy-scoped platform user records.'),
 ('admin.organizations.read','View organisation records.'),
 ('admin.organizations.manage','Manage organisation records.'),
 ('admin.projects.read','View platform projects.'),
 ('admin.projects.manage','Manage platform projects.'),
 ('admin.verifications.read','View verification submissions and status.'),
 ('admin.verifications.review','Review verification submissions.'),
 ('admin.opportunities.read','View marketplace and opportunity listings.'),
 ('admin.opportunities.manage','Manage marketplace and opportunity listings.'),
 ('admin.moderation.read','View moderation reports and history.'),
 ('admin.moderation.manage','Resolve reports and moderate content.'),
 ('admin.support.read','View support tickets.'),
 ('admin.support.manage','Manage support tickets.'),
 ('admin.finance.read','View finance and subscription information.'),
 ('admin.finance.manage','Manage supported finance operations.'),
 ('admin.communication.manage','Manage announcements and platform communications.'),
 ('admin.security.read','View security events and audit information.'),
 ('admin.security.manage','Manage security controls and sessions.'),
 ('admin.settings.read','View platform configuration.'),
 ('admin.settings.manage','Change platform configuration.'),
 ('admin.analytics.read','View permission-scoped analytics and reports.'),
 ('admin.audit.read','Read administrative audit records.'),
 ('admin.audit.export','Export permitted audit records.'),
 ('admin.audit.write','Write administrative audit records.'),
 ('admin.roles.read','View administrative roles and assignments.'),
 ('admin.roles.assign','Assign or revoke roles within the actor authority level.')
on conflict (permission_key) do update set description=excluded.description;

insert into public.admin_role_permissions(role_id,permission_id)
select r.id,p.id from public.admin_roles r cross join public.admin_permissions p
where r.role_key='platform_super_admin' on conflict do nothing;

insert into public.admin_role_permissions(role_id,permission_id)
select r.id,p.id from public.admin_roles r join public.admin_permissions p
on p.permission_key in (
 'admin.dashboard.view','admin.users.read','admin.users.manage','admin.users.export',
 'admin.organizations.read','admin.organizations.manage','admin.projects.read','admin.projects.manage',
 'admin.verifications.read','admin.verifications.review','admin.opportunities.read','admin.opportunities.manage',
 'admin.moderation.read','admin.moderation.manage','admin.support.read','admin.support.manage',
 'admin.finance.read','admin.communication.manage','admin.analytics.read','admin.audit.read',
 'admin.audit.export','admin.audit.write','admin.roles.read','admin.roles.assign','admin.settings.read','admin.security.read'
) where r.role_key='platform_admin' on conflict do nothing;

insert into public.admin_role_permissions(role_id,permission_id)
select r.id,p.id from public.admin_roles r join public.admin_permissions p
on p.permission_key in ('admin.dashboard.view','admin.moderation.read','admin.moderation.manage','admin.communication.manage')
where r.role_key='content_moderator' on conflict do nothing;
insert into public.admin_role_permissions(role_id,permission_id)
select r.id,p.id from public.admin_roles r join public.admin_permissions p
on p.permission_key in (
 'admin.dashboard.view','admin.users.read','admin.users.manage',
 'admin.organizations.read','admin.organizations.manage',
 'admin.projects.read','admin.projects.manage','admin.opportunities.read','admin.opportunities.manage',
 'admin.moderation.read','admin.moderation.manage','admin.analytics.read','admin.audit.read'
) where r.role_key='operations_admin' on conflict do nothing;
insert into public.admin_role_permissions(role_id,permission_id)
select r.id,p.id from public.admin_roles r join public.admin_permissions p
on p.permission_key in ('admin.dashboard.view','admin.verifications.read','admin.verifications.review')
where r.role_key='verification_officer' on conflict do nothing;
insert into public.admin_role_permissions(role_id,permission_id)
select r.id,p.id from public.admin_roles r join public.admin_permissions p
on p.permission_key in ('admin.dashboard.view','admin.support.read','admin.support.manage')
where r.role_key='support_agent' on conflict do nothing;
insert into public.admin_role_permissions(role_id,permission_id)
select r.id,p.id from public.admin_roles r join public.admin_permissions p
on p.permission_key in ('admin.dashboard.view','admin.finance.read','admin.finance.manage')
where r.role_key='finance_admin' on conflict do nothing;
insert into public.admin_role_permissions(role_id,permission_id)
select r.id,p.id from public.admin_roles r join public.admin_permissions p
on p.permission_key in ('admin.dashboard.view','admin.analytics.read','admin.audit.read')
where r.role_key='analyst' on conflict do nothing;

-- Carry forward existing admin/moderator access without elevating ordinary accounts.
insert into public.admin_user_roles(user_id,role_id,granted_by)
select upr.user_id,ar.id,upr.granted_by
from public.user_platform_roles upr
join public.admin_roles ar on ar.role_key=case upr.role::text
 when 'admin' then 'platform_admin' when 'moderator' then 'content_moderator' else null end
where upr.role::text in ('admin','moderator')
on conflict do nothing;

create or replace function private.has_admin_permission(p_user_id uuid,p_permission_key text)
returns boolean language sql stable security definer
set search_path=pg_catalog,public,private as $$
 select p_user_id is not null and exists (
  select 1 from public.admin_user_roles aur
  join public.admin_role_permissions arp on arp.role_id=aur.role_id
  join public.admin_permissions ap on ap.id=arp.permission_id
  where aur.user_id=p_user_id and ap.permission_key=p_permission_key
 );
$$;

create or replace function private.is_platform_admin(uid uuid)
returns boolean language sql stable security definer
set search_path=pg_catalog,public,private as $$
 select uid is not null and exists (
  select 1 from public.admin_user_roles aur
  join public.admin_roles ar on ar.id=aur.role_id
  where aur.user_id=uid and ar.role_key in ('platform_super_admin','platform_admin')
 );
$$;

revoke all on function private.has_admin_permission(uuid,text) from public,anon;
revoke all on function private.is_platform_admin(uuid) from public,anon;
grant execute on function private.has_admin_permission(uuid,text) to authenticated;
grant execute on function private.is_platform_admin(uuid) to authenticated;

create or replace function public.has_admin_permission(permission_key text)
returns boolean language sql stable security invoker
set search_path=pg_catalog,private,auth as $$
 select private.has_admin_permission((select auth.uid()),permission_key);
$$;
revoke all on function public.has_admin_permission(text) from public,anon;
grant execute on function public.has_admin_permission(text) to authenticated;

create or replace function public.get_admin_permissions()
returns text[] language sql stable security definer
set search_path=pg_catalog,public,private,auth as $$
 select coalesce(array_agg(distinct ap.permission_key),'{}'::text[])
 from public.admin_user_roles aur
 join public.admin_role_permissions arp on arp.role_id=aur.role_id
 join public.admin_permissions ap on ap.id=arp.permission_id
 where aur.user_id=auth.uid();
$$;
revoke all on function public.get_admin_permissions() from public,anon;
grant execute on function public.get_admin_permissions() to authenticated;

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
 join public.admin_roles ar on ar.id=aur.role_id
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
declare v_actor uuid:=auth.uid(); v_actor_level integer; v_target_level integer; v_role_id uuid;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.roles.assign') then
  raise exception 'Insufficient permission to assign administrative roles' using errcode='42501';
 end if;
 if p_user_id is null or p_user_id=v_actor then
  raise exception 'Administrators cannot change their own role assignments' using errcode='22023';
 end if;
 if length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A reason of at least 10 characters is required' using errcode='22023';
 end if;
 select max(ar.authority_level) into v_actor_level from public.admin_user_roles aur
 join public.admin_roles ar on ar.id=aur.role_id where aur.user_id=v_actor;
 select id,authority_level into v_role_id,v_target_level from public.admin_roles where role_key=p_role_key;
 if v_role_id is null then raise exception 'Unknown administrative role' using errcode='22023'; end if;
 if v_target_level>=coalesce(v_actor_level,0) and not exists (
  select 1 from public.admin_user_roles aur join public.admin_roles ar on ar.id=aur.role_id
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
declare v_actor uuid:=auth.uid(); v_actor_level integer; v_target_level integer;
 v_role_id uuid; v_super_count integer;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.roles.assign') then
  raise exception 'Insufficient permission to revoke administrative roles' using errcode='42501';
 end if;
 if p_user_id is null or p_user_id=v_actor then
  raise exception 'Administrators cannot change their own role assignments' using errcode='22023';
 end if;
 if length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A reason of at least 10 characters is required' using errcode='22023';
 end if;
 select max(ar.authority_level) into v_actor_level from public.admin_user_roles aur
 join public.admin_roles ar on ar.id=aur.role_id where aur.user_id=v_actor;
 select id,authority_level into v_role_id,v_target_level from public.admin_roles where role_key=p_role_key;
 if v_role_id is null then raise exception 'Unknown administrative role' using errcode='22023'; end if;
 if v_target_level>=coalesce(v_actor_level,0) and not exists (
  select 1 from public.admin_user_roles aur join public.admin_roles ar on ar.id=aur.role_id
  where aur.user_id=v_actor and ar.role_key='platform_super_admin'
 ) then raise exception 'You cannot revoke a role at or above your authority level' using errcode='42501'; end if;
 if p_role_key='platform_super_admin' then
  select count(*) into v_super_count from public.admin_user_roles aur
  join public.admin_roles ar on ar.id=aur.role_id join public.profiles pr on pr.id=aur.user_id
  where ar.role_key='platform_super_admin' and pr.is_suspended=false;
  if v_super_count<=1 then raise exception 'The last active Super Administrator cannot be demoted or removed' using errcode='23514'; end if;
 end if;
 delete from public.admin_user_roles where user_id=p_user_id and role_id=v_role_id;
 if not found then raise exception 'The user does not hold this role' using errcode='P0002'; end if;
 perform private.write_admin_audit('admin.role.revoked','user',p_user_id,
  jsonb_build_object('role_key',p_role_key),null,p_reason,'high');
end;
$$;

create or replace function private.set_user_suspension(p_user_id uuid,p_suspended boolean,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_actor_level integer; v_target_level integer;
 v_old boolean; v_super_count integer;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.users.manage') then
  raise exception 'Insufficient permission to manage platform users' using errcode='42501';
 end if;
 if p_user_id is null or p_user_id=v_actor then
  raise exception 'Administrators cannot suspend or reactivate their own account' using errcode='22023';
 end if;
 if length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A reason of at least 10 characters is required' using errcode='22023';
 end if;
 select max(ar.authority_level) into v_actor_level from public.admin_user_roles aur
 join public.admin_roles ar on ar.id=aur.role_id where aur.user_id=v_actor;
 select coalesce(max(ar.authority_level),0) into v_target_level from public.admin_user_roles aur
 join public.admin_roles ar on ar.id=aur.role_id where aur.user_id=p_user_id;
 if v_target_level>=coalesce(v_actor_level,0) and not exists (
  select 1 from public.admin_user_roles aur join public.admin_roles ar on ar.id=aur.role_id
  where aur.user_id=v_actor and ar.role_key='platform_super_admin'
 ) then raise exception 'You cannot change an account at or above your authority level' using errcode='42501'; end if;
 select is_suspended into v_old from public.profiles where id=p_user_id for update;
 if not found then raise exception 'User profile not found' using errcode='P0002'; end if;
 if p_suspended and exists (
  select 1 from public.admin_user_roles aur join public.admin_roles ar on ar.id=aur.role_id
  where aur.user_id=p_user_id and ar.role_key='platform_super_admin'
 ) then
  select count(*) into v_super_count from public.admin_user_roles aur
  join public.admin_roles ar on ar.id=aur.role_id join public.profiles pr on pr.id=aur.user_id
  where ar.role_key='platform_super_admin' and pr.is_suspended=false;
  if v_super_count<=1 then raise exception 'The last active Super Administrator cannot be suspended' using errcode='23514'; end if;
 end if;
 update public.profiles set is_suspended=p_suspended,
  suspended_reason=case when p_suspended then trim(p_reason) else null end,updated_at=now()
 where id=p_user_id;
 update auth.users set banned_until=case when p_suspended then now()+interval '100 years' else null end,
  updated_at=now() where id=p_user_id;
 perform private.write_admin_audit(case when p_suspended then 'user.suspended' else 'user.reactivated' end,
  'user',p_user_id,jsonb_build_object('is_suspended',v_old),
  jsonb_build_object('is_suspended',p_suspended),p_reason,
  case when p_suspended then 'high' else 'warning' end);
end;
$$;

create or replace function private.review_professional_verification(
 p_verification_id uuid,p_decision text,p_reason text,p_requested_documents text default null
)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_old text; v_user uuid;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.verifications.review') then
  raise exception 'Insufficient permission to review verification submissions' using errcode='42501';
 end if;
 if p_decision not in ('approved','rejected','additional_documents_requested') then
  raise exception 'Unsupported verification decision' using errcode='22023';
 end if;
 if length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A review reason of at least 10 characters is required' using errcode='22023';
 end if;
 if p_decision='additional_documents_requested' and length(trim(coalesce(p_requested_documents,'')))<5 then
  raise exception 'Specify which additional documents are required' using errcode='22023';
 end if;
 select status,user_id into v_old,v_user from public.professional_verifications
 where id=p_verification_id for update;
 if not found then raise exception 'Verification submission not found' using errcode='P0002'; end if;
 update public.professional_verifications set status=p_decision,reviewer_id=v_actor,
  review_reason=trim(p_reason),
  requested_documents=case when p_decision='additional_documents_requested' then trim(p_requested_documents) else null end,
  reviewed_at=now(),updated_at=now() where id=p_verification_id;
 perform private.write_admin_audit('verification.'||p_decision,'professional_verification',p_verification_id,
  jsonb_build_object('status',v_old),jsonb_build_object('status',p_decision,'user_id',v_user),
  p_reason,case when p_decision='rejected' then 'warning' else 'info' end);
end;
$$;

create or replace function public.assign_admin_role(target_user_id uuid,role_key text,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.assign_admin_role(target_user_id,role_key,reason); $$;
create or replace function public.revoke_admin_role(target_user_id uuid,role_key text,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.revoke_admin_role(target_user_id,role_key,reason); $$;
create or replace function public.set_user_suspension(target_user_id uuid,suspended boolean,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.set_user_suspension(target_user_id,suspended,reason); $$;
create or replace function public.review_professional_verification(verification_id uuid,decision text,reason text,requested_documents text default null)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.review_professional_verification(verification_id,decision,reason,requested_documents); $$;

revoke all on function private.write_admin_audit(text,text,uuid,jsonb,jsonb,text,text) from public,anon;
revoke all on function private.assign_admin_role(uuid,text,text) from public,anon;
revoke all on function private.revoke_admin_role(uuid,text,text) from public,anon;
revoke all on function private.set_user_suspension(uuid,boolean,text) from public,anon;
revoke all on function private.review_professional_verification(uuid,text,text,text) from public,anon;
grant execute on function private.assign_admin_role(uuid,text,text) to authenticated;
grant execute on function private.revoke_admin_role(uuid,text,text) to authenticated;
grant execute on function private.set_user_suspension(uuid,boolean,text) to authenticated;
grant execute on function private.review_professional_verification(uuid,text,text,text) to authenticated;
revoke all on function public.assign_admin_role(uuid,text,text) from public,anon;
revoke all on function public.revoke_admin_role(uuid,text,text) from public,anon;
revoke all on function public.set_user_suspension(uuid,boolean,text) from public,anon;
revoke all on function public.review_professional_verification(uuid,text,text,text) from public,anon;
grant execute on function public.assign_admin_role(uuid,text,text) to authenticated;
grant execute on function public.revoke_admin_role(uuid,text,text) to authenticated;
grant execute on function public.set_user_suspension(uuid,boolean,text) to authenticated;
grant execute on function public.review_professional_verification(uuid,text,text,text) to authenticated;

alter table public.admin_roles enable row level security;
alter table public.admin_permissions enable row level security;
alter table public.admin_role_permissions enable row level security;
alter table public.admin_user_roles enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.professional_verifications enable row level security;
alter table public.organization_verifications enable row level security;

create policy admin_roles_read on public.admin_roles for select to authenticated
using (private.has_admin_permission((select auth.uid()),'admin.roles.read'));
create policy admin_permissions_read on public.admin_permissions for select to authenticated
using (private.has_admin_permission((select auth.uid()),'admin.roles.read'));
create policy admin_role_permissions_read on public.admin_role_permissions for select to authenticated
using (private.has_admin_permission((select auth.uid()),'admin.roles.read'));
create policy admin_user_roles_read on public.admin_user_roles for select to authenticated
using (user_id=(select auth.uid()) or private.has_admin_permission((select auth.uid()),'admin.roles.read'));
create policy admin_audit_logs_read on public.admin_audit_logs for select to authenticated
using (private.has_admin_permission((select auth.uid()),'admin.audit.read'));
create policy professional_verifications_read on public.professional_verifications for select to authenticated
using (user_id=(select auth.uid()) or private.has_admin_permission((select auth.uid()),'admin.verifications.read'));
create policy professional_verifications_submit on public.professional_verifications for insert to authenticated
with check (
 user_id=(select auth.uid()) and status='pending' and reviewer_id is null and reviewed_at is null
 and document_path like (select auth.uid())::text || '/%'
);
create policy organization_verifications_read on public.organization_verifications for select to authenticated
using (submitted_by=(select auth.uid()) or private.has_admin_permission((select auth.uid()),'admin.verifications.read')
 or private.is_org_member(organization_id,(select auth.uid())));
create policy organization_verifications_submit on public.organization_verifications for insert to authenticated
with check (
 submitted_by=(select auth.uid()) and status='pending' and reviewer_id is null and reviewed_at is null
 and document_path like organization_id::text || '/%'
 and private.has_org_role(organization_id,(select auth.uid()),array['owner','administrator']::public.org_role[])
);

revoke all on public.admin_roles,public.admin_permissions,public.admin_role_permissions,public.admin_user_roles from anon,authenticated;
grant select on public.admin_roles,public.admin_permissions,public.admin_role_permissions,public.admin_user_roles to authenticated;
revoke insert,update,delete on public.admin_roles,public.admin_permissions,public.admin_role_permissions,public.admin_user_roles from authenticated;
revoke all on public.admin_audit_logs from anon,authenticated;
grant select on public.admin_audit_logs to authenticated;
revoke insert,update,delete,truncate on public.admin_audit_logs from authenticated;
revoke all on public.professional_verifications,public.organization_verifications from anon,authenticated;
grant select,insert on public.professional_verifications,public.organization_verifications to authenticated;
revoke update,delete on public.professional_verifications,public.organization_verifications from authenticated;

drop policy if exists user_platform_roles_admin_write on public.user_platform_roles;
drop policy if exists user_platform_roles_select on public.user_platform_roles;
create policy user_platform_roles_select on public.user_platform_roles for select to authenticated
using (user_id=(select auth.uid()) or private.has_admin_permission((select auth.uid()),'admin.roles.read'));
revoke insert,update,delete on public.user_platform_roles from authenticated;

insert into storage.buckets(id,name,public) values
 ('professional-verification-documents','professional-verification-documents',false),
 ('organization-verification-documents','organization-verification-documents',false)
on conflict(id) do update set public=false;

create policy professional_verification_documents_read on storage.objects for select to authenticated
using (bucket_id='professional-verification-documents' and (
 (storage.foldername(name))[1]=(select auth.uid())::text
 or private.has_admin_permission((select auth.uid()),'admin.verifications.read')
));
create policy professional_verification_documents_insert on storage.objects for insert to authenticated
with check (bucket_id='professional-verification-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy organization_verification_documents_read on storage.objects for select to authenticated
using (bucket_id='organization-verification-documents' and (
 private.has_admin_permission((select auth.uid()),'admin.verifications.read')
 or exists(select 1 from public.organizations o where o.id::text=(storage.foldername(name))[1]
  and (o.owner_id=(select auth.uid()) or private.is_org_member(o.id,(select auth.uid()))))
));
create policy organization_verification_documents_insert on storage.objects for insert to authenticated
with check (bucket_id='organization-verification-documents' and exists(
 select 1 from public.organizations o where o.id::text=(storage.foldername(name))[1]
 and (o.owner_id=(select auth.uid()) or private.has_org_role(o.id,(select auth.uid()),array['owner','administrator']::public.org_role[]))
));

-- Specialist moderators receive only the moderation scope, not platform-wide admin bypass.
drop policy if exists reports_select on public.reports;
create policy reports_select on public.reports for select to authenticated
using (reporter_id=(select auth.uid()) or private.has_admin_permission((select auth.uid()),'admin.moderation.read'));
drop policy if exists reports_update on public.reports;
create policy reports_update on public.reports for update to authenticated
using (private.has_admin_permission((select auth.uid()),'admin.moderation.manage'))
with check (private.has_admin_permission((select auth.uid()),'admin.moderation.manage'));
drop policy if exists moderation_actions_select on public.moderation_actions;
create policy moderation_actions_select on public.moderation_actions for select to authenticated
using (private.has_admin_permission((select auth.uid()),'admin.moderation.read'));
drop policy if exists moderation_actions_write on public.moderation_actions;
create policy moderation_actions_write on public.moderation_actions for all to authenticated
using (private.has_admin_permission((select auth.uid()),'admin.moderation.manage'))
with check (private.has_admin_permission((select auth.uid()),'admin.moderation.manage'));

create or replace function private.review_organization_verification(
 p_verification_id uuid,p_decision text,p_reason text,p_requested_documents text default null
)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_old text; v_org uuid;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.verifications.review') then
  raise exception 'Insufficient permission to review organisation verification submissions' using errcode='42501';
 end if;
 if p_decision is null or p_decision not in ('approved','rejected','additional_documents_requested') then
  raise exception 'Unsupported verification decision' using errcode='22023';
 end if;
 if length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A review reason of at least 10 characters is required' using errcode='22023';
 end if;
 if p_decision='additional_documents_requested' and length(trim(coalesce(p_requested_documents,'')))<5 then
  raise exception 'Specify which additional documents are required' using errcode='22023';
 end if;
 select status,organization_id into v_old,v_org from public.organization_verifications
 where id=p_verification_id for update;
 if not found then raise exception 'Organisation verification submission not found' using errcode='P0002'; end if;
 update public.organization_verifications set status=p_decision,reviewer_id=v_actor,
  review_reason=trim(p_reason),
  requested_documents=case when p_decision='additional_documents_requested' then trim(p_requested_documents) else null end,
  reviewed_at=now(),updated_at=now() where id=p_verification_id;
 perform private.write_admin_audit('organization_verification.'||p_decision,'organization_verification',
  p_verification_id,jsonb_build_object('status',v_old),
  jsonb_build_object('status',p_decision,'organization_id',v_org),p_reason,
  case when p_decision='rejected' then 'warning' else 'info' end);
end;
$$;

create or replace function private.review_report(p_report_id uuid,p_decision text,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_old text; v_entity_type text; v_entity_id uuid; v_new text;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.moderation.manage') then
  raise exception 'Insufficient permission to moderate reports' using errcode='42501';
 end if;
 if p_decision is null or p_decision not in ('resolve','dismiss','escalate') then
  raise exception 'Unsupported moderation decision' using errcode='22023';
 end if;
 if length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A moderation reason of at least 10 characters is required' using errcode='22023';
 end if;
 select status,entity_type,entity_id into v_old,v_entity_type,v_entity_id
 from public.reports where id=p_report_id for update;
 if not found then raise exception 'Moderation report not found' using errcode='P0002'; end if;
 v_new:=case p_decision when 'resolve' then 'resolved' when 'dismiss' then 'dismissed' else 'escalated' end;
 update public.reports set status=v_new,updated_at=now() where id=p_report_id;
 insert into public.moderation_actions(actor_id,report_id,entity_type,entity_id,action,notes)
 values(v_actor,p_report_id,v_entity_type,v_entity_id,p_decision,trim(p_reason));
 perform private.write_admin_audit('moderation.report.'||p_decision,'report',p_report_id,
  jsonb_build_object('status',v_old),jsonb_build_object('status',v_new,'entity_type',v_entity_type,'entity_id',v_entity_id),
  p_reason,case when p_decision='escalate' then 'warning' else 'info' end);
end;
$$;

create or replace function public.review_organization_verification(
 verification_id uuid,decision text,reason text,requested_documents text default null
)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.review_organization_verification(verification_id,decision,reason,requested_documents); $$;
create or replace function public.review_report(report_id uuid,decision text,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.review_report(report_id,decision,reason); $$;

revoke all on function private.review_organization_verification(uuid,text,text,text) from public,anon;
revoke all on function private.review_report(uuid,text,text) from public,anon;
grant execute on function private.review_organization_verification(uuid,text,text,text) to authenticated;
grant execute on function private.review_report(uuid,text,text) to authenticated;
revoke all on function public.review_organization_verification(uuid,text,text,text) from public,anon;
revoke all on function public.review_report(uuid,text,text) from public,anon;
grant execute on function public.review_organization_verification(uuid,text,text,text) to authenticated;
grant execute on function public.review_report(uuid,text,text) to authenticated;

-- Administrative changes to core resources use audited RPCs rather than broad direct table updates.
create table if not exists public.project_ownership_changes (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete restrict,
 previous_owner_id uuid not null references public.profiles(id) on delete restrict,
 new_owner_id uuid not null references public.profiles(id) on delete restrict,
 actor_id uuid references public.profiles(id) on delete set null,
 reason text not null,
 created_at timestamptz not null default now()
);
create index if not exists project_ownership_changes_project_idx
 on public.project_ownership_changes(project_id,created_at desc);
alter table public.project_ownership_changes enable row level security;
create policy project_ownership_changes_read on public.project_ownership_changes
 for select to authenticated
 using (private.has_admin_permission((select auth.uid()),'admin.projects.read'));
revoke all on public.project_ownership_changes from anon,authenticated;
grant select on public.project_ownership_changes to authenticated;
revoke insert,update,delete on public.project_ownership_changes from authenticated;

create or replace function private.can_manage_project(pid uuid,uid uuid)
returns boolean language sql stable security definer
set search_path=pg_catalog,public,private as $$
 select exists(select 1 from public.projects p where p.id=pid and p.owner_id=uid)
 or exists(
  select 1 from public.project_members pm
  where pm.project_id=pid and pm.user_id=uid
   and (pm.can_edit or pm.can_manage_members or pm.role in ('owner','manager','lead'))
 );
$$;
revoke all on function private.can_manage_project(uuid,uuid) from public,anon;
grant execute on function private.can_manage_project(uuid,uuid) to authenticated;

drop policy if exists organizations_update on public.organizations;
create policy organizations_update on public.organizations for update to authenticated
using (owner_id=(select auth.uid()) or private.has_org_role(id,(select auth.uid()),array['owner','administrator']::public.org_role[]))
with check (owner_id=(select auth.uid()) or private.has_org_role(id,(select auth.uid()),array['owner','administrator']::public.org_role[]));
drop policy if exists organizations_delete on public.organizations;
create policy organizations_delete on public.organizations for delete to authenticated
using (owner_id=(select auth.uid()));

drop policy if exists projects_update on public.projects;
create policy projects_update on public.projects for update to authenticated
using (private.can_manage_project(id,(select auth.uid())))
with check (private.can_manage_project(id,(select auth.uid())));
drop policy if exists projects_delete on public.projects;
create policy projects_delete on public.projects for delete to authenticated
using (owner_id=(select auth.uid()));

drop policy if exists opportunities_update on public.opportunities;
create policy opportunities_update on public.opportunities for update to authenticated
using (
 created_by=(select auth.uid())
 or (organization_id is not null and private.has_org_role(
  organization_id,(select auth.uid()),array['owner','administrator','project_manager']::public.org_role[]
 ))
)
with check (
 created_by=(select auth.uid())
 or (organization_id is not null and private.has_org_role(
  organization_id,(select auth.uid()),array['owner','administrator','project_manager']::public.org_role[]
 ))
);
drop policy if exists opportunities_delete on public.opportunities;
create policy opportunities_delete on public.opportunities for delete to authenticated
using (
 created_by=(select auth.uid())
 or (organization_id is not null and private.has_org_role(
  organization_id,(select auth.uid()),array['owner','administrator']::public.org_role[]
 ))
);

create or replace function private.guard_project_owner_change()
returns trigger language plpgsql
set search_path=pg_catalog,public,private,auth as $$
declare v_reason text; v_actor uuid:=auth.uid();
begin
 if new.owner_id is distinct from old.owner_id then
  v_reason:=current_setting('metatecht.project_owner_change_reason',true);
  if length(trim(coalesce(v_reason,'')))<10 then
   raise exception 'Project ownership changes must use the audited transfer workflow' using errcode='42501';
  end if;
  insert into public.project_ownership_changes(project_id,previous_owner_id,new_owner_id,actor_id,reason)
  values(old.id,old.owner_id,new.owner_id,v_actor,trim(v_reason));
  perform private.write_admin_audit('project.owner.transferred','project',old.id,
   jsonb_build_object('owner_id',old.owner_id),
   jsonb_build_object('owner_id',new.owner_id),v_reason,'high');
 end if;
 return new;
end;
$$;
revoke all on function private.guard_project_owner_change() from public,anon,authenticated;
drop trigger if exists projects_guard_owner_change on public.projects;
create trigger projects_guard_owner_change before update of owner_id on public.projects
for each row execute function private.guard_project_owner_change();

create or replace function private.set_organization_suspension(p_org_id uuid,p_suspended boolean,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_old boolean;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.organizations.manage') then
  raise exception 'Insufficient permission to manage organisations' using errcode='42501';
 end if;
 if length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A reason of at least 10 characters is required' using errcode='22023';
 end if;
 select is_suspended into v_old from public.organizations where id=p_org_id for update;
 if not found then raise exception 'Organisation not found' using errcode='P0002'; end if;
 update public.organizations set is_suspended=p_suspended,updated_at=now() where id=p_org_id;
 perform private.write_admin_audit(case when p_suspended then 'organization.suspended' else 'organization.reactivated' end,
  'organization',p_org_id,jsonb_build_object('is_suspended',v_old),
  jsonb_build_object('is_suspended',p_suspended),p_reason,
  case when p_suspended then 'high' else 'warning' end);
end;
$$;

create or replace function private.set_project_status(p_project_id uuid,p_status public.project_status,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_old public.project_status;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.projects.manage') then
  raise exception 'Insufficient permission to manage projects' using errcode='42501';
 end if;
 if p_status is null or length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A valid project status and reason are required' using errcode='22023';
 end if;
 select status into v_old from public.projects where id=p_project_id for update;
 if not found then raise exception 'Project not found' using errcode='P0002'; end if;
 update public.projects set status=p_status,updated_at=now() where id=p_project_id;
 perform private.write_admin_audit('project.status.changed','project',p_project_id,
  jsonb_build_object('status',v_old),jsonb_build_object('status',p_status),p_reason,'warning');
end;
$$;

create or replace function private.transfer_project_ownership(p_project_id uuid,p_new_owner_id uuid,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_old_owner uuid;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.projects.manage') then
  raise exception 'Insufficient permission to transfer project ownership' using errcode='42501';
 end if;
 if p_new_owner_id is null or length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A new owner and reason of at least 10 characters are required' using errcode='22023';
 end if;
 if not exists(select 1 from public.profiles where id=p_new_owner_id) then
  raise exception 'The new owner must have a platform profile' using errcode='23503';
 end if;
 select owner_id into v_old_owner from public.projects where id=p_project_id for update;
 if not found then raise exception 'Project not found' using errcode='P0002'; end if;
 if v_old_owner=p_new_owner_id then raise exception 'The selected user is already the project owner' using errcode='22023'; end if;
 perform set_config('metatecht.project_owner_change_reason',trim(p_reason),true);
 update public.projects set owner_id=p_new_owner_id,updated_at=now() where id=p_project_id;
end;
$$;

create or replace function private.set_opportunity_status(p_opportunity_id uuid,p_status public.opportunity_status,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_old public.opportunity_status;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.opportunities.manage') then
  raise exception 'Insufficient permission to manage opportunities' using errcode='42501';
 end if;
 if p_status is null or length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A valid opportunity status and reason are required' using errcode='22023';
 end if;
 select status into v_old from public.opportunities where id=p_opportunity_id for update;
 if not found then raise exception 'Opportunity not found' using errcode='P0002'; end if;
 update public.opportunities set status=p_status,updated_at=now(),
  published_at=case when p_status='published' and published_at is null then now() else published_at end
 where id=p_opportunity_id;
 perform private.write_admin_audit('opportunity.status.changed','opportunity',p_opportunity_id,
  jsonb_build_object('status',v_old),jsonb_build_object('status',p_status),p_reason,'warning');
end;
$$;

create or replace function public.set_organization_suspension(organization_id uuid,suspended boolean,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.set_organization_suspension(organization_id,suspended,reason); $$;
create or replace function public.set_project_status(project_id uuid,status public.project_status,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.set_project_status(project_id,status,reason); $$;
create or replace function public.transfer_project_ownership(project_id uuid,new_owner_id uuid,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.transfer_project_ownership(project_id,new_owner_id,reason); $$;
create or replace function public.set_opportunity_status(opportunity_id uuid,status public.opportunity_status,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.set_opportunity_status(opportunity_id,status,reason); $$;

revoke all on function private.set_organization_suspension(uuid,boolean,text) from public,anon;
revoke all on function private.set_project_status(uuid,public.project_status,text) from public,anon;
revoke all on function private.transfer_project_ownership(uuid,uuid,text) from public,anon;
revoke all on function private.set_opportunity_status(uuid,public.opportunity_status,text) from public,anon;
grant execute on function private.set_organization_suspension(uuid,boolean,text) to authenticated;
grant execute on function private.set_project_status(uuid,public.project_status,text) to authenticated;
grant execute on function private.transfer_project_ownership(uuid,uuid,text) to authenticated;
grant execute on function private.set_opportunity_status(uuid,public.opportunity_status,text) to authenticated;
revoke all on function public.set_organization_suspension(uuid,boolean,text) from public,anon;
revoke all on function public.set_project_status(uuid,public.project_status,text) from public,anon;
revoke all on function public.transfer_project_ownership(uuid,uuid,text) from public,anon;
revoke all on function public.set_opportunity_status(uuid,public.opportunity_status,text) from public,anon;
grant execute on function public.set_organization_suspension(uuid,boolean,text) to authenticated;
grant execute on function public.set_project_status(uuid,public.project_status,text) to authenticated;
grant execute on function public.transfer_project_ownership(uuid,uuid,text) to authenticated;
grant execute on function public.set_opportunity_status(uuid,public.opportunity_status,text) to authenticated;

-- Audit writes are an internal prerequisite for any administrative operation; read/export remains separately permissioned.
insert into public.admin_role_permissions(role_id,permission_id)
select r.id,p.id from public.admin_roles r cross join public.admin_permissions p
where r.role_key in ('platform_super_admin','platform_admin','operations_admin',
 'verification_officer','support_agent','finance_admin','content_moderator')
 and p.permission_key='admin.audit.write'
on conflict do nothing;
