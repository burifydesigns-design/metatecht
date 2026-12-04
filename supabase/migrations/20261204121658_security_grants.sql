-- Metatecht security, grants, and ownership hardening.
-- Keep private helper functions outside the exposed Data API schema.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

-- Move RLS helpers out of public so they cannot be called as public RPC endpoints.
alter function public.is_platform_admin(uuid) set schema private;
alter function public.is_org_member(uuid, uuid) set schema private;
alter function public.has_org_role(uuid, uuid, public.org_role[]) set schema private;
alter function public.is_project_member(uuid, uuid) set schema private;
alter function public.can_manage_project(uuid, uuid) set schema private;

alter function private.is_platform_admin(uuid) set search_path = pg_catalog, public;
alter function private.is_org_member(uuid, uuid) set search_path = pg_catalog, public;
alter function private.has_org_role(uuid, uuid, public.org_role[]) set search_path = pg_catalog, public;
alter function private.is_project_member(uuid, uuid) set search_path = pg_catalog, public;
alter function private.can_manage_project(uuid, uuid) set search_path = pg_catalog, public;

revoke all on function private.is_platform_admin(uuid) from public;
revoke all on function private.is_org_member(uuid, uuid) from public;
revoke all on function private.has_org_role(uuid, uuid, public.org_role[]) from public;
revoke all on function private.is_project_member(uuid, uuid) from public;
revoke all on function private.can_manage_project(uuid, uuid) from public;
grant execute on function private.is_platform_admin(uuid) to anon, authenticated;
grant execute on function private.is_org_member(uuid, uuid) to anon, authenticated;
grant execute on function private.has_org_role(uuid, uuid, public.org_role[]) to anon, authenticated;
grant execute on function private.is_project_member(uuid, uuid) to anon, authenticated;
grant execute on function private.can_manage_project(uuid, uuid) to anon, authenticated;

-- Trigger/event-trigger functions are not public RPC endpoints.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.rls_auto_enable() from public, anon, authenticated;
alter function public.set_updated_at() set search_path = pg_catalog;

-- Restrict access to membership rosters.
drop policy if exists organization_members_select on public.organization_members;
create policy organization_members_select
on public.organization_members for select
using (
  user_id = (select auth.uid())
  or private.is_org_member(organization_id, (select auth.uid()))
  or private.is_platform_admin((select auth.uid()))
);

-- Do not expose suspended profiles or organizations in public discovery.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select
using (
  is_suspended = false
  or id = (select auth.uid())
  or private.is_platform_admin((select auth.uid()))
);

drop policy if exists organizations_select on public.organizations;
create policy organizations_select on public.organizations for select
using (
  is_suspended = false
  or owner_id = (select auth.uid())
  or private.is_platform_admin((select auth.uid()))
);

-- An organization owner must also be a member with the owner role.
create or replace function private.add_organization_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.organization_members (organization_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (organization_id, user_id)
  do update set role = 'owner';
  return new;
end;
$$;
revoke all on function private.add_organization_owner_membership() from public, anon, authenticated;
drop trigger if exists organizations_add_owner_membership on public.organizations;
create trigger organizations_add_owner_membership
after insert on public.organizations
for each row execute function private.add_organization_owner_membership();

insert into public.organization_members (organization_id, user_id, role)
select id, owner_id, 'owner'
from public.organizations
on conflict (organization_id, user_id) do nothing;

-- A user may only create a project for an organization they belong to.
drop policy if exists projects_insert on public.projects;
create policy projects_insert on public.projects for insert
with check (
  owner_id = (select auth.uid())
  and (
    organization_id is null
    or private.has_org_role(
      organization_id,
      (select auth.uid()),
      array['owner','administrator','project_manager']::public.org_role[]
    )
  )
);

-- Only published opportunities may receive applications. Applicants may withdraw;
-- opportunity owners/managers control review outcomes.
drop policy if exists opportunity_applications_insert on public.opportunity_applications;
create policy opportunity_applications_insert on public.opportunity_applications for insert
with check (
  applicant_id = (select auth.uid())
  and exists (
    select 1 from public.opportunities o
    where o.id = opportunity_id and o.status = 'published'
  )
);

drop policy if exists opportunity_applications_update on public.opportunity_applications;
create policy opportunity_applications_update on public.opportunity_applications for update
using (
  applicant_id = (select auth.uid())
  or exists (
    select 1 from public.opportunities o
    where o.id = opportunity_id and (
      o.created_by = (select auth.uid())
      or (
        o.organization_id is not null
        and private.has_org_role(
          o.organization_id,
          (select auth.uid()),
          array['owner','administrator','project_manager']::public.org_role[]
        )
      )
      or private.is_platform_admin((select auth.uid()))
    )
  )
)
with check (
  (
    applicant_id = (select auth.uid())
    and status in ('submitted','withdrawn')
  )
  or exists (
    select 1 from public.opportunities o
    where o.id = opportunity_id and (
      o.created_by = (select auth.uid())
      or (
        o.organization_id is not null
        and private.has_org_role(
          o.organization_id,
          (select auth.uid()),
          array['owner','administrator','project_manager']::public.org_role[]
        )
      )
      or private.is_platform_admin((select auth.uid()))
    )
  )
);

-- Comments must belong to a project the author can access.
drop policy if exists task_comments_write on public.task_comments;
create policy task_comments_insert on public.task_comments for insert
with check (
  author_id = (select auth.uid())
  and exists (
    select 1 from public.tasks t
    where t.id = task_id
      and private.is_project_member(t.project_id, (select auth.uid()))
  )
);
create policy task_comments_update on public.task_comments for update
using (
  author_id = (select auth.uid())
  and exists (
    select 1 from public.tasks t
    where t.id = task_id
      and private.is_project_member(t.project_id, (select auth.uid()))
  )
)
with check (
  author_id = (select auth.uid())
  and exists (
    select 1 from public.tasks t
    where t.id = task_id
      and private.is_project_member(t.project_id, (select auth.uid()))
  )
);
create policy task_comments_delete on public.task_comments for delete
using (
  author_id = (select auth.uid())
  or private.is_platform_admin((select auth.uid()))
);

-- Annotations must reference a model in a project the author can access.
drop policy if exists model_annotations_write on public.model_annotations;
create policy model_annotations_insert on public.model_annotations for insert
with check (
  author_id = (select auth.uid())
  and exists (
    select 1 from public.project_models m
    where m.id = model_id
      and private.is_project_member(m.project_id, (select auth.uid()))
  )
);
create policy model_annotations_update on public.model_annotations for update
using (
  author_id = (select auth.uid())
  and exists (
    select 1 from public.project_models m
    where m.id = model_id
      and private.is_project_member(m.project_id, (select auth.uid()))
  )
)
with check (
  author_id = (select auth.uid())
  and exists (
    select 1 from public.project_models m
    where m.id = model_id
      and private.is_project_member(m.project_id, (select auth.uid()))
  )
);
create policy model_annotations_delete on public.model_annotations for delete
using (
  author_id = (select auth.uid())
  or exists (
    select 1 from public.project_models m
    where m.id = model_id
      and private.can_manage_project(m.project_id, (select auth.uid()))
  )
);

-- Only the assigned reviewer or a project manager may update an approval.
drop policy if exists document_approvals_write on public.document_approvals;
create policy document_approvals_insert on public.document_approvals for insert
with check (
  reviewer_id = (select auth.uid())
  and exists (
    select 1 from public.documents d
    where d.id = document_id
      and private.is_project_member(d.project_id, (select auth.uid()))
  )
);
create policy document_approvals_update on public.document_approvals for update
using (
  reviewer_id = (select auth.uid())
  or exists (
    select 1 from public.documents d
    where d.id = document_id
      and private.can_manage_project(d.project_id, (select auth.uid()))
  )
)
with check (
  reviewer_id = (select auth.uid())
  or exists (
    select 1 from public.documents d
    where d.id = document_id
      and private.can_manage_project(d.project_id, (select auth.uid()))
  )
);
create policy document_approvals_delete on public.document_approvals for delete
using (
  reviewer_id = (select auth.uid())
  or private.is_platform_admin((select auth.uid()))
);

-- Remove the legacy PUBLIC grants. RLS alone is not an access grant.
revoke all on all tables in schema public from public, anon, authenticated;
alter default privileges in schema public
  revoke all on tables from public, anon, authenticated;

-- Authenticated users receive CRUD grants on application tables; RLS policies
-- remain the row-level authorization boundary.
do $$
declare t record;
begin
  for t in
    select tablename
    from pg_tables
    where schemaname = 'public'
      and tablename not in ('profiles', 'organizations')
  loop
    execute format(
      'grant select, insert, update, delete on table public.%I to authenticated',
      t.tablename
    );
  end loop;
end;
$$;

-- Public directory reads are deliberately column-limited.
grant select (
  id, account_type, full_name, display_name, professional_title, discipline,
  country, city, bio, avatar_url, cover_url, availability, website,
  created_at, updated_at
) on public.profiles to anon, authenticated;

-- Authenticated users may also read their onboarding progress, but not private
-- contact details, suspension metadata, or moderation state.
grant select (onboarding_completed, onboarding_step)
on public.profiles to authenticated;

grant update (
  account_type, full_name, display_name, professional_title, discipline,
  country, city, bio, avatar_url, cover_url, availability, website,
  onboarding_completed, onboarding_step
) on public.profiles to authenticated;

grant select (
  id, name, slug, category, description, country, city, website,
  logo_url, cover_url, company_size, services, specializations,
  created_at, updated_at
) on public.organizations to anon, authenticated;

grant insert (
  owner_id, name, slug, category, description, country, city, website,
  logo_url, cover_url, company_size, services, specializations
) on public.organizations to authenticated;

grant update (
  name, slug, category, description, country, city, website,
  logo_url, cover_url, company_size, services, specializations
) on public.organizations to authenticated;
grant delete on public.organizations to authenticated;

-- Anonymous discovery is limited to public directory and published content.
grant select on public.professional_skills,
  public.professional_experience,
  public.professional_education,
  public.professional_certifications,
  public.projects,
  public.opportunities
to anon;

-- Prevent future public tables/functions from inheriting broad default access.
alter default privileges in schema public
  revoke execute on functions from public;

-- Use explicit authenticated role targeting in storage policies.
drop policy if exists avatars_auth_write on storage.objects;
create policy avatars_auth_write on storage.objects
for insert to authenticated
with check (bucket_id in ('avatars','organization-assets','project-media'));

drop policy if exists project_documents_insert on storage.objects;
create policy project_documents_insert on storage.objects
for insert to authenticated
with check (
  bucket_id in ('project-documents','project-models')
  and (
    private.is_platform_admin((select auth.uid()))
    or private.is_project_member((storage.foldername(name))[1]::uuid, (select auth.uid()))
  )
);

drop policy if exists project_documents_read on storage.objects;
create policy project_documents_read on storage.objects
for select to authenticated
using (
  bucket_id in ('project-documents','project-models')
  and (
    private.is_platform_admin((select auth.uid()))
    or private.is_project_member((storage.foldername(name))[1]::uuid, (select auth.uid()))
  )
);

drop policy if exists project_documents_delete on storage.objects;
create policy project_documents_delete on storage.objects
for delete to authenticated
using (
  bucket_id in ('project-documents','project-models')
  and (
    private.is_platform_admin((select auth.uid()))
    or private.can_manage_project((storage.foldername(name))[1]::uuid, (select auth.uid()))
  )
);

create policy project_documents_update on storage.objects
for update to authenticated
using (
  bucket_id in ('project-documents','project-models')
  and (
    private.is_platform_admin((select auth.uid()))
    or private.is_project_member((storage.foldername(name))[1]::uuid, (select auth.uid()))
  )
)
with check (
  bucket_id in ('project-documents','project-models')
  and (
    private.is_platform_admin((select auth.uid()))
    or private.is_project_member((storage.foldername(name))[1]::uuid, (select auth.uid()))
  )
);
