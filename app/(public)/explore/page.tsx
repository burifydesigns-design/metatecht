import { PageContainer, SectionHeading, EmptyState } from "@/components/shared/page";
export default function Page() {
  return <PageContainer className="py-16"><SectionHeading eyebrow="Directory" title="Explore" description="Search across public projects, professionals, companies, and opportunities." /><div className="mt-8"><EmptyState title="No public records yet" description="Public records will appear here once users and organizations publish them." /></div></PageContainer>;
}
