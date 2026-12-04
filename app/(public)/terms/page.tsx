import { PageContainer, SectionHeading } from "@/components/shared/page";

export default function TermsPage() {
  return (
    <PageContainer className="py-16">
      <SectionHeading eyebrow="Legal" title="Terms of Service" description="These terms govern use of the Metatecht platform." />
      <div className="mt-10 max-w-3xl space-y-6 text-sm leading-7 text-muted-foreground">
        <p>Users are responsible for the accuracy of information they publish and for maintaining the confidentiality of their credentials. Organization owners and administrators are responsible for managing member access appropriately.</p>
        <p>Users must not upload unlawful, infringing, or malicious content. Metatecht may suspend accounts, organizations, or content that violate platform policies or applicable law.</p>
        <p>Project, document, and opportunity workflows are collaboration tools and do not replace professional, legal, contractual, or regulatory obligations.</p>
      </div>
    </PageContainer>
  );
}
