import { SectionHeading } from "@/components/shared/page";

export default function SettingsPage() {
  return (
    <div>
      <SectionHeading eyebrow="Settings" title="Account settings" description="Manage account preferences and security. Password reset and email verification are handled through Supabase Auth." />
      <div className="mt-8 space-y-2 border border-border bg-card p-6 text-sm text-muted-foreground">
        <p>Authentication: Supabase Auth (email/password). Configure Google OAuth in Supabase dashboard to enable social sign-in.</p>
        <p>Notification preferences and privacy controls can be extended in this settings workspace.</p>
      </div>
    </div>
  );
}
