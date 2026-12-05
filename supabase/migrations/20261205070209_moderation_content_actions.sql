alter table public.moderation_actions add column if not exists previous_value jsonb;
alter table public.moderation_actions add column if not exists new_value jsonb;

create or replace function private.review_report(p_report_id uuid,p_decision text,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare
 v_actor uuid:=auth.uid(); v_old_report_status text; v_entity_type text; v_entity_id uuid;
 v_new_report_status text; v_old_entity_value jsonb:=null; v_new_entity_value jsonb:=null;
 v_target_status text; v_previous_status text; v_previous_suspended boolean; v_restore_value jsonb;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.moderation.manage') then
  raise exception 'Insufficient permission to moderate reports' using errcode='42501';
 end if;
 if p_decision is null or p_decision not in ('resolve','dismiss','escalate','archive_content','restrict_content','restore_content') then
  raise exception 'Unsupported moderation decision' using errcode='22023';
 end if;
 if length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A moderation reason of at least 10 characters is required' using errcode='22023';
 end if;
 select status,entity_type,entity_id into v_old_report_status,v_entity_type,v_entity_id
 from public.reports where id=p_report_id for update;
 if not found then raise exception 'Moderation report not found' using errcode='P0002'; end if;
 if v_old_report_status in ('resolved','dismissed') then
  raise exception 'This report has already been closed' using errcode='23514';
 end if;

 if p_decision in ('archive_content','restrict_content') then
  case v_entity_type
   when 'project','projects' then
    if not private.has_admin_permission(v_actor,'admin.projects.manage') then raise exception 'Project management permission is required for this content action' using errcode='42501'; end if;
    select jsonb_build_object('status',status::text) into v_old_entity_value from public.projects where id=v_entity_id for update;
    if not found then raise exception 'Reported project no longer exists' using errcode='P0002'; end if;
    v_target_status:=case when p_decision='archive_content' then 'archived' else 'on_hold' end;
    perform private.set_project_status(v_entity_id,v_target_status::public.project_status,p_reason);
    v_new_entity_value:=jsonb_build_object('status',v_target_status);
   when 'opportunity','opportunities' then
    if not private.has_admin_permission(v_actor,'admin.opportunities.manage') then raise exception 'Opportunity management permission is required for this content action' using errcode='42501'; end if;
    select jsonb_build_object('status',status::text) into v_old_entity_value from public.opportunities where id=v_entity_id for update;
    if not found then raise exception 'Reported opportunity no longer exists' using errcode='P0002'; end if;
    v_target_status:=case when p_decision='archive_content' then 'archived' else 'closed' end;
    perform private.set_opportunity_status(v_entity_id,v_target_status::public.opportunity_status,p_reason);
    v_new_entity_value:=jsonb_build_object('status',v_target_status);
   when 'organization','organisations','organisation','organizations' then
    if p_decision='archive_content' then raise exception 'Organisation records cannot be archived through moderation' using errcode='22023'; end if;
    if not private.has_admin_permission(v_actor,'admin.organizations.manage') then raise exception 'Organisation management permission is required for this content action' using errcode='42501'; end if;
    select jsonb_build_object('is_suspended',is_suspended) into v_old_entity_value from public.organizations where id=v_entity_id for update;
    if not found then raise exception 'Reported organisation no longer exists' using errcode='P0002'; end if;
    perform private.set_organization_suspension(v_entity_id,true,p_reason);
    v_new_entity_value:=jsonb_build_object('is_suspended',true);
   when 'profile','user','users','profiles' then
    if p_decision='archive_content' then raise exception 'User accounts cannot be archived through moderation' using errcode='22023'; end if;
    if not private.has_admin_permission(v_actor,'admin.users.manage') then raise exception 'User management permission is required for this content action' using errcode='42501'; end if;
    select jsonb_build_object('account_status',account_status) into v_old_entity_value from public.profiles where id=v_entity_id for update;
    if not found then raise exception 'Reported user no longer exists' using errcode='P0002'; end if;
    perform private.set_user_account_status(v_entity_id,'restricted',p_reason);
    v_new_entity_value:=jsonb_build_object('account_status','restricted');
   else
    raise exception 'This report type does not support automated content actions; resolve or escalate it for manual review' using errcode='22023';
  end case;
 elsif p_decision='restore_content' then
  select previous_value into v_restore_value from public.moderation_actions
  where report_id=p_report_id and action in ('archive_content','restrict_content')
   and previous_value is not null
  order by created_at desc limit 1;
  if v_restore_value is null then raise exception 'No previous moderation state is available to restore' using errcode='P0002'; end if;
  case v_entity_type
   when 'project','projects' then
    if not private.has_admin_permission(v_actor,'admin.projects.manage') then raise exception 'Project management permission is required for this content action' using errcode='42501'; end if;
    select jsonb_build_object('status',status::text) into v_old_entity_value from public.projects where id=v_entity_id for update;
    if not found then raise exception 'Reported project no longer exists' using errcode='P0002'; end if;
    v_previous_status:=v_restore_value->>'status';
    if v_previous_status is null then raise exception 'Previous project status is unavailable' using errcode='22023'; end if;
    perform private.set_project_status(v_entity_id,v_previous_status::public.project_status,p_reason);
    v_new_entity_value:=jsonb_build_object('status',v_previous_status);
   when 'opportunity','opportunities' then
    if not private.has_admin_permission(v_actor,'admin.opportunities.manage') then raise exception 'Opportunity management permission is required for this content action' using errcode='42501'; end if;
    select jsonb_build_object('status',status::text) into v_old_entity_value from public.opportunities where id=v_entity_id for update;
    if not found then raise exception 'Reported opportunity no longer exists' using errcode='P0002'; end if;
    v_previous_status:=v_restore_value->>'status';
    if v_previous_status is null then raise exception 'Previous opportunity status is unavailable' using errcode='22023'; end if;
    perform private.set_opportunity_status(v_entity_id,v_previous_status::public.opportunity_status,p_reason);
    v_new_entity_value:=jsonb_build_object('status',v_previous_status);
   when 'organization','organisations','organisation','organizations' then
    if not private.has_admin_permission(v_actor,'admin.organizations.manage') then raise exception 'Organisation management permission is required for this content action' using errcode='42501'; end if;
    select jsonb_build_object('is_suspended',is_suspended) into v_old_entity_value from public.organizations where id=v_entity_id for update;
    if not found then raise exception 'Reported organisation no longer exists' using errcode='P0002'; end if;
    v_previous_suspended:=coalesce((v_restore_value->>'is_suspended')::boolean,false);
    perform private.set_organization_suspension(v_entity_id,v_previous_suspended,p_reason);
    v_new_entity_value:=jsonb_build_object('is_suspended',v_previous_suspended);
   when 'profile','user','users','profiles' then
    if not private.has_admin_permission(v_actor,'admin.users.manage') then raise exception 'User management permission is required for this content action' using errcode='42501'; end if;
    select jsonb_build_object('account_status',account_status) into v_old_entity_value from public.profiles where id=v_entity_id for update;
    if not found then raise exception 'Reported user no longer exists' using errcode='P0002'; end if;
    v_previous_status:=v_restore_value->>'account_status';
    if v_previous_status is null then raise exception 'Previous user account status is unavailable' using errcode='22023'; end if;
    perform private.set_user_account_status(v_entity_id,v_previous_status,p_reason);
    v_new_entity_value:=jsonb_build_object('account_status',v_previous_status);
   else
    raise exception 'This report type does not support automated restoration' using errcode='22023';
  end case;
 end if;

 v_new_report_status:=case p_decision when 'dismiss' then 'dismissed' when 'escalate' then 'escalated' else 'resolved' end;
 update public.reports set status=v_new_report_status,updated_at=now() where id=p_report_id;
 insert into public.moderation_actions(actor_id,report_id,entity_type,entity_id,action,notes,previous_value,new_value)
 values(v_actor,p_report_id,v_entity_type,v_entity_id,p_decision,trim(p_reason),v_old_entity_value,v_new_entity_value);
 perform private.write_admin_audit('moderation.report.'||p_decision,'report',p_report_id,
  jsonb_build_object('report_status',v_old_report_status,'entity',v_old_entity_value),
  jsonb_build_object('report_status',v_new_report_status,'entity',v_new_entity_value,'entity_type',v_entity_type,'entity_id',v_entity_id),
  p_reason,case when p_decision='escalate' then 'warning' else 'high' end);
end;
$$;
