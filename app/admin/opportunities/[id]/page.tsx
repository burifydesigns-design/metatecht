import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { OpportunityStatusForm } from "@/components/admin/opportunity-status-form";
import { OpportunityApplicationStatusForm } from "@/components/admin/opportunity-application-status-form";
import { requireAdminPermission, hasAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminOpportunityDetailPage({params}:{params:Promise<{id:string}>}) {
  await requireAdminPermission("admin.opportunities.read");
  const {id}=await params;
  const canManage=await hasAdminPermission("admin.opportunities.manage");
  const admin=createAdminClient();
  const [{data:opportunity},{data:applications},{data:reports},{data:owner}] = await Promise.all([
    admin.from("opportunities").select("*,organization:organizations(id,name)").eq("id",id).maybeSingle(),
    admin.from("opportunity_applications").select("id,applicant_id,cover_letter,cv_document_path,status,reviewer_notes,created_at,updated_at,profile:profiles(id,full_name,contact_email,professional_title,country)").eq("opportunity_id",id).order("created_at",{ascending:false}).limit(250),
    admin.from("reports").select("id,reporter_id,reason,details,status,created_at").in("entity_type",["opportunity","opportunities"]).eq("entity_id",id).order("created_at",{ascending:false}).limit(50),
    admin.from("profiles").select("id,full_name,contact_email").eq("id",(await admin.from("opportunities").select("created_by").eq("id",id).maybeSingle()).data?.created_by??"00000000-0000-0000-0000-000000000000").maybeSingle(),
  ]);
  if(!opportunity) notFound();
  const organization=opportunity.organization as unknown as {id:string;name:string}|null;
  const breakdown=(applications??[]).reduce((acc,application)=>{acc[application.status]=(acc[application.status]??0)+1;return acc;},{} as Record<string,number>);

  return (
    <div className="space-y-6">
      <Link href="/admin/opportunities" className="text-sm underline">Back to opportunities</Link>
      <SectionHeading eyebrow="Marketplace oversight" title={opportunity.title} description={[opportunity.type,opportunity.city,opportunity.country].filter(Boolean).join(" · ")}/>
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Listing information</h2>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                ["Listing ID",opportunity.id],["Owner",owner?.full_name||owner?.contact_email||opportunity.created_by],
                ["Organisation",organization?.name||"Independent listing"],["Type",opportunity.type],
                ["Country",opportunity.country],["City",opportunity.city],["Remote allowed",opportunity.remote_allowed?"Yes":"No"],
                ["Budget range",opportunity.budget_min||opportunity.budget_max?`${opportunity.currency||"USD"} ${opportunity.budget_min??"—"} – ${opportunity.budget_max??"—"}`:"Not supplied"],
                ["Deadline",opportunity.deadline],["Status",opportunity.status],["Created",new Date(opportunity.created_at).toLocaleString()],
                ["Published",opportunity.published_at?new Date(opportunity.published_at).toLocaleString():"Not published"],
              ].map(([label,value])=><div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-all text-sm">{value||"Not supplied"}</dd></div>)}
            </dl>
            {opportunity.description?<div className="mt-4 border-t border-border pt-4"><p className="text-xs text-muted-foreground">Description</p><p className="mt-1 whitespace-pre-wrap text-sm">{opportunity.description}</p></div>:null}
            {opportunity.requirements?<div className="mt-4 border-t border-border pt-4"><p className="text-xs text-muted-foreground">Requirements</p><p className="mt-1 whitespace-pre-wrap text-sm">{opportunity.requirements}</p></div>:null}
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-serif text-2xl">Applications</h2><p className="text-sm text-muted-foreground">{applications?.length??0} total</p></div>
            <div className="mt-3 flex flex-wrap gap-2">{Object.entries(breakdown).map(([status,count])=><span key={status} className="border border-border px-2 py-1 text-xs">{status.replaceAll("_"," ")}: {count}</span>)}</div>
            <div className="mt-3 divide-y divide-border">
              {(applications??[]).map((application)=>{
                const profile=application.profile as unknown as {id:string;full_name:string|null;contact_email:string|null;professional_title:string|null;country:string|null}|null;
                return <div key={application.id} className="grid gap-4 py-4 lg:grid-cols-[1fr_300px]">
                  <div><p className="text-sm font-medium">{profile?.full_name||profile?.contact_email||application.applicant_id}</p><p className="text-xs text-muted-foreground">{profile?.professional_title||"Professional title not supplied"} · {profile?.country||"Country not supplied"}</p><Link href={`/admin/users/${application.applicant_id}`} className="mt-1 inline-block text-xs underline">View applicant account</Link><p className="mt-2 text-xs text-muted-foreground">Submitted {new Date(application.created_at).toLocaleString()} · Status: {application.status.replaceAll("_"," ")}</p>{application.cover_letter?<div className="mt-3 border-l-2 border-border pl-3"><p className="text-xs text-muted-foreground">Cover letter</p><p className="mt-1 whitespace-pre-wrap text-sm">{application.cover_letter}</p></div>:null}{application.cv_document_path?<p className="mt-2 break-all text-xs text-muted-foreground">CV path recorded; private CV preview is not configured for this repository.</p>:null}</div>
                  {canManage?<OpportunityApplicationStatusForm applicationId={application.id} currentStatus={application.status} reviewerNotes={application.reviewer_notes}/>:application.reviewer_notes?<p className="text-xs text-muted-foreground">Reviewer notes: {application.reviewer_notes}</p>:null}
                </div>;
              })}
              {(applications??[]).length===0?<p className="py-3 text-sm text-muted-foreground">No applications have been submitted.</p>:null}
            </div>
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Reported listings</h2>
            <div className="mt-3 divide-y divide-border">
              {(reports??[]).map((report)=><div key={report.id} className="py-3"><p className="text-sm font-medium">{report.reason} · {report.status}</p><p className="mt-1 text-xs text-muted-foreground">{report.details||"No additional details"} · {new Date(report.created_at).toLocaleDateString()}</p><Link href="/admin/moderation" className="mt-1 inline-block text-xs underline">Open moderation queue</Link></div>)}
              {(reports??[]).length===0?<p className="py-3 text-sm text-muted-foreground">No reports recorded for this listing.</p>:null}
            </div>
          </CardContent></Card>
        </div>
        <div className="space-y-4">
          {canManage?<Card><CardContent className="p-5"><h2 className="font-serif text-2xl">Listing controls</h2><div className="mt-4"><OpportunityStatusForm opportunityId={opportunity.id} currentStatus={opportunity.status}/></div></CardContent></Card>:null}
        </div>
      </div>
    </div>
  );
}
