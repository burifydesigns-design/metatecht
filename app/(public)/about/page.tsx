import { PageContainer, PageHero } from "@/components/shared/page";

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About"
        title="A professional ecosystem for the built environment."
        description="Metatecht connects the disciplines, organizations, and workflows that shape cities and infrastructure. The platform is designed for credible collaboration across architecture, engineering, construction, development, and supply."
      />
      <PageContainer className="py-12">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            ["Mission", "Make built-environment collaboration more connected, transparent, and efficient."],
            ["Vision", "Become an international operating ecosystem for project delivery and professional discovery."],
            ["Principles", "Professional credibility, secure collaboration, practical workflows, and long-term scalability."],
          ].map(([title, text]) => (
            <div key={title} className="border border-border bg-card p-6">
              <h3 className="font-serif text-2xl">{title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </PageContainer>
    </>
  );
}
