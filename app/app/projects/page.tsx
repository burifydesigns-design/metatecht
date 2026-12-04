import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading, EmptyState } from "@/components/shared/page";

export default async function ProjectsPage() {
  const supabase = await createClient();
  const { data: projects } = await supabase.from("projects").select("id,title,status,stage,visibility,city,country,updated_at").order("updated_at", { ascending: false }).limit(50);
  const list = projects ?? [];
  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <SectionHeading eyebrow="Projects" title="Project workspaces" description="Manage projects you own or collaborate on." />
        <Button asChild><Link href="/app/projects/new">New project</Link></Button>
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.length ? list.map((p: any) => (
          <Link key={p.id} href={`/app/projects/${p.id}`}>
            <Card className="h-full hover:bg-muted/20"><CardContent className="p-6">
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{p.stage} · {p.status}</p>
              <h3 className="mt-3 font-serif text-2xl">{p.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{[p.city, p.country].filter(Boolean).join(", ") || "Location not set"}</p>
              <p className="mt-4 text-xs text-muted-foreground">Visibility: {p.visibility}</p>
            </CardContent></Card>
          </Link>
        )) : <EmptyState title="No projects" description="Create your first project workspace." actionHref="/app/projects/new" actionLabel="Create project" />}
      </div>
    </div>
  );
}
