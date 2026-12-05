import { SectionHeading } from "@/components/shared/page";
import { TimezoneSettings } from "@/components/settings/timezone-settings";
import { getPublicPlatformSettings } from "@/lib/admin/platform-settings";
import { createClient } from "@/lib/supabase/server";

type Props = {
  searchParams: Promise<{ saved?: string; error?: string }>;
};

export default async function SettingsPage({ searchParams }: Props) {
  const [supabase, platformSettings] = await Promise.all([
    createClient(),
    getPublicPlatformSettings(),
  ]);
  const [{ data: { user } }, params] = await Promise.all([
    supabase.auth.getUser(),
    searchParams,
  ]);
  const { data: profile } = user
    ? await supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle()
    : { data: null };

  return (
    <div>
      <SectionHeading
        eyebrow="Settings"
        title="Account settings"
        description="Manage your account preferences, time zone and security. Password reset and email verification are handled through Supabase Auth."
      />
      <section className="mt-8 max-w-2xl border border-border bg-card p-6">
        <h2 className="text-lg font-medium">Regional preferences</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Choose the time zone used for your personal workspace. Project and organization time zones can be configured separately in their respective settings.
        </p>
        {params.saved === "timezone" ? (
          <p role="status" className="mt-4 text-sm text-green-700">Your time zone preference has been saved.</p>
        ) : null}
        {params.error === "invalid-timezone" ? (
          <p role="alert" className="mt-4 text-sm text-destructive">Choose a valid IANA time zone from the suggestions.</p>
        ) : null}
        {params.error === "timezone-save-failed" ? (
          <p role="alert" className="mt-4 text-sm text-destructive">We could not save your preference. Please try again.</p>
        ) : null}
        <TimezoneSettings initialTimezone={profile?.timezone ?? platformSettings.defaultTimezone} />
      </section>
      <div className="mt-8 space-y-2 border border-border bg-card p-6 text-sm text-muted-foreground">
        <p>Authentication: Supabase Auth (email/password). Configure Google OAuth in Supabase dashboard to enable social sign-in.</p>
        <p>Notification preferences and privacy controls can be extended in this settings workspace.</p>
      </div>
    </div>
  );
}
