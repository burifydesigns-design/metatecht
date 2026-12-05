import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { ReportReviewForm } from "@/components/admin/report-review-form";
import { requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminModerationPage({ searchParams }: { searchParams: Promise<{q?:string;status?:string;entityType?:string;page?:string}> }) {
  const {supabase}=await requireAdminPermission("admin.moderation.read");
  const {data:permissionData}=await supabase.rpc("get_admin_permissions");
  const permissions=new Set(permissionData??[]);
  const canModerate=permissions.has("admin.moderation.manage");
  const {q="",status="open",entityType="",page="1"}=await searchParams;
  const pageNumber=Math.max(1,Number.parseInt(page,10)||1);
  const admin=createAdminClient();
  let query=admin.from("reports").select("id,reporter_id,entity_type,entity_id,reason,details,status,created_at",{count:"exact"}).order("created_at",{ascending:false});
  const safeQ=q.replace(/[%,()]/g,"").trim();
  if(safeQ) query=query.or(`reason.ilike.%${safeQ}%,details.ilike.%${safeQ}%`);
  if(status!=="all") query=query.eq("status",status);
  if(entityType) query=query.eq("entity_type",entityType);
  const {data,error,count}=await query.range((pageNumber-1)*25,pageNumber*25-1);
  const reportIds=(data??[]).map((report)=>report.id);
  const {data:priorActions}=reportIds.length?await admin.from("moderation_actions").select("report_id,action").in("report_id",reportIds).in("action",["archive_content","restrict_content"]):{data:[]};
  const restorableReports=new Set((priorActions??[]).map((action)=>action.report_id));
  const totalPages=Math.max(1,Math.ceil((count??0)/25));

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="Community governance" title="Moderation reports" description="Review reports, escalate cases and—where the operator has the corresponding resource permission—archive, restrict or restore reported content. Archiving is reversible; no content is silently deleted."/>
      <Card><CardContent className="p-4"><form action="/admin/moderation" method="get" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="grid gap-1 text-xs">Search report details<input name="q" defaultValue={q} className="h-9 border border-input bg-background px-2 text-sm"/></label>
        <label className="grid gap-1 text-xs">Status<select name="status" defaultValue={status} className="h-9 border border-input bg-background px-2 text-sm"><option value="open">Open</option><option value="under_review">Under review</option><option value="escalated">Escalated</option><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option><option value="all">All</option></select></label>
        <label className="grid gap-1 text-xs">Entity type<input name="entityType" defaultValue={entityType} placeholder="project, profile..." className="h-9 border border-input bg-background px-2 text-sm"/></label>
        <div className="flex items-end gap-2"><button className="h-9 border border-border px-4 text-sm">Apply</button><Link href="/admin/moderation" className="py-2 text-xs underline">Clear</Link></div>
      </form></CardContent></Card>
      <p className="text-sm text-muted-foreground">{count??0} report(s) · Page {pageNumber} of {totalPages}</p>
      {error?<p role="alert" className="text-sm text-destructive">{error.message}</p>:null}
      <div className="grid gap-3">
        {(data??[]).map((report)=>{
          const entity=report.entity_type.toLowerCase();
          const contentActions:("archive_content"|"restrict_content"|"restore_content")[]=[];
          const canRestore=restorableReports.has(report.id);
          if(["project","projects"].includes(entity)&&permissions.has("admin.projects.manage")) { contentActions.push("archive_content","restrict_content"); if(canRestore) contentActions.push("restore_content"); }
          if(["opportunity","opportunities"].includes(entity)&&permissions.has("admin.opportunities.manage")) { contentActions.push("archive_content","restrict_content"); if(canRestore) contentActions.push("restore_content"); }
          if(["organization","organisations","organisation","organizations"].includes(entity)&&permissions.has("admin.organizations.manage")) { contentActions.push("restrict_content"); if(canRestore) contentActions.push("restore_content"); }
          if(["profile","user","users","profiles"].includes(entity)&&permissions.has("admin.users.manage")) { contentActions.push("restrict_content"); if(canRestore) contentActions.push("restore_content"); }
          return (
            <Card key={report.id}><CardContent className="grid gap-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{report.reason}</p><span className="text-xs capitalize text-muted-foreground">{report.status.replaceAll("_"," ")}</span></div>
              <p className="text-sm text-muted-foreground">{report.details||"No additional details supplied."}</p>
              <p className="break-all text-xs text-muted-foreground">Target: {report.entity_type} · {report.entity_id}</p>
              <p className="break-all text-xs text-muted-foreground">Reporter: {report.reporter_id} · {new Date(report.created_at).toLocaleString()}</p>
              {canModerate&&!["resolved","dismissed"].includes(report.status)?<ReportReviewForm reportId={report.id} contentActions={contentActions}/>:null}
            </CardContent></Card>
          );
        })}
        {!error&&(data??[]).length===0?<p className="text-sm text-muted-foreground">No reports match these filters.</p>:null}
      </div>
      <div className="flex justify-between"><Link href={pageNumber<=1?"#":`/admin/moderation?q=${encodeURIComponent(q)}&status=${status}&entityType=${encodeURIComponent(entityType)}&page=${pageNumber-1}`} className={pageNumber<=1?"pointer-events-none text-xs text-muted-foreground":"text-xs underline"}>Previous</Link><Link href={pageNumber>=totalPages?"#":`/admin/moderation?q=${encodeURIComponent(q)}&status=${status}&entityType=${encodeURIComponent(entityType)}&page=${pageNumber+1}`} className={pageNumber>=totalPages?"pointer-events-none text-xs text-muted-foreground":"text-xs underline"}>Next</Link></div>
    </div>
  );
}
