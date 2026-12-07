-- Metatecht initial schema
create extension if not exists pgcrypto;
create extension if not exists citext;

-- Enums
do $$ begin
  create type account_type as enum ('individual','organization','client','student','supplier','contractor','other');
exception when duplicate_object then null; end $$;
do $$ begin
  create type platform_role as enum ('user','admin','moderator');
exception when duplicate_object then null; end $$;
do $$ begin
  create type org_role as enum ('owner','administrator','project_manager','member','viewer');
exception when duplicate_object then null; end $$;
do $$ begin
  create type project_stage as enum ('concept','feasibility','design','planning','tender','procurement','construction','commissioning','completed');
exception when duplicate_object then null; end $$;
do $$ begin
  create type project_status as enum ('draft','active','on_hold','completed','archived');
exception when duplicate_object then null; end $$;
do $$ begin
  create type project_visibility as enum ('public','private','organization');
exception when duplicate_object then null; end $$;
do $$ begin
  create type task_status as enum ('todo','in_progress','review','blocked','done');
exception when duplicate_object then null; end $$;
do $$ begin
  create type document_status as enum ('draft','submitted','under_review','approved','rejected','superseded');
exception when duplicate_object then null; end $$;
do $$ begin
  create type connection_status as enum ('pending','accepted','declined','withdrawn','blocked');
exception when duplicate_object then null; end $$;
do $$ begin
  create type opportunity_type as enum ('employment','consultancy','tender','construction_contract','subcontracting','supplier_opportunity','partnership','procurement_request');
exception when duplicate_object then null; end $$;
do $$ begin
  create type opportunity_status as enum ('draft','published','closed','archived');
exception when duplicate_object then null; end $$;
do $$ begin
  create type application_status as enum ('submitted','under_review','shortlisted','interview','accepted','rejected','withdrawn');
exception when duplicate_object then null; end $$;
do $$ begin
  create type notification_type as enum ('connection_request','connection_accepted','project_invitation','task_assigned','document_approval','new_message','opportunity_update','application_update','organization_invitation','system');
exception when duplicate_object then null; end $$;
do $$ begin
  create type invitation_status as enum ('pending','accepted','declined','expired','revoked');
exception when duplicate_object then null; end $$;

-- Utility functions
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
-- Profiles and platform roles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  account_type account_type,
  full_name text,
  display_name text,
  professional_title text,
  discipline text,
  country text,
  city text,
  bio text,
  avatar_url text,
  cover_url text,
  availability text,
  website text,
  phone text,
  contact_email citext,
  onboarding_completed boolean not null default false,
  onboarding_step integer not null default 0,
  is_suspended boolean not null default false,
  suspended_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

create table if not exists public.user_platform_roles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role platform_role not null default 'user',
  granted_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger user_platform_roles_updated_at before update on public.user_platform_roles
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, account_type, full_name, contact_email)
  values (
    new.id,
    case
      when new.raw_user_meta_data->>'account_type' in ('individual','organization','client','student','supplier','contractor','other')
      then (new.raw_user_meta_data->>'account_type')::public.account_type
      else null
    end,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.email
  )
  on conflict (id) do nothing;
  insert into public.user_platform_roles (user_id, role)
  values (new.id, 'user')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Organizations
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  name text not null,
  slug text not null unique,
  category text,
  description text,
  country text,
  city text,
  website text,
  logo_url text,
  cover_url text,
  contact_email citext,
  phone text,
  company_size text,
  services text[] not null default '{}',
  specializations text[] not null default '{}',
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists organizations_owner_idx on public.organizations(owner_id);
create index if not exists organizations_category_idx on public.organizations(category);
create index if not exists organizations_country_idx on public.organizations(country);
create trigger organizations_updated_at before update on public.organizations
for each row execute function public.set_updated_at();

create table if not exists public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role org_role not null default 'member',
  invited_by uuid references public.profiles(id),
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index if not exists organization_members_user_idx on public.organization_members(user_id);
create trigger organization_members_updated_at before update on public.organization_members
for each row execute function public.set_updated_at();

create table if not exists public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email citext not null,
  role org_role not null default 'member',
  status invitation_status not null default 'pending',
  token text not null unique,
  invited_by uuid not null references public.profiles(id),
  accepted_by uuid references public.profiles(id),
  expires_at timestamptz not null,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists organization_invitations_org_idx on public.organization_invitations(organization_id);
create index if not exists organization_invitations_email_idx on public.organization_invitations(email);
create trigger organization_invitations_updated_at before update on public.organization_invitations
for each row execute function public.set_updated_at();

-- Professional profile extensions
create table if not exists public.professional_skills (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  level text,
  created_at timestamptz not null default now()
);
create index if not exists professional_skills_profile_idx on public.professional_skills(profile_id);

create table if not exists public.professional_experience (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role_title text not null,
  company_name text,
  location text,
  start_date date,
  end_date date,
  is_current boolean not null default false,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists professional_experience_profile_idx on public.professional_experience(profile_id);
create trigger professional_experience_updated_at before update on public.professional_experience
for each row execute function public.set_updated_at();

create table if not exists public.professional_education (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  institution text not null,
  degree text,
  field text,
  start_date date,
  end_date date,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists professional_education_profile_idx on public.professional_education(profile_id);
create trigger professional_education_updated_at before update on public.professional_education
for each row execute function public.set_updated_at();

create table if not exists public.professional_certifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  issuer text,
  issue_date date,
  expiry_date date,
  credential_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists professional_certifications_profile_idx on public.professional_certifications(profile_id);
create trigger professional_certifications_updated_at before update on public.professional_certifications
for each row execute function public.set_updated_at();

-- Projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  owner_id uuid not null references public.profiles(id) on delete restrict,
  title text not null,
  slug text not null unique,
  description text,
  project_type text,
  location text,
  country text,
  city text,
  client_name text,
  developer_name text,
  budget_amount numeric(14,2),
  budget_currency text default 'USD',
  start_date date,
  target_completion_date date,
  stage project_stage not null default 'concept',
  status project_status not null default 'draft',
  visibility project_visibility not null default 'private',
  cover_image_url text,
  gallery_urls text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists projects_owner_idx on public.projects(owner_id);
create index if not exists projects_org_idx on public.projects(organization_id);
create index if not exists projects_visibility_idx on public.projects(visibility);
create index if not exists projects_status_idx on public.projects(status);
create index if not exists projects_stage_idx on public.projects(stage);
create trigger projects_updated_at before update on public.projects
for each row execute function public.set_updated_at();

create table if not exists public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member',
  can_edit boolean not null default false,
  can_manage_documents boolean not null default false,
  can_manage_members boolean not null default false,
  invited_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index if not exists project_members_user_idx on public.project_members(user_id);
create trigger project_members_updated_at before update on public.project_members
for each row execute function public.set_updated_at();

create table if not exists public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  description text,
  due_date date,
  status text not null default 'planned',
  sort_order integer not null default 0,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists project_milestones_project_idx on public.project_milestones(project_id);
create trigger project_milestones_updated_at before update on public.project_milestones
for each row execute function public.set_updated_at();

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  milestone_id uuid references public.project_milestones(id) on delete set null,
  title text not null,
  description text,
  status task_status not null default 'todo',
  priority text not null default 'medium',
  assignee_id uuid references public.profiles(id) on delete set null,
  due_date date,
  created_by uuid not null references public.profiles(id),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tasks_project_idx on public.tasks(project_id);
create index if not exists tasks_assignee_idx on public.tasks(assignee_id);
create index if not exists tasks_status_idx on public.tasks(status);
create trigger tasks_updated_at before update on public.tasks
for each row execute function public.set_updated_at();

create table if not exists public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists task_comments_task_idx on public.task_comments(task_id);
create trigger task_comments_updated_at before update on public.task_comments
for each row execute function public.set_updated_at();

-- Documents
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  folder_path text not null default '/',
  title text not null,
  category text,
  status document_status not null default 'draft',
  current_version_id uuid,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists documents_project_idx on public.documents(project_id);
create index if not exists documents_status_idx on public.documents(status);
create trigger documents_updated_at before update on public.documents
for each row execute function public.set_updated_at();

create table if not exists public.document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  version_number integer not null,
  file_path text not null,
  file_name text not null,
  file_size bigint,
  content_type text,
  uploaded_by uuid not null references public.profiles(id),
  notes text,
  created_at timestamptz not null default now(),
  unique (document_id, version_number)
);
create index if not exists document_versions_document_idx on public.document_versions(document_id);

alter table public.documents
  add constraint documents_current_version_fk
  foreign key (current_version_id) references public.document_versions(id) on delete set null;

create table if not exists public.document_approvals (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  version_id uuid references public.document_versions(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id),
  status document_status not null default 'under_review',
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists document_approvals_document_idx on public.document_approvals(document_id);
create trigger document_approvals_updated_at before update on public.document_approvals
for each row execute function public.set_updated_at();

-- Network and discovery
create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status connection_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint connections_no_self check (requester_id <> addressee_id),
  constraint connections_unique_pair unique (requester_id, addressee_id)
);
create index if not exists connections_requester_idx on public.connections(requester_id);
create index if not exists connections_addressee_idx on public.connections(addressee_id);
create trigger connections_updated_at before update on public.connections
for each row execute function public.set_updated_at();

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint follows_no_self check (follower_id <> following_id)
);

create table if not exists public.saved_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_type text not null check (item_type in ('profile','organization','project','opportunity')),
  item_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, item_type, item_id)
);
create index if not exists saved_items_user_idx on public.saved_items(user_id);

-- Opportunities
create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  slug text not null unique,
  description text,
  type opportunity_type not null,
  status opportunity_status not null default 'draft',
  country text,
  city text,
  remote_allowed boolean not null default false,
  budget_min numeric(14,2),
  budget_max numeric(14,2),
  currency text default 'USD',
  deadline date,
  requirements text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
create index if not exists opportunities_org_idx on public.opportunities(organization_id);
create index if not exists opportunities_status_idx on public.opportunities(status);
create index if not exists opportunities_type_idx on public.opportunities(type);
create trigger opportunities_updated_at before update on public.opportunities
for each row execute function public.set_updated_at();

create table if not exists public.opportunity_applications (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  cover_letter text,
  cv_document_path text,
  status application_status not null default 'submitted',
  reviewer_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (opportunity_id, applicant_id)
);
create index if not exists opportunity_applications_opp_idx on public.opportunity_applications(opportunity_id);
create index if not exists opportunity_applications_applicant_idx on public.opportunity_applications(applicant_id);
create trigger opportunity_applications_updated_at before update on public.opportunity_applications
for each row execute function public.set_updated_at();

-- Messaging
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles(id),
  is_direct boolean not null default true,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger conversations_updated_at before update on public.conversations
for each row execute function public.set_updated_at();

create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);
create index if not exists conversation_participants_user_idx on public.conversation_participants(user_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  edited_at timestamptz
);
create index if not exists messages_conversation_idx on public.messages(conversation_id, created_at desc);
create trigger messages_updated_at before update on public.messages
for each row execute function public.set_updated_at();

-- Notifications, calendar, models, activity, reports
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type notification_type not null,
  title text not null,
  body text,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications(user_id) where read_at is null;

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  title text not null,
  description text,
  event_type text not null default 'event',
  start_at timestamptz not null,
  end_at timestamptz,
  timezone text not null default 'UTC',
  location text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists calendar_events_owner_idx on public.calendar_events(owner_id, start_at);
create index if not exists calendar_events_project_idx on public.calendar_events(project_id, start_at);
create trigger calendar_events_updated_at before update on public.calendar_events
for each row execute function public.set_updated_at();

create table if not exists public.project_models (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  file_path text not null,
  file_name text not null,
  file_size bigint,
  content_type text,
  format text,
  uploaded_by uuid not null references public.profiles(id),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists project_models_project_idx on public.project_models(project_id);
create trigger project_models_updated_at before update on public.project_models
for each row execute function public.set_updated_at();

create table if not exists public.model_annotations (
  id uuid primary key default gen_random_uuid(),
  model_id uuid not null references public.project_models(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text,
  position jsonb not null default '{}'::jsonb,
  camera jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists model_annotations_model_idx on public.model_annotations(model_id);
create trigger model_annotations_updated_at before update on public.model_annotations
for each row execute function public.set_updated_at();

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists activity_logs_project_idx on public.activity_logs(project_id, created_at desc);
create index if not exists activity_logs_actor_idx on public.activity_logs(actor_id, created_at desc);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  entity_type text not null,
  entity_id uuid not null,
  reason text not null,
  details text,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists reports_status_idx on public.reports(status);
create trigger reports_updated_at before update on public.reports
for each row execute function public.set_updated_at();

create table if not exists public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles(id),
  report_id uuid references public.reports(id) on delete set null,
  entity_type text not null,
  entity_id uuid not null,
  action text not null,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists moderation_actions_entity_idx on public.moderation_actions(entity_type, entity_id);
