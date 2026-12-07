import Link from "next/link";
import { PageContainer, PageHero, EmptyState } from "@/components/shared/page";
import { getPublicProjects } from "@/lib/data/public";

type PublicProject = {
  id: string;
  stage?: string | null;
  project_type?: string | null;
  title: string;
  description?: string | null;
  city?: string | null;
  country?: string | null;
};

export default async function PublicProjectsPage() {
  const { data: projects } = await getPublicProjects(24);
  return (
    <>
      <PageHero eyebrow="Projects" title="Public project directory" description="Explore built-environment projects shared by the Metatecht community." />
      <PageContainer className="py-12">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(projects?.length ? projects : []).map((p: PublicProject) => (
          <Link key={p.id} href={`/projects/${p.id}`} className="border border-border bg-card p-6 hover:bg-muted/20">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{p.stage} · {p.project_type || "Project"}</p>
            <h3 className="mt-3 font-serif text-2xl">{p.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground line-clamp-3">{p.description || "No description provided."}</p>
            <p className="mt-4 text-xs text-muted-foreground">{[p.city, p.country].filter(Boolean).join(", ") || "Location not specified"}</p>
          </Link>
        ))}
        {!projects?.length ? <EmptyState title="No public projects yet" description="Public projects will appear here when organizations or professionals publish them." /> : null}
        </div>
      </PageContainer>
    </>
  );
}
