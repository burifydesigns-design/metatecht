-- Helper functions for RLS
create or replace function public.is_platform_admin(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_platform_roles upr
    where upr.user_id = uid and upr.role in ('admin','moderator')
  );
$$;

create or replace function public.is_org_member(org_id uuid, uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members om
    where om.organization_id = org_id and om.user_id = uid
  );
$$;

create or replace function public.has_org_role(org_id uuid, uid uuid, roles org_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members om
    where om.organization_id = org_id and om.user_id = uid and om.role = any(roles)
  );
$$;

create or replace function public.is_project_member(pid uuid, uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.project_members pm where pm.project_id = pid and pm.user_id = uid
  ) or exists (
    select 1 from public.projects p where p.id = pid and p.owner_id = uid
  );
$$;

create or replace function public.can_manage_project(pid uuid, uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.projects p where p.id = pid and p.owner_id = uid)
  or exists (
    select 1 from public.project_members pm
    where pm.project_id = pid and pm.user_id = uid
      and (pm.can_edit or pm.can_manage_members or pm.role in ('owner','manager','lead'))
  )
  or public.is_platform_admin(uid);
$$;
-- Enable RLS
alter table public.profiles enable row level security;
alter table public.user_platform_roles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.organization_invitations enable row level security;
alter table public.professional_skills enable row level security;
alter table public.professional_experience enable row level security;
alter table public.professional_education enable row level security;
alter table public.professional_certifications enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.project_milestones enable row level security;
alter table public.tasks enable row level security;
alter table public.task_comments enable row level security;
alter table public.documents enable row level security;
alter table public.document_versions enable row level security;
alter table public.document_approvals enable row level security;
alter table public.connections enable row level security;
alter table public.follows enable row level security;
alter table public.saved_items enable row level security;
alter table public.opportunities enable row level security;
alter table public.opportunity_applications enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.calendar_events enable row level security;
alter table public.project_models enable row level security;
alter table public.model_annotations enable row level security;
alter table public.activity_logs enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_actions enable row level security;

-- Profiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select using (true);
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert with check (auth.uid() = id or public.is_platform_admin(auth.uid()));
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update using (auth.uid() = id or public.is_platform_admin(auth.uid())) with check (auth.uid() = id or public.is_platform_admin(auth.uid()));

-- Platform roles: readable by self/admin, writable by admin only
drop policy if exists user_platform_roles_select on public.user_platform_roles;
create policy user_platform_roles_select on public.user_platform_roles for select using (user_id = auth.uid() or public.is_platform_admin(auth.uid()));
drop policy if exists user_platform_roles_admin_write on public.user_platform_roles;
create policy user_platform_roles_admin_write on public.user_platform_roles for all using (public.is_platform_admin(auth.uid())) with check (public.is_platform_admin(auth.uid()));
-- Organizations policies
drop policy if exists organizations_select on public.organizations;
create policy organizations_select on public.organizations for select using (true);
drop policy if exists organizations_insert on public.organizations;
create policy organizations_insert on public.organizations for insert with check (owner_id = auth.uid());
drop policy if exists organizations_update on public.organizations;
create policy organizations_update on public.organizations for update
using (owner_id = auth.uid() or public.has_org_role(id, auth.uid(), array['owner','administrator']::org_role[]) or public.is_platform_admin(auth.uid()))
with check (owner_id = auth.uid() or public.has_org_role(id, auth.uid(), array['owner','administrator']::org_role[]) or public.is_platform_admin(auth.uid()));
drop policy if exists organizations_delete on public.organizations;
create policy organizations_delete on public.organizations for delete
using (owner_id = auth.uid() or public.is_platform_admin(auth.uid()));

-- Organization members
drop policy if exists organization_members_select on public.organization_members;
create policy organization_members_select on public.organization_members for select
using (public.is_org_member(organization_id, auth.uid()) or public.is_platform_admin(auth.uid()) or user_id = auth.uid());
drop policy if exists organization_members_insert on public.organization_members;
create policy organization_members_insert on public.organization_members for insert
with check (
  public.has_org_role(organization_id, auth.uid(), array['owner','administrator']::org_role[])
  or public.is_platform_admin(auth.uid())
  or (user_id = auth.uid() and role = 'owner' and exists (
    select 1 from public.organizations o where o.id = organization_id and o.owner_id = auth.uid()
  ))
);
drop policy if exists organization_members_update on public.organization_members;
create policy organization_members_update on public.organization_members for update
using (public.has_org_role(organization_id, auth.uid(), array['owner','administrator']::org_role[]) or public.is_platform_admin(auth.uid()))
with check (public.has_org_role(organization_id, auth.uid(), array['owner','administrator']::org_role[]) or public.is_platform_admin(auth.uid()));
drop policy if exists organization_members_delete on public.organization_members;
create policy organization_members_delete on public.organization_members for delete
using (public.has_org_role(organization_id, auth.uid(), array['owner','administrator']::org_role[]) or user_id = auth.uid() or public.is_platform_admin(auth.uid()));

-- Invitations
drop policy if exists organization_invitations_select on public.organization_invitations;
create policy organization_invitations_select on public.organization_invitations for select
using (public.has_org_role(organization_id, auth.uid(), array['owner','administrator']::org_role[]) or invited_by = auth.uid() or public.is_platform_admin(auth.uid()) or email = (auth.jwt()->>'email')::citext);
drop policy if exists organization_invitations_insert on public.organization_invitations;
create policy organization_invitations_insert on public.organization_invitations for insert
with check (public.has_org_role(organization_id, auth.uid(), array['owner','administrator']::org_role[]) or public.is_platform_admin(auth.uid()));
drop policy if exists organization_invitations_update on public.organization_invitations;
create policy organization_invitations_update on public.organization_invitations for update
using (public.has_org_role(organization_id, auth.uid(), array['owner','administrator']::org_role[]) or email = (auth.jwt()->>'email')::citext or public.is_platform_admin(auth.uid()));
-- Professional tables
drop policy if exists professional_skills_select on public.professional_skills;
create policy professional_skills_select on public.professional_skills for select using (true);
drop policy if exists professional_skills_write on public.professional_skills;
create policy professional_skills_write on public.professional_skills for all using (profile_id = auth.uid() or public.is_platform_admin(auth.uid())) with check (profile_id = auth.uid() or public.is_platform_admin(auth.uid()));

drop policy if exists professional_experience_select on public.professional_experience;
create policy professional_experience_select on public.professional_experience for select using (true);
drop policy if exists professional_experience_write on public.professional_experience;
create policy professional_experience_write on public.professional_experience for all using (profile_id = auth.uid() or public.is_platform_admin(auth.uid())) with check (profile_id = auth.uid() or public.is_platform_admin(auth.uid()));

drop policy if exists professional_education_select on public.professional_education;
create policy professional_education_select on public.professional_education for select using (true);
drop policy if exists professional_education_write on public.professional_education;
create policy professional_education_write on public.professional_education for all using (profile_id = auth.uid() or public.is_platform_admin(auth.uid())) with check (profile_id = auth.uid() or public.is_platform_admin(auth.uid()));

drop policy if exists professional_certifications_select on public.professional_certifications;
create policy professional_certifications_select on public.professional_certifications for select using (true);
drop policy if exists professional_certifications_write on public.professional_certifications;
create policy professional_certifications_write on public.professional_certifications for all using (profile_id = auth.uid() or public.is_platform_admin(auth.uid())) with check (profile_id = auth.uid() or public.is_platform_admin(auth.uid()));
-- Projects
drop policy if exists projects_select on public.projects;
create policy projects_select on public.projects for select using (
  visibility = 'public'
  or owner_id = auth.uid()
  or public.is_project_member(id, auth.uid())
  or (visibility = 'organization' and organization_id is not null and public.is_org_member(organization_id, auth.uid()))
  or public.is_platform_admin(auth.uid())
);
drop policy if exists projects_insert on public.projects;
create policy projects_insert on public.projects for insert with check (owner_id = auth.uid());
drop policy if exists projects_update on public.projects;
create policy projects_update on public.projects for update using (public.can_manage_project(id, auth.uid())) with check (public.can_manage_project(id, auth.uid()));
drop policy if exists projects_delete on public.projects;
create policy projects_delete on public.projects for delete using (owner_id = auth.uid() or public.is_platform_admin(auth.uid()));

-- Project members
drop policy if exists project_members_select on public.project_members;
create policy project_members_select on public.project_members for select using (public.is_project_member(project_id, auth.uid()) or public.is_platform_admin(auth.uid()) or exists(select 1 from public.projects p where p.id=project_id and p.visibility='public'));
drop policy if exists project_members_insert on public.project_members;
create policy project_members_insert on public.project_members for insert with check (public.can_manage_project(project_id, auth.uid()));
drop policy if exists project_members_update on public.project_members;
create policy project_members_update on public.project_members for update using (public.can_manage_project(project_id, auth.uid())) with check (public.can_manage_project(project_id, auth.uid()));
drop policy if exists project_members_delete on public.project_members;
create policy project_members_delete on public.project_members for delete using (public.can_manage_project(project_id, auth.uid()) or user_id = auth.uid());

-- Milestones/tasks/comments
drop policy if exists project_milestones_select on public.project_milestones;
create policy project_milestones_select on public.project_milestones for select using (public.is_project_member(project_id, auth.uid()) or public.is_platform_admin(auth.uid()) or exists(select 1 from public.projects p where p.id=project_id and p.visibility='public'));
drop policy if exists project_milestones_write on public.project_milestones;
create policy project_milestones_write on public.project_milestones for all using (public.can_manage_project(project_id, auth.uid())) with check (public.can_manage_project(project_id, auth.uid()));

drop policy if exists tasks_select on public.tasks;
create policy tasks_select on public.tasks for select using (public.is_project_member(project_id, auth.uid()) or public.is_platform_admin(auth.uid()));
drop policy if exists tasks_write on public.tasks;
create policy tasks_write on public.tasks for all using (public.is_project_member(project_id, auth.uid()) or public.is_platform_admin(auth.uid())) with check (public.is_project_member(project_id, auth.uid()) or public.is_platform_admin(auth.uid()));

drop policy if exists task_comments_select on public.task_comments;
create policy task_comments_select on public.task_comments for select using (exists(select 1 from public.tasks t where t.id=task_id and (public.is_project_member(t.project_id, auth.uid()) or public.is_platform_admin(auth.uid()))));
drop policy if exists task_comments_write on public.task_comments;
create policy task_comments_write on public.task_comments for all using (author_id = auth.uid() or public.is_platform_admin(auth.uid())) with check (author_id = auth.uid() or public.is_platform_admin(auth.uid()));
-- Connections/follows/saved
drop policy if exists connections_select on public.connections;
create policy connections_select on public.connections for select using (requester_id = auth.uid() or addressee_id = auth.uid() or public.is_platform_admin(auth.uid()));
drop policy if exists connections_insert on public.connections;
create policy connections_insert on public.connections for insert with check (requester_id = auth.uid());
drop policy if exists connections_update on public.connections;
create policy connections_update on public.connections for update
using (requester_id = auth.uid() or addressee_id = auth.uid() or public.is_platform_admin(auth.uid()))
with check (
  (requester_id = auth.uid() and status = 'withdrawn')
  or (addressee_id = auth.uid() and status in ('accepted','declined'))
  or public.is_platform_admin(auth.uid())
);
drop policy if exists connections_delete on public.connections;
create policy connections_delete on public.connections for delete using (requester_id = auth.uid() or addressee_id = auth.uid() or public.is_platform_admin(auth.uid()));
revoke update on table public.connections from authenticated;
revoke update (id, requester_id, addressee_id, created_at, updated_at) on table public.connections from authenticated;
grant update (status, responded_at) on table public.connections to authenticated;

drop policy if exists follows_select on public.follows;
create policy follows_select on public.follows for select using (true);
drop policy if exists follows_insert on public.follows;
create policy follows_insert on public.follows for insert with check (follower_id = auth.uid());
drop policy if exists follows_delete on public.follows;
create policy follows_delete on public.follows for delete using (follower_id = auth.uid() or public.is_platform_admin(auth.uid()));

drop policy if exists saved_items_select on public.saved_items;
create policy saved_items_select on public.saved_items for select using (user_id = auth.uid() or public.is_platform_admin(auth.uid()));
drop policy if exists saved_items_write on public.saved_items;
create policy saved_items_write on public.saved_items for all using (user_id = auth.uid() or public.is_platform_admin(auth.uid())) with check (user_id = auth.uid() or public.is_platform_admin(auth.uid()));
-- Documents
drop policy if exists documents_select on public.documents;
create policy documents_select on public.documents for select using (public.is_project_member(project_id, auth.uid()) or public.is_platform_admin(auth.uid()));
drop policy if exists documents_insert on public.documents;
create policy documents_insert on public.documents for insert with check (public.is_project_member(project_id, auth.uid()) or public.is_platform_admin(auth.uid()));
drop policy if exists documents_update on public.documents;
create policy documents_update on public.documents for update using (public.is_project_member(project_id, auth.uid()) or public.is_platform_admin(auth.uid())) with check (public.is_project_member(project_id, auth.uid()) or public.is_platform_admin(auth.uid()));
drop policy if exists documents_delete on public.documents;
create policy documents_delete on public.documents for delete using (public.can_manage_project(project_id, auth.uid()) or public.is_platform_admin(auth.uid()));

drop policy if exists document_versions_select on public.document_versions;
create policy document_versions_select on public.document_versions for select using (exists(select 1 from public.documents d where d.id=document_id and (public.is_project_member(d.project_id, auth.uid()) or public.is_platform_admin(auth.uid()))));
drop policy if exists document_versions_insert on public.document_versions;
create policy document_versions_insert on public.document_versions for insert with check (exists(select 1 from public.documents d where d.id=document_id and (public.is_project_member(d.project_id, auth.uid()) or public.is_platform_admin(auth.uid()))));
drop policy if exists document_versions_delete on public.document_versions;
create policy document_versions_delete on public.document_versions for delete using (exists(select 1 from public.documents d where d.id=document_id and (public.can_manage_project(d.project_id, auth.uid()) or public.is_platform_admin(auth.uid()))));

drop policy if exists document_approvals_select on public.document_approvals;
create policy document_approvals_select on public.document_approvals for select using (exists(select 1 from public.documents d where d.id=document_id and (public.is_project_member(d.project_id, auth.uid()) or public.is_platform_admin(auth.uid()))));
drop policy if exists document_approvals_write on public.document_approvals;
create policy document_approvals_write on public.document_approvals for all using (exists(select 1 from public.documents d where d.id=document_id and (public.is_project_member(d.project_id, auth.uid()) or public.is_platform_admin(auth.uid())))) with check (exists(select 1 from public.documents d where d.id=document_id and (public.is_project_member(d.project_id, auth.uid()) or public.is_platform_admin(auth.uid()))));
-- Opportunities and applications
drop policy if exists opportunities_select on public.opportunities;
create policy opportunities_select on public.opportunities for select using (
  status = 'published'
  or created_by = auth.uid()
  or (organization_id is not null and public.is_org_member(organization_id, auth.uid()))
  or public.is_platform_admin(auth.uid())
);
drop policy if exists opportunities_insert on public.opportunities;
create policy opportunities_insert on public.opportunities for insert with check (
  created_by = auth.uid() and (
    organization_id is null
    or public.has_org_role(organization_id, auth.uid(), array['owner','administrator','project_manager']::org_role[])
    or public.is_platform_admin(auth.uid())
  )
);
drop policy if exists opportunities_update on public.opportunities;
create policy opportunities_update on public.opportunities for update using (
  created_by = auth.uid()
  or (organization_id is not null and public.has_org_role(organization_id, auth.uid(), array['owner','administrator','project_manager']::org_role[]))
  or public.is_platform_admin(auth.uid())
);
drop policy if exists opportunities_delete on public.opportunities;
create policy opportunities_delete on public.opportunities for delete using (
  created_by = auth.uid()
  or (organization_id is not null and public.has_org_role(organization_id, auth.uid(), array['owner','administrator']::org_role[]))
  or public.is_platform_admin(auth.uid())
);

drop policy if exists opportunity_applications_select on public.opportunity_applications;
create policy opportunity_applications_select on public.opportunity_applications for select using (
  applicant_id = auth.uid()
  or exists (
    select 1 from public.opportunities o
    where o.id = opportunity_id and (
      o.created_by = auth.uid()
      or (o.organization_id is not null and public.has_org_role(o.organization_id, auth.uid(), array['owner','administrator','project_manager']::org_role[]))
      or public.is_platform_admin(auth.uid())
    )
  )
);
drop policy if exists opportunity_applications_insert on public.opportunity_applications;
create policy opportunity_applications_insert on public.opportunity_applications for insert with check (applicant_id = auth.uid());
drop policy if exists opportunity_applications_update on public.opportunity_applications;
create policy opportunity_applications_update on public.opportunity_applications for update using (
  applicant_id = auth.uid()
  or exists (
    select 1 from public.opportunities o
    where o.id = opportunity_id and (
      o.created_by = auth.uid()
      or (o.organization_id is not null and public.has_org_role(o.organization_id, auth.uid(), array['owner','administrator','project_manager']::org_role[]))
      or public.is_platform_admin(auth.uid())
    )
  )
);
-- Messaging
drop policy if exists conversations_select on public.conversations;
create policy conversations_select on public.conversations for select using (
  exists (select 1 from public.conversation_participants cp where cp.conversation_id = id and cp.user_id = auth.uid())
  or public.is_platform_admin(auth.uid())
);
drop policy if exists conversations_insert on public.conversations;
create policy conversations_insert on public.conversations for insert with check (created_by = auth.uid() or created_by is null);

drop policy if exists conversation_participants_select on public.conversation_participants;
create policy conversation_participants_select on public.conversation_participants for select using (
  user_id = auth.uid()
  or exists (select 1 from public.conversation_participants cp where cp.conversation_id = conversation_id and cp.user_id = auth.uid())
  or public.is_platform_admin(auth.uid())
);
drop policy if exists conversation_participants_insert on public.conversation_participants;
create policy conversation_participants_insert on public.conversation_participants for insert with check (
  user_id = auth.uid()
  or exists (select 1 from public.conversation_participants cp where cp.conversation_id = conversation_id and cp.user_id = auth.uid())
);

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select using (
  exists (select 1 from public.conversation_participants cp where cp.conversation_id = conversation_id and cp.user_id = auth.uid())
  or public.is_platform_admin(auth.uid())
);
drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert with check (
  sender_id = auth.uid() and exists (select 1 from public.conversation_participants cp where cp.conversation_id = conversation_id and cp.user_id = auth.uid())
);
-- Notifications/calendar/models/activity/reports
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications for select using (user_id = auth.uid() or public.is_platform_admin(auth.uid()));
drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications for update using (user_id = auth.uid() or public.is_platform_admin(auth.uid()));
drop policy if exists notifications_insert on public.notifications;
create policy notifications_insert on public.notifications for insert with check (public.is_platform_admin(auth.uid()) or user_id = auth.uid());

drop policy if exists calendar_events_select on public.calendar_events;
create policy calendar_events_select on public.calendar_events for select using (
  owner_id = auth.uid()
  or (project_id is not null and public.is_project_member(project_id, auth.uid()))
  or public.is_platform_admin(auth.uid())
);
drop policy if exists calendar_events_write on public.calendar_events;
create policy calendar_events_write on public.calendar_events for all using (
  owner_id = auth.uid()
  or (project_id is not null and public.can_manage_project(project_id, auth.uid()))
  or public.is_platform_admin(auth.uid())
) with check (
  owner_id = auth.uid()
  or (project_id is not null and public.can_manage_project(project_id, auth.uid()))
  or public.is_platform_admin(auth.uid())
);

drop policy if exists project_models_select on public.project_models;
create policy project_models_select on public.project_models for select using (public.is_project_member(project_id, auth.uid()) or public.is_platform_admin(auth.uid()) or exists(select 1 from public.projects p where p.id=project_id and p.visibility='public'));
drop policy if exists project_models_write on public.project_models;
create policy project_models_write on public.project_models for all using (public.is_project_member(project_id, auth.uid()) or public.is_platform_admin(auth.uid())) with check (public.is_project_member(project_id, auth.uid()) or public.is_platform_admin(auth.uid()));

drop policy if exists model_annotations_select on public.model_annotations;
create policy model_annotations_select on public.model_annotations for select using (exists(select 1 from public.project_models m where m.id=model_id and (public.is_project_member(m.project_id, auth.uid()) or public.is_platform_admin(auth.uid()))));
drop policy if exists model_annotations_write on public.model_annotations;
create policy model_annotations_write on public.model_annotations for all using (author_id = auth.uid() or public.is_platform_admin(auth.uid())) with check (author_id = auth.uid() or public.is_platform_admin(auth.uid()));

drop policy if exists activity_logs_select on public.activity_logs;
create policy activity_logs_select on public.activity_logs for select using (
  public.is_platform_admin(auth.uid())
  or actor_id = auth.uid()
  or (project_id is not null and public.is_project_member(project_id, auth.uid()))
  or (organization_id is not null and public.is_org_member(organization_id, auth.uid()))
);
drop policy if exists activity_logs_insert on public.activity_logs;
create policy activity_logs_insert on public.activity_logs for insert with check (actor_id = auth.uid() or public.is_platform_admin(auth.uid()));

drop policy if exists reports_select on public.reports;
create policy reports_select on public.reports for select using (reporter_id = auth.uid() or public.is_platform_admin(auth.uid()));
drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert with check (reporter_id = auth.uid());
drop policy if exists reports_update on public.reports;
create policy reports_update on public.reports for update using (public.is_platform_admin(auth.uid()));

drop policy if exists moderation_actions_select on public.moderation_actions;
create policy moderation_actions_select on public.moderation_actions for select using (public.is_platform_admin(auth.uid()));
drop policy if exists moderation_actions_write on public.moderation_actions;
create policy moderation_actions_write on public.moderation_actions for all using (public.is_platform_admin(auth.uid())) with check (public.is_platform_admin(auth.uid()));
