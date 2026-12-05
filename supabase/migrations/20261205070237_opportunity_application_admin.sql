create or replace function private.set_opportunity_application_status(
 p_application_id uuid,p_status public.application_status,p_reviewer_notes text,p_reason text
)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_old record;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.opportunities.manage') then
  raise exception 'Insufficient permission to manage opportunity applications' using errcode='42501';
 end if;
 if p_status is null or length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'A valid application status and reason are required' using errcode='22023';
 end if;
 select status,reviewer_notes,opportunity_id,applicant_id into v_old
 from public.opportunity_applications where id=p_application_id for update;
 if not found then raise exception 'Opportunity application not found' using errcode='P0002'; end if;
 update public.opportunity_applications set status=p_status,reviewer_notes=nullif(trim(p_reviewer_notes),'')
 where id=p_application_id;
 perform private.write_admin_audit('opportunity.application.status.changed','opportunity_application',p_application_id,
  jsonb_build_object('status',v_old.status,'reviewer_notes',v_old.reviewer_notes),
  jsonb_build_object('status',p_status,'reviewer_notes',p_reviewer_notes,'opportunity_id',v_old.opportunity_id,'applicant_id',v_old.applicant_id),
  p_reason,'high');
end;
$$;

create or replace function public.set_opportunity_application_status(application_id uuid,status public.application_status,reviewer_notes text,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.set_opportunity_application_status(application_id,status,reviewer_notes,reason); $$;
revoke all on function private.set_opportunity_application_status(uuid,public.application_status,text,text) from public,anon;
grant execute on function private.set_opportunity_application_status(uuid,public.application_status,text,text) to authenticated;
revoke all on function public.set_opportunity_application_status(uuid,public.application_status,text,text) from public,anon;
grant execute on function public.set_opportunity_application_status(uuid,public.application_status,text,text) to authenticated;
