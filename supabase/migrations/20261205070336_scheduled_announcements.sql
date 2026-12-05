grant usage on schema private to service_role;
create or replace function private.schedule_announcement(
 p_announcement_id uuid,p_scheduled_at timestamptz,p_confirmed boolean,p_reason text
)
returns integer language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_announcement record; v_count integer;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.communication.manage') then
  raise exception 'Insufficient permission to schedule announcements' using errcode='42501';
 end if;
 if p_confirmed is not true or p_scheduled_at is null or p_scheduled_at<now()+interval '5 minutes'
  or length(trim(coalesce(p_reason,'')))<10 then
  raise exception 'Confirm the schedule, choose a time at least five minutes in the future and provide a reason' using errcode='22023';
 end if;
 select * into v_announcement from public.platform_announcements where id=p_announcement_id for update;
 if not found then raise exception 'Announcement not found' using errcode='P0002'; end if;
 if v_announcement.status<>'draft' then raise exception 'Only draft announcements can be scheduled' using errcode='23514'; end if;
 if v_announcement.send_email then raise exception 'Email delivery is not configured; scheduled announcements are in-app only' using errcode='55000'; end if;
 select private.preview_announcement_recipients(p_announcement_id) into v_count;
 if v_count>1000 and not exists(
  select 1 from public.admin_user_roles aur join public.admin_roles ar on ar.id=aur.role_id
  where aur.user_id=v_actor and ar.role_key='platform_super_admin' and ar.is_active=true
 ) then raise exception 'Announcements to more than 1,000 recipients require Super Administrator approval' using errcode='42501'; end if;
 update public.platform_announcements set status='scheduled',scheduled_at=p_scheduled_at,updated_at=now()
 where id=p_announcement_id;
 perform private.write_admin_audit('announcement.scheduled','platform_announcement',p_announcement_id,
  jsonb_build_object('status','draft'),
  jsonb_build_object('status','scheduled','scheduled_at',p_scheduled_at,'recipient_count',v_count),
  p_reason,'info');
 return v_count;
end;
$$;

create or replace function private.unschedule_announcement(p_announcement_id uuid,p_reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_old timestamptz;
begin
 if v_actor is null or not private.has_admin_permission(v_actor,'admin.communication.manage') then
  raise exception 'Insufficient permission to change announcement schedules' using errcode='42501';
 end if;
 if length(trim(coalesce(p_reason,'')))<10 then raise exception 'A reason of at least 10 characters is required' using errcode='22023'; end if;
 select scheduled_at into v_old from public.platform_announcements
 where id=p_announcement_id and status='scheduled' for update;
 if not found then raise exception 'Scheduled announcement not found' using errcode='P0002'; end if;
 update public.platform_announcements set status='draft',scheduled_at=null,updated_at=now() where id=p_announcement_id;
 perform private.write_admin_audit('announcement.unscheduled','platform_announcement',p_announcement_id,
  jsonb_build_object('status','scheduled','scheduled_at',v_old),
  jsonb_build_object('status','draft','scheduled_at',null),p_reason,'warning');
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
 if v_old_status not in ('draft','scheduled','published') then raise exception 'Only draft, scheduled or published announcements can be archived' using errcode='23514'; end if;
 update public.platform_announcements set status='archived',scheduled_at=null,updated_at=now() where id=p_announcement_id;
 perform private.write_admin_audit('announcement.archived','platform_announcement',p_announcement_id,
  jsonb_build_object('status',v_old_status),jsonb_build_object('status','archived'),p_reason,'warning');
end;
$$;

create or replace function private.publish_due_announcements(p_limit integer default 20)
returns integer language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_announcement record; v_delivered integer; v_total integer:=0;
begin
 if coalesce(auth.role(),'')<>'service_role' then
  raise exception 'Scheduled announcement publishing is restricted to the service role' using errcode='42501';
 end if;
 if p_limit is null or p_limit<1 or p_limit>100 then raise exception 'Batch limit must be between 1 and 100' using errcode='22023'; end if;
 for v_announcement in
  select id,title,body,audience from public.platform_announcements
  where status='scheduled' and scheduled_at<=now()
  order by scheduled_at asc
  for update skip locked
  limit p_limit
 loop
  update public.platform_announcements set status='published',published_at=now(),updated_at=now()
  where id=v_announcement.id;
  with new_deliveries as (
   insert into public.platform_announcement_deliveries(announcement_id,user_id,channel,status,delivered_at)
   select v_announcement.id,p.id,'in_app','delivered',now()
   from public.profiles p
   where p.is_suspended=false
    and (v_announcement.audience->'countries' is null or p.country in (select jsonb_array_elements_text(v_announcement.audience->'countries')))
    and (v_announcement.audience->'account_types' is null or p.account_type::text in (select jsonb_array_elements_text(v_announcement.audience->'account_types')))
    and (v_announcement.audience->'professional_categories' is null or p.discipline in (select jsonb_array_elements_text(v_announcement.audience->'professional_categories')))
   on conflict(announcement_id,user_id,channel) do nothing
   returning user_id
  )
  insert into public.notifications(user_id,type,title,body,data)
  select user_id,'system',v_announcement.title,v_announcement.body,jsonb_build_object('announcement_id',v_announcement.id)
  from new_deliveries;
  get diagnostics v_delivered=row_count;
  v_total:=v_total+v_delivered;
  insert into public.admin_audit_logs(actor_id,actor_role,action,resource_type,resource_id,previous_value,new_value,reason,severity)
  values(null,'system','announcement.scheduled.published','platform_announcement',v_announcement.id,
   jsonb_build_object('status','scheduled'),jsonb_build_object('status','published','recipient_count',v_delivered),
   'Scheduled in-app announcement published by the daily platform job','info');
 end loop;
 return v_total;
end;
$$;

create or replace function public.schedule_announcement(announcement_id uuid,scheduled_at timestamptz,confirmed boolean,reason text)
returns integer language sql security invoker set search_path=pg_catalog,private
as $$ select private.schedule_announcement(announcement_id,scheduled_at,confirmed,reason); $$;
create or replace function public.unschedule_announcement(announcement_id uuid,reason text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.unschedule_announcement(announcement_id,reason); $$;
create or replace function public.publish_due_announcements(batch_limit integer default 20)
returns integer language sql security invoker set search_path=pg_catalog,private
as $$ select private.publish_due_announcements(batch_limit); $$;

revoke all on function private.schedule_announcement(uuid,timestamptz,boolean,text) from public,anon;
revoke all on function private.unschedule_announcement(uuid,text) from public,anon;
revoke all on function private.publish_due_announcements(integer) from public,anon,authenticated;
grant execute on function private.schedule_announcement(uuid,timestamptz,boolean,text) to authenticated;
grant execute on function private.unschedule_announcement(uuid,text) to authenticated;
grant execute on function private.publish_due_announcements(integer) to service_role;
revoke all on function public.schedule_announcement(uuid,timestamptz,boolean,text) from public,anon;
revoke all on function public.unschedule_announcement(uuid,text) from public,anon;
revoke all on function public.publish_due_announcements(integer) from public,anon,authenticated;
grant execute on function public.schedule_announcement(uuid,timestamptz,boolean,text) to authenticated;
grant execute on function public.unschedule_announcement(uuid,text) to authenticated;
grant execute on function public.publish_due_announcements(integer) to service_role;
