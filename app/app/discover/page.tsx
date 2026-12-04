import { SectionHeading, EmptyState } from "@/components/shared/page";
export default function Page() {
  return <div><SectionHeading eyebrow="Workspace" title="Discover" description="Search across projects, professionals, companies, and opportunities." /><div className="mt-8"><EmptyState title="Discover module" description="This workspace section is connected to the platform architecture and will display live data as records are created." /></div></div>;
}
