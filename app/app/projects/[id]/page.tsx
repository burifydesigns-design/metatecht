import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SectionHeading } from "@/components/shared/page";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/form-primitives";

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: project } = await supabase.from("projects").select("*").eq("id", id).maybeSingle();
  if (!project) notFound();
  const [{ data: tasks }, { data: members }, { data: documents }] = await Promise.all([
    supabase.from("tasks").select("id,status").eq("project_id", id),
    supabase.from("project_members").select("user_id,role").eq("project_id", id),
    supabase.from("documents").select("id").eq("project_id", id),
  ]);
  const tabs = ["Overview","Team","Tasks","Documents","Timeline","Activity","Models","Settings"];
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{project.stage} · {project.status}</p>
        <h1 className="mt-2 font-serif text-4xl">{project.title}</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">{project.description || "No description provided."}</p>
        <div className="mt-3 flex gap-2"><Badge>{project.visibility}</Badge>{project.project_type ? <Badge>{project.project_type}</Badge> : null}</div>
      </div>
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {tabs.map((t) => <Link key={t} href={`/app/projects/${id}?tab=${t.toLowerCase()}`} className="border border-border px-3 py-1.5 text-sm hover:bg-muted">{t}</Link>)}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="p-5"><p className="text-sm text-muted-foreground">Members</p><p className="font-serif text-3xl">{members?.length ?? 0}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-sm text-muted-foreground">Tasks</p><p className="font-serif text-3xl">{tasks?.length ?? 0}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-sm text-muted-foreground">Documents</p><p className="font-serif text-3xl">{documents?.length ?? 0}</p></CardContent></Card>
      </div>
      <Card><CardContent className="p-6 space-y-2 text-sm">
        <p><span className="text-muted-foreground">Location:</span> {[project.city, project.country, project.location].filter(Boolean).join(", ") || "—"}</p>
        <p><span className="text-muted-foreground">Client:</span> {project.client_name || "—"}</p>
        <p><span className="text-muted-foreground">Developer:</span> {project.developer_name || "—"}</p>
        <p><span className="text-muted-foreground">Currency:</span> {project.budget_currency || "USD"}</p>
      </CardContent></Card>
    </div>
  );
}
