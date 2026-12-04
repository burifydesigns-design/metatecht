import Link from "next/link";
import { ArrowRight, Building2, Compass, FolderKanban, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageContainer, SectionHeading } from "@/components/shared/page";

const stats = [
  { label: "Disciplines", value: "12+" },
  { label: "Project stages", value: "9" },
  { label: "Collaboration tools", value: "Integrated" },
];

export default function HomePage() {
  return (
    <>
      <section className="border-b border-border bg-[linear-gradient(180deg,#f7f5f1_0%,#ece7df_100%)]">
        <PageContainer className="grid gap-12 py-20 lg:grid-cols-[1.1fr_.9fr] lg:py-28">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">International built-environment platform</p>
            <h1 className="mt-5 max-w-4xl font-serif text-5xl leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl">
              Where the built world connects, collaborates, and delivers.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-muted-foreground">
              Metatecht brings architects, engineers, contractors, developers, suppliers, and clients into one professional ecosystem for discovery, project delivery, and industry collaboration.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link href="/register">Create account <ArrowRight className="size-4" /></Link></Button>
              <Button asChild size="lg" variant="outline"><Link href="/explore">Explore platform</Link></Button>
            </div>
            <div className="mt-12 grid gap-6 sm:grid-cols-3">
              {stats.map((s) => (
                <div key={s.label} className="border-t border-border pt-4">
                  <p className="font-serif text-3xl">{s.value}</p>
                  <p className="text-sm text-muted-foreground">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-4">
            <div className="min-h-[280px] border border-border bg-[linear-gradient(135deg,#223d36_0%,#6b7a70_55%,#d8cdbd_100%)] p-8 text-[#f5f1ea]">
              <p className="text-xs uppercase tracking-[0.2em] text-[#ddd5c8]">Project workspace</p>
              <p className="mt-4 max-w-sm font-serif text-3xl leading-tight">Coordinate teams, documents, milestones, and models in one secure environment.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Card><CardContent className="p-6"><Compass className="size-5 text-primary" /><p className="mt-4 font-medium">Discover talent</p><p className="mt-2 text-sm text-muted-foreground">Find professionals and firms by discipline, location, and capability.</p></CardContent></Card>
              <Card><CardContent className="p-6"><FolderKanban className="size-5 text-primary" /><p className="mt-4 font-medium">Deliver projects</p><p className="mt-2 text-sm text-muted-foreground">Manage tasks, documents, milestones, and project teams with clear permissions.</p></CardContent></Card>
            </div>
          </div>
        </PageContainer>
      </section>

      <section>
        <PageContainer className="py-20">
          <SectionHeading eyebrow="Platform capabilities" title="Built for every participant in the built environment." description="Metatecht combines professional identity, project collaboration, discovery, and opportunities into a single operational platform." />
          <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[
              { icon: Users, title: "Professional network", text: "Profiles, connections, organizations, and credible industry presence." },
              { icon: FolderKanban, title: "Project workspaces", text: "Tasks, milestones, team roles, activity, and controlled visibility." },
              { icon: Building2, title: "Company discovery", text: "Find firms, suppliers, contractors, and consultancies across markets." },
              { icon: Compass, title: "Opportunities", text: "Publish and apply for jobs, tenders, contracts, and partnerships." },
            ].map((item) => (
              <Card key={item.title}><CardContent className="p-6"><item.icon className="size-5 text-primary" /><h3 className="mt-4 font-serif text-xl">{item.title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{item.text}</p></CardContent></Card>
            ))}
          </div>
        </PageContainer>
      </section>

      <section className="border-y border-border bg-muted/40">
        <PageContainer className="grid gap-10 py-20 lg:grid-cols-[.9fr_1.1fr]">
          <SectionHeading eyebrow="Built for delivery" title="A professional system, not a social feed." description="Every feature is designed around real project workflows: access control, document status, accountable tasks, and clear organization roles." />
          <div className="grid gap-4 sm:grid-cols-2">
            {["Role-based access", "Private project documents", "Audit-ready activity", "International-ready data model"].map((item) => (
              <div key={item} className="border border-border bg-background p-5 text-sm font-medium">{item}</div>
            ))}
          </div>
        </PageContainer>
      </section>

      <section>
        <PageContainer className="flex flex-col items-start justify-between gap-6 py-20 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">Get started</p>
            <h2 className="mt-3 font-serif text-4xl tracking-tight">Build your presence on Metatecht.</h2>
          </div>
          <Button asChild size="lg"><Link href="/register">Join Metatecht</Link></Button>
        </PageContainer>
      </section>
    </>
  );
}
