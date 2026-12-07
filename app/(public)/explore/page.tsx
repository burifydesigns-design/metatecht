import { PageContainer, PageHero, EmptyState } from "@/components/shared/page";

export default function Page() {
  return (
    <>
      <PageHero eyebrow="Directory" title="Explore" description="Search across public projects, professionals, companies, and opportunities." />
      <PageContainer className="py-12">
        <EmptyState title="No public records yet" description="Public records will appear here once users and organizations publish them." />
      </PageContainer>
    </>
  );
}
