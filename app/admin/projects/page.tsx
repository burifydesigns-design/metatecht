import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { ProjectStatusForm, ProjectTransferForm } from "@/components/admin/project-admin-controls";
import { hasAdminPermission, requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminProjectsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; country?: string; stage?: string; category?: string; organization?: string; ownerId?: string; createdFrom?: string; createdTo?: string; sort?: string; page?: string }> }) {
  await requireAdminPermission("admin.projects.read");
  const canManage = await hasAdminPermission("admin.projects.manage");
  const {q="",status="",country="",stage="",category="",organization="",ownerId="",createdFrom="",createdTo="",sort="recent",page="1"}=await searchParams;
  const pageNumber=Math.max(1,Number.parseInt(page,10)||1);
  const admin = createAdminClient();
  let query=admin.from("projects").select("id,title,status,stage,country,city,owner_id,organization_id,created_at,updated_at",{count:"exact"});
  const safeQ=q.replace(/[%,()]/g,"").trim();
  if(safeQ) {
    if(/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(safeQ)) query=query.eq("id",safeQ);
    else query=query.or(`title.ilike.%${safeQ}%,location.ilike.%${safeQ}%,city.ilike.%${safeQ}%,country.ilike.%${safeQ}%`);
  }
  if(status) query=query.eq("status",status);
  if(country) query=query.ilike("country",`%${country.replace(/[%,()]/g,"")}%`);
  if(stage) query=query.eq("stage",stage);
  if(category) query=query.ilike("project_type",`%${category.replace(/[%,()]/g,"")}%`);
  if(ownerId&&/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(ownerId.trim())) query=query.eq("owner_id",ownerId.trim());
  if(createdFrom) query=query.gte("created_at",new Date(`${createdFrom}T00:00:00.000Z`).toISOString());
  if(createdTo) query=query.lte("created_at",new Date(`${createdTo}T23:59:59.999Z`).toISOString());
  if(organization.trim()) {
    const {data:orgs}=await admin.from("organizations").select("id").ilike("name",`%${organization.replace(/[%,()]/g,"")}%`).limit(100);
    const orgIds=(orgs??[]).map((org)=>org.id);
    query=orgIds.length?query.in("organization_id",orgIds):query.eq("organization_id","00000000-0000-0000-0000-000000000000");
  }
  query=query.order(sort==="title"?"title":"updated_at",{ascending:sort==="title"}).range((pageNumber-1)*25,pageNumber*25-1);
  const [{data,error,count},{data:owners}] = await Promise.all([
    query,
    canManage?admin.from("profiles").select("id,full_name,contact_email").order("full_name").limit(250):Promise.resolve({data:[]}),
  ]);
  const projectIds=(data??[]).map((project)=>project.id);
  const {data:history}=projectIds.length?await admin.from("project_ownership_changes").select("id,project_id,previous_owner_id,new_owner_id,reason,created_at").in("project_id",projectIds).order("created_at",{ascending:false}):{data:[]};
  const ownerOptions=(owners??[]).map((owner)=>({id:owner.id,full_name:owner.full_name,contact_email:owner.contact_email}));
  const historyByProject=new Map<string,typeof history>();
  for(const change of history??[]) historyByProject.set(change.project_id,[...(historyByProject.get(change.project_id)??[]),change]);
  const totalPages=Math.max(1,Math.ceil((count??0)/25));

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="Project oversight" title="Platform projects" description="Search and filter projects, change status, transfer ownership and inspect the permanent ownership history." />
      <Card><CardContent className="p-4"><form action="/admin/projects" method="get" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="grid gap-1 text-xs">Title, city or country<input name="q" defaultValue={q} className="h-9 border border-input bg-background px-2 text-sm"/></label>
        <label className="grid gap-1 text-xs">Country<input name="country" defaultValue={country} className="h-9 border border-input bg-background px-2 text-sm"/></label>
        <label className="grid gap-1 text-xs">Project category / type<input name="category" defaultValue={category} className="h-9 border border-input bg-background px-2 text-sm"/></label>
        <label className="grid gap-1 text-xs">Organisation<input name="organization" defaultValue={organization} className="h-9 border border-input bg-background px-2 text-sm"/></label>
        <label className="grid gap-1 text-xs">Stage<select name="stage" defaultValue={stage} className="h-9 border border-input bg-background px-2 text-sm"><option value="">All</option>{["concept","feasibility","design","planning","tender","procurement","construction","commissioning","completed"].map((value)=><option key={value} value={value}>{value}</option>)}</select></label>
        <label className="grid gap-1 text-xs">Status<select name="status" defaultValue={status} className="h-9 border border-input bg-background px-2 text-sm"><option value="">All</option>{["draft","active","on_hold","completed","archived"].map((value)=><option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}</select></label>
        <label className="grid gap-1 text-xs">Owner user ID<input name="ownerId" defaultValue={ownerId} className="h-9 border border-input bg-background px-2 text-sm"/></label>
        <label className="grid gap-1 text-xs">Created from<input type="date" name="createdFrom" defaultValue={createdFrom} className="h-9 border border-input bg-background px-2 text-sm"/></label>
        <label className="grid gap-1 text-xs">Created to<input type="date" name="createdTo" defaultValue={createdTo} className="h-9 border border-input bg-background px-2 text-sm"/></label>
        <label className="grid gap-1 text-xs">Sort<select name="sort" defaultValue={sort} className="h-9 border border-input bg-background px-2 text-sm"><option value="recent">Recently updated</option><option value="title">Title A–Z</option></select></label>
        <div className="flex items-end gap-2"><button className="h-9 border border-border px-4 text-sm">Apply</button><Link href="/admin/projects" className="py-2 text-xs underline">Clear</Link></div>
      </form></CardContent></Card>
      <p className="text-sm text-muted-foreground">{count??0} project(s) · Page {pageNumber} of {totalPages}</p>
      {error?<p role="alert" className="text-sm text-destructive">{error.message}</p>:null}
      <div className="grid gap-3">
        {(data??[]).map((project)=>(
          <Card key={project.id}><CardContent className="grid gap-5 p-4 xl:grid-cols-[1fr_260px_280px]">
            <div className="min-w-0"><Link href={`/admin/projects/${project.id}`} className="font-medium underline decoration-transparent hover:decoration-current">{project.title}</Link><p className="text-xs text-muted-foreground">{[project.stage,project.city,project.country].filter(Boolean).join(" · ")}</p><p className="mt-1 break-all text-xs text-muted-foreground">Owner ID: {project.owner_id}</p><p className="mt-1 text-xs text-muted-foreground">Updated {new Date(project.updated_at).toLocaleDateString()}</p><span className="mt-2 inline-block text-xs capitalize text-muted-foreground">{project.status.replaceAll("_"," ")}</span>{(historyByProject.get(project.id)??[]).length?<details className="mt-3 text-xs"><summary className="cursor-pointer underline">Ownership history ({(historyByProject.get(project.id)??[]).length})</summary><div className="mt-2 space-y-2">{(historyByProject.get(project.id)??[]).map((change)=><p key={change.id} className="text-muted-foreground">{new Date(change.created_at).toLocaleDateString()} · {change.previous_owner_id} → {change.new_owner_id}<br/>{change.reason}</p>)}</div></details>:null}</div>
            {canManage?<ProjectStatusForm projectId={project.id} currentStatus={project.status}/>:null}
            {canManage?<ProjectTransferForm projectId={project.id} owners={ownerOptions} currentOwnerId={project.owner_id}/>:null}
          </CardContent></Card>
        ))}
        {!error&&(data??[]).length===0?<p className="text-sm text-muted-foreground">No projects match these filters.</p>:null}
      </div>
      <div className="flex justify-between"><Link href={pageNumber<=1?"#":`/admin/projects?q=${encodeURIComponent(q)}&status=${status}&country=${encodeURIComponent(country)}&stage=${encodeURIComponent(stage)}&category=${encodeURIComponent(category)}&organization=${encodeURIComponent(organization)}&ownerId=${encodeURIComponent(ownerId)}&createdFrom=${createdFrom}&createdTo=${createdTo}&sort=${sort}&page=${pageNumber-1}`} className={pageNumber<=1?"pointer-events-none text-xs text-muted-foreground":"text-xs underline"}>Previous</Link><Link href={pageNumber>=totalPages?"#":`/admin/projects?q=${encodeURIComponent(q)}&status=${status}&country=${encodeURIComponent(country)}&stage=${encodeURIComponent(stage)}&category=${encodeURIComponent(category)}&organization=${encodeURIComponent(organization)}&ownerId=${encodeURIComponent(ownerId)}&createdFrom=${createdFrom}&createdTo=${createdTo}&sort=${sort}&page=${pageNumber+1}`} className={pageNumber>=totalPages?"pointer-events-none text-xs text-muted-foreground":"text-xs underline"}>Next</Link></div>
    </div>
  );
}
