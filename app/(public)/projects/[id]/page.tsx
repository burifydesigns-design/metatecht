import { notFound } from "next/navigation";
import { PageContainer, PageHero } from "@/components/shared/page";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/form-primitives";

export default async function PublicProjectDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: project } = await supabase.from("projects").select("*").eq("id", id).eq("visibility","public").maybeSingle();
  if (!project) notFound();
  return (
    <>
      <PageHero eyebrow={project.stage + " · " + project.status} title={project.title} description={project.description || "No description provided."} />
      <PageContainer className="py-12">
      <div className="flex gap-2"><Badge>{project.project_type || "Project"}</Badge><Badge>{[project.city, project.country].filter(Boolean).join(", ") || "International"}</Badge></div>
      </PageContainer>
    </>
  );
}
