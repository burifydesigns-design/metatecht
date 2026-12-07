import { PageContainer, PageHero } from "@/components/shared/page";

export default function PrivacyPage() {
  return (
    <>
      <PageHero eyebrow="Legal" title="Privacy Policy" description="This policy describes how Metatecht handles account, profile, project, and usage data in this platform implementation." />
      <PageContainer className="py-12">
        <div className="prose prose-neutral max-w-3xl space-y-6 text-sm leading-7 text-muted-foreground">
          <p>Metatecht stores account and profile information required to operate the platform, including authentication identifiers, profile details, organization memberships, project collaboration data, messages, and uploaded files. Access to private project data is restricted by role-based permissions and row-level security policies.</p>
          <p>Uploaded documents and models may contain sensitive project information. Private files are stored in restricted buckets and served through authorized access controls. Users should only upload data they have rights to share.</p>
          <p>Production deployments should configure data retention, backup, incident response, and regional compliance processes appropriate to the operating jurisdictions.</p>
        </div>
      </PageContainer>
    </>
  );
}
