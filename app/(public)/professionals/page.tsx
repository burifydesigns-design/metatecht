import { PageContainer, PageHero, EmptyState } from "@/components/shared/page";
import { getPublicProfessionals } from "@/lib/data/public";

type PublicProfessional = {
  id: string;
  full_name: string;
  professional_title?: string | null;
  discipline?: string | null;
  city?: string | null;
  country?: string | null;
  bio?: string | null;
};

export default async function PublicProfessionalsPage() {
  const { data: people } = await getPublicProfessionals(24);
  return (
    <>
      <PageHero eyebrow="Professionals" title="Professional directory" description="Discover architects, engineers, consultants, contractors, and built-environment specialists." />
      <PageContainer className="py-12">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(people ?? []).map((p: PublicProfessional) => (
            <div key={p.id} className="border border-border bg-card p-6">
              <p className="font-serif text-2xl">{p.full_name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{p.professional_title || p.discipline || "Built-environment professional"}</p>
              <p className="mt-3 text-sm text-muted-foreground">{[p.city, p.country].filter(Boolean).join(", ")}</p>
              <p className="mt-3 text-sm text-muted-foreground line-clamp-3">{p.bio || "No biography provided."}</p>
            </div>
          ))}
          {!people?.length ? <EmptyState title="No professionals yet" description="Professional profiles will appear here as users complete onboarding." /> : null}
        </div>
      </PageContainer>
    </>
  );
}
