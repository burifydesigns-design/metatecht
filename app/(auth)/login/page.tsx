import { PageContainer, SectionHeading } from "@/components/shared/page";
import { LoginForm } from "@/components/auth/login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <PageContainer className="py-16">
      <div className="mx-auto max-w-lg">
        <SectionHeading eyebrow="Account" title="Sign in to Metatecht." description="Access your projects, network, messages, and organization workspaces." />
        <div className="mt-8"><LoginForm next={next} /></div>
      </div>
    </PageContainer>
  );
}
