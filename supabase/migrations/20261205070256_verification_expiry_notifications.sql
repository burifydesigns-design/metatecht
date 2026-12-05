grant usage on schema private to service_role;
create table if not exists public.verification_expiry_notifications (
 id uuid primary key default gen_random_uuid(),
 verification_id uuid not null references public.professional_verifications(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 expiry_date date not null,
 notification_stage text not null check (notification_stage in ('upcoming','expired')),
 created_at timestamptz not null default now(),
 unique(verification_id,expiry_date,notification_stage)
);
create index if not exists verification_expiry_notifications_user_idx
 on public.verification_expiry_notifications(user_id,created_at desc);
alter table public.verification_expiry_notifications enable row level security;
revoke all on public.verification_expiry_notifications from anon,authenticated;

create or replace function private.queue_verification_expiry_notifications(p_days integer default 30)
returns integer language plpgsql security definer
set search_path=pg_catalog,public,private as $$
declare v_count integer:=0; v_rows integer:=0;
begin
 if p_days<1 or p_days>90 then raise exception 'Expiry notification horizon must be between 1 and 90 days' using errcode='22023'; end if;

 with due as (
  select id,user_id,document_expiry_date
  from public.professional_verifications
  where status='approved' and document_expiry_date between current_date and current_date+p_days
 ), created as (
  insert into public.verification_expiry_notifications(verification_id,user_id,expiry_date,notification_stage)
  select id,user_id,document_expiry_date,'upcoming' from due
  on conflict(verification_id,expiry_date,notification_stage) do nothing
  returning verification_id,user_id,expiry_date
 )
 insert into public.notifications(user_id,type,title,body,data)
 select user_id,'system','Professional verification expires soon',
  'Your professional verification document expires on '||expiry_date::text||'. Please upload a current document before it expires.',
  jsonb_build_object('verification_id',verification_id,'expiry_date',expiry_date,'notification_stage','upcoming')
 from created;
 get diagnostics v_rows=row_count;
 v_count:=v_count+v_rows;

 with expired as (
  update public.professional_verifications
  set status='expired',updated_at=now(),
   review_reason=coalesce(review_reason,'The approved verification document has expired.')
  where status='approved' and document_expiry_date<current_date
  returning id,user_id,document_expiry_date
 ), created as (
  insert into public.verification_expiry_notifications(verification_id,user_id,expiry_date,notification_stage)
  select id,user_id,document_expiry_date,'expired' from expired
  on conflict(verification_id,expiry_date,notification_stage) do nothing
  returning verification_id,user_id,expiry_date
 )
 insert into public.notifications(user_id,type,title,body,data)
 select user_id,'system','Professional verification expired',
  'Your professional verification document has expired. Submit updated evidence to restore verified status.',
  jsonb_build_object('verification_id',verification_id,'expiry_date',expiry_date,'notification_stage','expired')
 from created;
 get diagnostics v_rows=row_count;
 v_count:=v_count+v_rows;

 insert into public.admin_audit_logs(actor_id,actor_role,action,resource_type,resource_id,previous_value,new_value,reason,severity)
 select null,'system','verification.expired','professional_verification',v.id,
  jsonb_build_object('status','approved'),jsonb_build_object('status','expired','expiry_date',v.document_expiry_date),
  'Automated document-expiry enforcement','warning'
 from public.professional_verifications v
 where v.status='expired' and v.updated_at >= now()-interval '2 minutes'
  and v.document_expiry_date<current_date
  and not exists(
   select 1 from public.admin_audit_logs a
   where a.resource_id=v.id and a.action='verification.expired'
    and a.created_at >= now()-interval '2 minutes'
  );

 return v_count;
end;
$$;

create or replace function public.queue_verification_expiry_notifications(days_ahead integer default 30)
returns integer language sql security invoker set search_path=pg_catalog,private
as $$ select private.queue_verification_expiry_notifications(days_ahead); $$;
revoke all on function private.queue_verification_expiry_notifications(integer) from public,anon,authenticated;
grant execute on function private.queue_verification_expiry_notifications(integer) to service_role;
revoke all on function public.queue_verification_expiry_notifications(integer) from public,anon,authenticated;
grant execute on function public.queue_verification_expiry_notifications(integer) to service_role;
