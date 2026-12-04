import { PageContainer, SectionHeading } from "@/components/shared/page";
import { RegisterForm } from "@/components/auth/register-form";

export default function RegisterPage() {
  return (
    <PageContainer className="py-16">
      <div className="mx-auto max-w-lg">
        <SectionHeading eyebrow="Account" title="Create your Metatecht account." description="Join the international built-environment ecosystem as a professional, organization, supplier, contractor, or client." />
        <div className="mt-8"><RegisterForm /></div>
      </div>
    </PageContainer>
  );
}
