import Link from "next/link";
import { PageContainer, SectionHeading, EmptyState } from "@/components/shared/page";
import { getPublicOpportunities } from "@/lib/data/public";
import { formatDate } from "@/lib/utils/format";

export default async function PublicOpportunitiesPage() {
  const { data: opps } = await getPublicOpportunities(24);
  return (
    <PageContainer className="py-16">
      <SectionHeading eyebrow="Opportunities" title="Published opportunities" description="Jobs, tenders, contracts, consultancy, and supplier opportunities across the built environment." />
      <div className="mt-8 grid gap-4">
        {(opps ?? []).map((o: any) => (
          <Link key={o.id} href={`/opportunities/${o.id}`} className="border border-border bg-card p-6 hover:bg-muted/20">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{o.type}</p>
                <h3 className="mt-2 font-serif text-2xl">{o.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{o.organizations?.name || "Independent posting"} · {[o.city, o.country].filter(Boolean).join(", ")}</p>
              </div>
              <p className="text-sm text-muted-foreground">Deadline: {formatDate(o.deadline)}</p>
            </div>
          </Link>
        ))}
        {!opps?.length ? <EmptyState title="No published opportunities" description="Published opportunities will appear here." /> : null}
      </div>
    </PageContainer>
  );
}
