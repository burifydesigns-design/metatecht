import { PageContainer, PageHero } from "@/components/shared/page";

const tiers = [
  { name: "Starter", price: "Free", desc: "For professionals establishing a presence.", items: ["Profile and portfolio", "Project discovery", "Opportunity browsing", "Connections"] },
  { name: "Team", price: "Custom", desc: "For organizations managing projects and teams.", items: ["Organization workspace", "Project collaboration", "Document workflows", "Team invitations"] },
  { name: "Enterprise", price: "Custom", desc: "For large delivery programs and governance needs.", items: ["Advanced administration", "Security controls", "Integration roadmap", "Dedicated support"] },
];

export default function PricingPage() {
  return (
    <>
      <PageHero eyebrow="Pricing" title="Plans for individuals and organizations." description="Pricing is structured for adoption from individual professionals to enterprise delivery teams. Commercial billing integration is not configured in this build." />
      <PageContainer className="py-12">
        <div className="grid gap-4 md:grid-cols-3">
          {tiers.map((t) => (
            <div key={t.name} className="border border-border bg-card p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">{t.name}</p>
              <p className="mt-3 font-serif text-4xl">{t.price}</p>
              <p className="mt-3 text-sm text-muted-foreground">{t.desc}</p>
              <ul className="mt-6 space-y-2 text-sm">
                {t.items.map((i) => <li key={i} className="border-t border-border pt-2">{i}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </PageContainer>
    </>
  );
}
