insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values(
 'support-ticket-attachments','support-ticket-attachments',false,10485760,
 array[
  'application/pdf','image/jpeg','image/png','image/webp','text/plain',
  'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation'
 ]
)
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists support_attachments_select on storage.objects;
create policy support_attachments_select on storage.objects for select to authenticated
using(
 bucket_id='support-ticket-attachments'
 and (
  private.has_admin_permission((select auth.uid()),'admin.support.read')
  or exists(
   select 1 from public.support_ticket_messages m
   join public.support_tickets t on t.id=m.ticket_id
   where t.id=split_part(storage.objects.name,'/',1)::uuid
    and t.created_by=(select auth.uid())
    and m.is_internal=false
    and m.attachment_paths @> array[storage.objects.name]
  )
 )
);

drop policy if exists support_attachments_insert on storage.objects;
create policy support_attachments_insert on storage.objects for insert to authenticated
with check(
 bucket_id='support-ticket-attachments'
 and split_part(storage.objects.name,'/',2)=(select auth.uid())::text
 and exists(
  select 1 from public.support_tickets t
  where t.id=split_part(storage.objects.name,'/',1)::uuid
   and (
    t.created_by=(select auth.uid())
    or private.has_admin_permission((select auth.uid()),'admin.support.manage')
   )
 )
);

drop policy if exists support_attachments_delete on storage.objects;
create policy support_attachments_delete on storage.objects for delete to authenticated
using(
 bucket_id='support-ticket-attachments'
 and (
  split_part(storage.objects.name,'/',2)=(select auth.uid())::text
  or private.has_admin_permission((select auth.uid()),'admin.support.manage')
 )
);

create or replace function private.touch_support_ticket_on_message()
returns trigger language plpgsql security definer
set search_path=pg_catalog,public,private as $$
begin
 update public.support_tickets t
 set last_message_at=now(),
  updated_at=now(),
  status=case when new.is_internal=false and new.sender_id=t.created_by and t.status in ('resolved','closed') then 'open' else t.status end,
  resolved_at=case when new.is_internal=false and new.sender_id=t.created_by and t.status in ('resolved','closed') then null else t.resolved_at end
 where t.id=new.ticket_id;
 return new;
end;
$$;
