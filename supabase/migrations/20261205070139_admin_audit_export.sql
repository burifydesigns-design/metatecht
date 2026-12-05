create or replace function public.record_audit_export(row_count integer,reason text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
begin
 if not private.has_admin_permission((select auth.uid()),'admin.audit.export')
  or not private.has_admin_permission((select auth.uid()),'admin.audit.write') then
  raise exception 'Insufficient permission to export audit records' using errcode='42501';
 end if;
 if row_count<0 or length(trim(coalesce(reason,'')))<10 then
  raise exception 'A valid row count and export reason are required' using errcode='22023';
 end if;
 perform private.write_admin_audit('audit.records.exported','audit_export',null,null,
  jsonb_build_object('row_count',row_count,'fields','actor_id,actor_role,action,resource_type,resource_id,reason,severity,created_at,previous_value,new_value'),
  reason,'warning');
end;
$$;
revoke all on function public.record_audit_export(integer,text) from public,anon;
grant execute on function public.record_audit_export(integer,text) to authenticated;
