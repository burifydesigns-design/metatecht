import { PageContainer, PageHero } from "@/components/shared/page";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/form-primitives";
import { Button } from "@/components/ui/button";

export default function ContactPage() {
  return (
    <>
      <PageHero eyebrow="Contact" title="Contact Metatecht." description="For partnerships, platform inquiries, or support, send a message. This form captures intent; production email delivery requires configured transactional email credentials." />
      <PageContainer className="py-12">
        <form className="max-w-2xl space-y-4 border border-border bg-card p-6">
          <Input name="name" placeholder="Full name" required />
          <Input name="email" type="email" placeholder="Email address" required />
          <Input name="subject" placeholder="Subject" required />
          <Textarea name="message" placeholder="Message" required />
          <Button type="submit">Send message</Button>
          <p className="text-xs text-muted-foreground">Email delivery is not configured in this environment. Configure a transactional provider before treating this as a live contact channel.</p>
        </form>
      </PageContainer>
    </>
  );
}
