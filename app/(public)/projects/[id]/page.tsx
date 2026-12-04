import { notFound } from "next/navigation";
import { PageContainer } from "@/components/shared/page";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/form-primitives";

export default async function PublicProjectDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: project } = await supabase.from("projects").select("*").eq("id", id).eq("visibility","public").maybeSingle();
  if (!project) notFound();
  return (
    <PageContainer className="py-16">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{project.stage} · {project.status}</p>
      <h1 className="mt-3 font-serif text-5xl">{project.title}</h1>
      <div className="mt-4 flex gap-2"><Badge>{project.project_type || "Project"}</Badge><Badge>{[project.city, project.country].filter(Boolean).join(", ") || "International"}</Badge></div>
      <p className="mt-8 max-w-3xl text-base leading-7 text-muted-foreground">{project.description || "No description provided."}</p>
    </PageContainer>
  );
}
