import { PageContainer, SectionHeading } from "@/components/shared/page";

const resources = [
  { title: "Platform Guide", description: "How to create profiles, organizations, projects, and opportunities." },
  { title: "Security & Permissions", description: "How role-based access, invitations, and private documents are handled." },
  { title: "3D Workspace", description: "Supported model formats, viewer controls, and BIM roadmap." },
  { title: "Deployment", description: "Environment setup, Supabase migrations, storage, and Vercel deployment." },
];

export default function ResourcesPage() {
  return (
    <PageContainer className="py-16">
      <SectionHeading eyebrow="Resources" title="Guides and platform resources." description="Reference material for using and deploying Metatecht." />
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        {resources.map((r) => (
          <div key={r.title} className="border border-border bg-card p-6">
            <h3 className="font-serif text-2xl">{r.title}</h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{r.description}</p>
          </div>
        ))}
      </div>
    </PageContainer>
  );
}
