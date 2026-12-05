import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<{ q?: string; severity?: string; actorId?: string; resourceType?: string; page?: string }> }) {
  const { supabase } = await requireAdminPermission("admin.audit.read");
  const { data: permissionData } = await supabase.rpc("get_admin_permissions");
  const canExport = new Set(permissionData ?? []).has("admin.audit.export");
  const { q = "", severity = "", actorId = "", resourceType = "", page = "1" } = await searchParams;
  const pageNumber = Math.max(1,Number.parseInt(page,10)||1);
  const admin = createAdminClient();
  let query = admin.from("admin_audit_logs")
    .select("id,actor_id,actor_role,action,resource_type,resource_id,previous_value,new_value,reason,severity,created_at",{count:"exact"})
    .order("created_at",{ascending:false});
  const safeQ=q.replace(/[%,()]/g,"").trim();
  if(safeQ) query=query.or(`action.ilike.%${safeQ}%,resource_type.ilike.%${safeQ}%,reason.ilike.%${safeQ}%`);
  if(severity) query=query.eq("severity",severity);
  if(actorId) query=query.eq("actor_id",actorId);
  if(resourceType) query=query.eq("resource_type",resourceType);
  const {data,error,count}=await query.range((pageNumber-1)*50,pageNumber*50-1);
  const totalPages=Math.max(1,Math.ceil((count??0)/50));
  const filterParams=new URLSearchParams({q,severity,actorId,resourceType});

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="Security and accountability" title="Administrative audit log" description="Append-only administrative activity. Sensitive values are excluded from audit payloads by design. Export is permission-gated and itself audited." />
      <Card><CardContent className="p-4">
        <form action="/admin/audit" method="get" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="grid gap-1 text-xs">Action or reason<input name="q" defaultValue={q} className="h-9 border border-input bg-background px-2 text-sm" /></label>
          <label className="grid gap-1 text-xs">Severity<select name="severity" defaultValue={severity} className="h-9 border border-input bg-background px-2 text-sm"><option value="">All</option>{["info","warning","high","critical"].map((value)=><option key={value} value={value}>{value}</option>)}</select></label>
          <label className="grid gap-1 text-xs">Actor user ID<input name="actorId" defaultValue={actorId} className="h-9 border border-input bg-background px-2 text-sm" /></label>
          <label className="grid gap-1 text-xs">Resource type<input name="resourceType" defaultValue={resourceType} className="h-9 border border-input bg-background px-2 text-sm" /></label>
          <div className="flex items-end gap-2"><button className="h-9 border border-border px-4 text-sm">Apply</button><Link href="/admin/audit" className="py-2 text-xs underline">Clear</Link></div>
        </form>
      </CardContent></Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{count??0} audit event(s) · Page {pageNumber} of {totalPages}</p>
        {canExport ? <form action="/admin/audit/export" method="post" className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="q" value={q}/><input type="hidden" name="severity" value={severity}/><input type="hidden" name="actorId" value={actorId}/><input type="hidden" name="resourceType" value={resourceType}/>
          <input name="reason" minLength={10} required placeholder="Export reason" className="h-9 border border-input bg-background px-2 text-xs"/>
          <button className="h-9 border border-border px-3 text-xs">Export audit CSV</button>
        </form> : null}
      </div>
      {error?<p role="alert" className="text-sm text-destructive">{error.message}</p>:null}
      <div className="grid gap-3">
        {(data??[]).map((event)=>(
          <Card key={event.id}><CardContent className="grid gap-2 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{event.action}</p><span className="text-xs uppercase text-muted-foreground">{event.severity}</span></div>
            <p className="text-xs text-muted-foreground">{event.actor_role||"Unknown role"} · Actor {event.actor_id||"unavailable"}</p>
            <p className="text-sm">{event.resource_type}{event.resource_id? ` · ${event.resource_id}`:""}</p>
            {event.reason?<p className="text-sm text-muted-foreground">{event.reason}</p>:null}
            <p className="text-xs text-muted-foreground">{new Date(event.created_at).toLocaleString()}</p>
            {event.previous_value||event.new_value?<details className="text-xs"><summary className="cursor-pointer underline">View recorded change</summary><pre className="mt-2 overflow-x-auto whitespace-pre-wrap bg-muted p-3">{JSON.stringify({previous:event.previous_value,next:event.new_value},null,2)}</pre></details>:null}
          </CardContent></Card>
        ))}
        {!error&&(data??[]).length===0?<p className="text-sm text-muted-foreground">No audit events match these filters.</p>:null}
      </div>
      <div className="flex justify-between"><Link href={pageNumber<=1?"#":`/admin/audit?${filterParams.toString()}&page=${pageNumber-1}`} className={pageNumber<=1?"pointer-events-none text-xs text-muted-foreground":"text-xs underline"}>Previous</Link><Link href={pageNumber>=totalPages?"#":`/admin/audit?${filterParams.toString()}&page=${pageNumber+1}`} className={pageNumber>=totalPages?"pointer-events-none text-xs text-muted-foreground":"text-xs underline"}>Next</Link></div>
    </div>
  );
}
