import { PageContainer, PageHero, EmptyState } from "@/components/shared/page";
import { getPublicOrganizations } from "@/lib/data/public";

type PublicOrganization = {
  id: string;
  name: string;
  category?: string | null;
  city?: string | null;
  country?: string | null;
  description?: string | null;
};

export default async function PublicCompaniesPage() {
  const { data: orgs } = await getPublicOrganizations(24);
  return (
    <>
      <PageHero eyebrow="Companies" title="Company directory" description="Find architecture firms, engineering consultancies, contractors, developers, and suppliers." />
      <PageContainer className="py-12">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(orgs ?? []).map((o: PublicOrganization) => (
            <div key={o.id} className="border border-border bg-card p-6">
              <p className="font-serif text-2xl">{o.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{o.category || "Organization"}</p>
              <p className="mt-3 text-sm text-muted-foreground">{[o.city, o.country].filter(Boolean).join(", ")}</p>
              <p className="mt-3 text-sm text-muted-foreground line-clamp-3">{o.description || "No description provided."}</p>
            </div>
          ))}
          {!orgs?.length ? <EmptyState title="No companies yet" description="Organization profiles will appear here once created." /> : null}
        </div>
      </PageContainer>
    </>
  );
}
