-- Preserve audit rows even when a referenced administrator profile is deleted.
alter table public.admin_audit_logs
 drop constraint if exists admin_audit_logs_actor_id_fkey;

create or replace function private.prevent_admin_audit_mutation()
returns trigger language plpgsql
set search_path=pg_catalog as $$
begin
 raise exception 'Administrative audit records are append-only.'
  using errcode='55000';
end;
$$;
revoke all on function private.prevent_admin_audit_mutation() from public,anon,authenticated;

drop trigger if exists admin_audit_logs_append_only on public.admin_audit_logs;
create trigger admin_audit_logs_append_only
 before update or delete on public.admin_audit_logs
 for each row execute function private.prevent_admin_audit_mutation();
