import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { ProjectStatusForm, ProjectTransferForm } from "@/components/admin/project-admin-controls";
import { requireAdminPermission, hasAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminProjectDetailPage({params}:{params:Promise<{id:string}>}) {
  await requireAdminPermission("admin.projects.read");
  const {id}=await params;
  const canManage=await hasAdminPermission("admin.projects.manage");
  const admin=createAdminClient();
  const [{data:project},{data:members},{data:milestones},{data:tasks},{data:documents},{data:activity},{data:reports},{data:ownership},{data:owners}] = await Promise.all([
    admin.from("projects").select("*,organization:organizations(id,name)").eq("id",id).maybeSingle(),
    admin.from("project_members").select("user_id,role,can_edit,can_manage_documents,can_manage_members,created_at,profile:profiles(id,full_name,contact_email,professional_title)").eq("project_id",id).order("created_at"),
    admin.from("project_milestones").select("id,title,description,due_date,status,sort_order").eq("project_id",id).order("sort_order"),
    admin.from("tasks").select("id,title,status,priority,assignee_id,due_date,milestone_id").eq("project_id",id).order("created_at",{ascending:false}).limit(100),
    admin.from("documents").select("id,title,category,status,current_version_id,created_by,created_at,versions:document_versions(id,version_number,file_path,file_name,file_size,content_type,uploaded_by,notes,created_at)").eq("project_id",id).order("created_at",{ascending:false}).limit(100),
    admin.from("activity_logs").select("id,actor_id,action,entity_type,entity_id,metadata,created_at").eq("project_id",id).order("created_at",{ascending:false}).limit(100),
    admin.from("reports").select("id,reporter_id,reason,details,status,created_at").in("entity_type",["project","projects"]).eq("entity_id",id).order("created_at",{ascending:false}).limit(50),
    admin.from("project_ownership_changes").select("id,previous_owner_id,new_owner_id,actor_id,reason,created_at").eq("project_id",id).order("created_at",{ascending:false}).limit(50),
    canManage?admin.from("profiles").select("id,full_name,contact_email").order("full_name").limit(250):Promise.resolve({data:[]}),
  ]);
  if(!project) notFound();
  const [ownerResult,organizationResult]=await Promise.all([
    admin.from("profiles").select("id,full_name,contact_email").eq("id",project.owner_id).maybeSingle(),
    project.organization_id?admin.from("organizations").select("id,name").eq("id",project.organization_id).maybeSingle():Promise.resolve({data:null}),
  ]);
  const documentRecords=await Promise.all((documents??[]).map(async(document)=>{
    const versions=(document.versions??[]) as {id:string;version_number:number;file_path:string;file_name:string;file_size:number;content_type:string|null;uploaded_by:string;notes:string|null;created_at:string}[];
    const current=versions.find((version)=>version.id===document.current_version_id)??versions.sort((a,b)=>b.version_number-a.version_number)[0];
    const signed=current?await admin.storage.from("project-documents").createSignedUrl(current.file_path,60):{data:null};
    return {document,current,url:signed.data?.signedUrl??null};
  }));
  const ownerOptions=(owners??[]).map((person)=>({id:person.id,full_name:person.full_name,contact_email:person.contact_email}));
  const organization=organizationResult.data as {id:string;name:string}|null;
  const owner=ownerResult.data;

  return (
    <div className="space-y-6">
      <Link href="/admin/projects" className="text-sm underline">Back to projects</Link>
      <SectionHeading eyebrow="Project oversight" title={project.title} description={[project.project_type,project.city,project.country].filter(Boolean).join(" · ")||"Project detail and oversight record"}/>
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Project information</h2>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                ["Project ID",project.id],["Slug",project.slug],["Owner",owner?.full_name||owner?.contact_email||project.owner_id],
                ["Organisation",organization?.name||"Independent project"],["Project type",project.project_type],["Location",project.location],
                ["Country",project.country],["City",project.city],["Client",project.client_name],["Developer",project.developer_name],
                ["Budget",project.budget_amount?`${project.budget_currency||"USD"} ${Number(project.budget_amount).toLocaleString()}`:"Not supplied"],
                ["Start date",project.start_date],["Target completion",project.target_completion_date],["Stage",project.stage],
                ["Status",project.status],["Visibility",project.visibility],["Created",new Date(project.created_at).toLocaleString()],
                ["Last updated",new Date(project.updated_at).toLocaleString()],
              ].map(([label,value])=><div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-all text-sm">{value||"Not supplied"}</dd></div>)}
            </dl>
            {project.description?<div className="mt-4 border-t border-border pt-4"><p className="text-xs text-muted-foreground">Description</p><p className="mt-1 whitespace-pre-wrap text-sm">{project.description}</p></div>:null}
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Participants</h2>
            <div className="mt-3 divide-y divide-border">
              {(members??[]).map((member)=>{
                const profile=member.profile as unknown as {id:string;full_name:string|null;contact_email:string|null;professional_title:string|null}|null;
                return <div key={member.user_id} className="flex flex-wrap justify-between gap-3 py-3"><div><p className="text-sm font-medium">{profile?.full_name||profile?.contact_email||member.user_id}</p><p className="text-xs text-muted-foreground">{profile?.professional_title||member.role} · {member.role}</p><Link href={`/admin/users/${member.user_id}`} className="text-xs underline">View account</Link></div><p className="text-xs text-muted-foreground">Edit: {member.can_edit?"Yes":"No"} · Documents: {member.can_manage_documents?"Yes":"No"} · Members: {member.can_manage_members?"Yes":"No"}</p></div>;
              })}
              {(members??[]).length===0?<p className="py-3 text-sm text-muted-foreground">No additional participants recorded.</p>:null}
            </div>
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Milestones</h2>
            <div className="mt-3 divide-y divide-border">
              {(milestones??[]).map((milestone)=><div key={milestone.id} className="py-3"><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-medium">{milestone.title}</p><span className="text-xs capitalize text-muted-foreground">{milestone.status}</span></div><p className="mt-1 text-xs text-muted-foreground">{milestone.due_date||"No due date"}{milestone.description?` · ${milestone.description}`:""}</p></div>)}
              {(milestones??[]).length===0?<p className="py-3 text-sm text-muted-foreground">No milestones recorded.</p>:null}
            </div>
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Tasks</h2>
            <div className="mt-3 divide-y divide-border">
              {(tasks??[]).map((task)=><div key={task.id} className="flex flex-wrap justify-between gap-2 py-3"><div><p className="text-sm font-medium">{task.title}</p><p className="text-xs text-muted-foreground">Assignee: {task.assignee_id||"Unassigned"} · Due {task.due_date||"not set"}</p></div><span className="text-xs capitalize text-muted-foreground">{task.priority} · {task.status}</span></div>)}
              {(tasks??[]).length===0?<p className="py-3 text-sm text-muted-foreground">No tasks recorded.</p>:null}
            </div>
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Documents</h2>
            <div className="mt-3 divide-y divide-border">
              {documentRecords.map(({document,current,url})=><div key={document.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-medium">{document.title}</p><p className="text-xs text-muted-foreground">{document.category||"Uncategorised"} · {document.status} · {current?.file_name||"No file version"}</p><p className="text-xs text-muted-foreground">Uploaded {new Date(document.created_at).toLocaleDateString()}</p></div>{url?<a href={url} target="_blank" rel="noreferrer" className="text-xs underline">Open private file</a>:<span className="text-xs text-destructive">No accessible version</span>}</div>)}
              {documentRecords.length===0?<p className="py-3 text-sm text-muted-foreground">No documents attached to this project.</p>:null}
            </div>
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Reported issues</h2>
            <div className="mt-3 divide-y divide-border">
              {(reports??[]).map((report)=><div key={report.id} className="py-3"><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-medium">{report.reason}</p><span className="text-xs capitalize text-muted-foreground">{report.status}</span></div><p className="mt-1 text-xs text-muted-foreground">{report.details||"No additional details"} · {new Date(report.created_at).toLocaleDateString()}</p><Link href="/admin/moderation" className="mt-1 inline-block text-xs underline">Open moderation queue</Link></div>)}
              {(reports??[]).length===0?<p className="py-3 text-sm text-muted-foreground">No reports recorded for this project.</p>:null}
            </div>
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Activity history</h2>
            <div className="mt-3 divide-y divide-border">
              {(activity??[]).map((entry)=><div key={entry.id} className="py-3"><p className="text-sm font-medium">{entry.action}</p><p className="text-xs text-muted-foreground">{entry.entity_type} · Actor {entry.actor_id||"unknown"} · {new Date(entry.created_at).toLocaleString()}</p>{Object.keys(entry.metadata??{}).length?<pre className="mt-1 overflow-x-auto text-xs text-muted-foreground">{JSON.stringify(entry.metadata,null,2)}</pre>:null}</div>)}
              {(activity??[]).length===0?<p className="py-3 text-sm text-muted-foreground">No activity events recorded.</p>:null}
            </div>
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Ownership history</h2>
            <div className="mt-3 divide-y divide-border">
              {(ownership??[]).map((change)=><div key={change.id} className="py-3"><p className="text-xs text-muted-foreground">{new Date(change.created_at).toLocaleString()} · Actor {change.actor_id||"unknown"}</p><p className="mt-1 break-all text-xs">Previous: {change.previous_owner_id}</p><p className="break-all text-xs">New: {change.new_owner_id}</p><p className="mt-1 text-sm text-muted-foreground">{change.reason}</p></div>)}
              {(ownership??[]).length===0?<p className="py-3 text-sm text-muted-foreground">No ownership transfers recorded.</p>:null}
            </div>
          </CardContent></Card>
        </div>

        <div className="space-y-4">
          {canManage?<Card><CardContent className="p-5"><h2 className="font-serif text-2xl">Project controls</h2><div className="mt-4"><ProjectStatusForm projectId={project.id} currentStatus={project.status}/></div><div className="mt-5 border-t border-border pt-4"><ProjectTransferForm projectId={project.id} owners={ownerOptions} currentOwnerId={project.owner_id}/></div></CardContent></Card>:null}
        </div>
      </div>
    </div>
  );
}
