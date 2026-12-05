create or replace function private.update_announcement_draft(
 p_announcement_id uuid,p_title text,p_body text,p_audience jsonb,p_reason text
)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_old record;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.communication.manage') then
  raise exception 'Insufficient permission to edit announcements' using errcode='42501';
 end if;
 if length(trim(coalesce(p_title,'')))<3 or length(trim(coalesce(p_body,'')))<5
  or jsonb_typeof(p_audience)<>'object' or length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'Valid title, body, audience and reason are required' using errcode='22023';
 end if;
 select title,body,audience,status into v_old from public.platform_announcements
 where id=p_announcement_id for update;
 if not found then raise exception 'Announcement not found' using errcode='P0002'; end if;
 if v_old.status<>'draft' then raise exception 'Only draft announcements can be edited' using errcode='23514'; end if;
 update public.platform_announcements set title=trim(p_title),body=trim(p_body),audience=p_audience,updated_at=now()
 where id=p_announcement_id;
 perform private.write_admin_audit('announcement.draft.updated','platform_announcement',p_announcement_id,
  jsonb_build_object('title',v_old.title,'body',v_old.body,'audience',v_old.audience),
  jsonb_build_object('title',p_title,'body',p_body,'audience',p_audience),p_reason,'info');
end;
$$;

create or replace function private.archive_announcement(p_announcement_id uuid,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_old_status text;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.communication.manage') then
  raise exception 'Insufficient permission to archive announcements' using errcode='42501';
 end if;
 if length(trim(coalesce(p_reason,'')))<10 then raise exception 'A reason of at least 10 characters is required' using errcode='22023'; end if;
 select status into v_old_status from public.platform_announcements where id=p_announcement_id for update;
 if not found then raise exception 'Announcement not found' using errcode='P0002'; end if;
 if v_old_status not in ('draft','published') then raise exception 'Only draft or published announcements can be archived' using errcode='23514'; end if;
 update public.platform_announcements set status='archived',updated_at=now() where id=p_announcement_id;
 perform private.write_admin_audit('announcement.archived','platform_announcement',p_announcement_id,
  jsonb_build_object('status',v_old_status),jsonb_build_object('status','archived'),p_reason,'warning');
end;
$$;

create or replace function public.update_announcement_draft(announcement_id uuid,title text,body text,audience jsonb,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.update_announcement_draft(announcement_id,title,body,audience,reason); $$;
create or replace function public.archive_announcement(announcement_id uuid,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.archive_announcement(announcement_id,reason); $$;

revoke all on function private.update_announcement_draft(uuid,text,text,jsonb,text) from public,anon;
revoke all on function private.archive_announcement(uuid,text) from public,anon;
grant execute on function private.update_announcement_draft(uuid,text,text,jsonb,text) to authenticated;
grant execute on function private.archive_announcement(uuid,text) to authenticated;
revoke all on function public.update_announcement_draft(uuid,text,text,jsonb,text) from public,anon;
revoke all on function public.archive_announcement(uuid,text) from public,anon;
grant execute on function public.update_announcement_draft(uuid,text,text,jsonb,text) to authenticated;
grant execute on function public.archive_announcement(uuid,text) to authenticated;
