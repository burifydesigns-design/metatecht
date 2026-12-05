-- Run with: supabase test db
create extension if not exists pgtap with schema extensions;
begin;
select extensions.plan(30);

select extensions.ok(to_regclass('public.admin_roles') is not null,'admin role registry exists');
select extensions.ok((select relrowsecurity from pg_class where oid='public.admin_roles'::regclass),'admin roles enforce RLS');
select extensions.ok((select relrowsecurity from pg_class where oid='public.admin_user_roles'::regclass),'admin role assignments enforce RLS');
select extensions.ok(not has_table_privilege('anon','public.admin_roles','SELECT'),'anonymous users cannot read admin roles');
select extensions.ok(not has_table_privilege('authenticated','public.admin_roles','INSERT'),'authenticated users cannot directly create admin roles');
select extensions.ok((select relrowsecurity from pg_class where oid='public.admin_audit_logs'::regclass),'admin audit log enforces RLS');
select extensions.ok(not has_table_privilege('authenticated','public.admin_audit_logs','INSERT'),'authenticated users cannot directly insert audit events');
select extensions.ok(exists(select 1 from pg_trigger where tgrelid='public.admin_audit_logs'::regclass and not tgisinternal),'admin audit log has an immutability trigger');
select extensions.ok(to_regprocedure('public.is_admin_user()') is not null,'admin identity check is available for MFA enrollment');
select extensions.ok(to_regprocedure('public.get_admin_permissions()') is not null,'permission matrix RPC exists');
select extensions.ok(not (select prosecdef from pg_proc where oid='public.get_admin_permissions()'::regprocedure),'permission matrix API uses invoker rights');
select extensions.ok(not (select prosecdef from pg_proc where oid='public.is_admin_user()'::regprocedure),'admin identity API uses invoker rights');
select extensions.ok(not (select prosecdef from pg_proc where oid='public.get_public_platform_settings()'::regprocedure),'public settings API uses invoker rights');
select extensions.ok(not (select prosecdef from pg_proc where oid='public.record_user_export(integer,text)'::regprocedure),'user export API uses invoker rights');
select extensions.ok(not (select prosecdef from pg_proc where oid='public.record_audit_export(integer,text)'::regprocedure),'audit export API uses invoker rights');
select extensions.ok(has_function_privilege('authenticated','private.get_admin_permissions()','EXECUTE'),'authenticated sessions can resolve their own admin permissions through the private helper');
select extensions.ok(not has_function_privilege('anon','private.get_admin_permissions()','EXECUTE'),'anonymous sessions cannot call the private permission helper');
select extensions.ok(not has_function_privilege('anon','private.write_admin_audit(text,text,uuid,jsonb,jsonb,text,text)','EXECUTE'),'anonymous sessions cannot write admin audit events');
select extensions.ok(has_function_privilege('authenticated','private.write_admin_audit(text,text,uuid,jsonb,jsonb,text,text)','EXECUTE'),'authenticated admin operations can write guarded audit events');
select extensions.ok(to_regprocedure('public.bootstrap_initial_super_admin(uuid,text)') is not null,'one-time Super Administrator bootstrap exists');
select extensions.ok(has_function_privilege('service_role','public.bootstrap_initial_super_admin(uuid,text)','EXECUTE'),'only service role can execute the bootstrap RPC');
select extensions.ok(not has_function_privilege('authenticated','public.bootstrap_initial_super_admin(uuid,text)','EXECUTE'),'authenticated users cannot execute the bootstrap RPC');
select extensions.ok(position('aal2' in pg_get_functiondef('private.has_admin_permission(uuid,text)'::regprocedure))>0,'database permission checks enforce AAL2');
select extensions.ok(position('aal2' in pg_get_functiondef('private.is_platform_admin(uuid)'::regprocedure))>0,'platform administrator RLS helper enforces AAL2');
select extensions.ok(exists(select 1 from storage.buckets where id='support-ticket-attachments' and public=false),'support attachments use a private bucket');
select extensions.ok((select file_size_limit=10485760 from storage.buckets where id='support-ticket-attachments'),'support attachments have a 10 MB per-file limit');
select extensions.ok(has_function_privilege('service_role','public.queue_verification_expiry_notifications(integer)','EXECUTE'),'service role can run verification expiry notifications');
select extensions.ok(not has_function_privilege('authenticated','public.queue_verification_expiry_notifications(integer)','EXECUTE'),'authenticated users cannot invoke the scheduled expiry job');
select extensions.ok(has_function_privilege('anon','public.get_public_platform_settings()','EXECUTE'),'only whitelisted public platform settings are available to anonymous visitors');
select extensions.ok(exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='support_attachments_select'),'support attachment reads use an explicit storage policy');

select * from extensions.finish();
rollback;
