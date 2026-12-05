import { PageContainer, SectionHeading } from "@/components/shared/page";
import { RegisterForm } from "@/components/auth/register-form";
import Link from "next/link";
import { getPublicPlatformSettings } from "@/lib/admin/platform-settings";

export default async function RegisterPage() {
  const settings = await getPublicPlatformSettings();
  return (
    <PageContainer className="py-16">
      <div className="mx-auto max-w-lg">
        {settings.registrationEnabled ? (
          <>
            <SectionHeading eyebrow="Account" title={`Create your ${settings.platformName} account.`} description="Join the international built-environment ecosystem as a professional, organization, supplier, contractor, or client." />
            <div className="mt-8"><RegisterForm /></div>
          </>
        ) : (
          <div className="space-y-4">
            <SectionHeading eyebrow="Registration paused" title="New registrations are temporarily closed." description="Existing account holders can still sign in. Please check back later for registration availability." />
            <Link href="/login" className="inline-flex h-10 items-center border border-border px-4 text-sm">Go to sign in</Link>
          </div>
        )}
      </div>
    </PageContainer>
  );
}
