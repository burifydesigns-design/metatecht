import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOutAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { getPublicPlatformSettings } from "@/lib/admin/platform-settings";

const nav = [
  ["Dashboard", "/app"],
  ["Profile", "/app/profile"],
  ["Projects", "/app/projects"],
  ["Discover", "/app/discover"],
  ["Professionals", "/app/professionals"],
  ["Companies", "/app/companies"],
  ["Network", "/app/network"],
  ["Messages", "/app/messages"],
  ["Notifications", "/app/notifications"],
  ["Calendar", "/app/calendar"],
  ["Documents", "/app/documents"],
  ["Opportunities", "/app/opportunities"],
  ["Applications", "/app/applications"],
  ["Support", "/app/support"],
  ["Settings", "/app/settings"],
] as const;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: profile }, { data: canViewAdmin }, settings] = await Promise.all([
    supabase.from("profiles").select("full_name,onboarding_completed,account_type").eq("id", user.id).maybeSingle(),
    supabase.rpc("is_admin_user"),
    getPublicPlatformSettings(),
  ]);

  if (settings.maintenanceEnabled && !canViewAdmin) {
    return (
      <div className="grid min-h-screen place-items-center bg-muted/30 p-6">
        <div className="w-full max-w-lg space-y-4 border border-border bg-background p-8">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{settings.platformName}</p>
          <h1 className="font-serif text-3xl">Scheduled maintenance</h1>
          <p className="text-sm text-muted-foreground">The workspace is temporarily unavailable while platform maintenance is in progress. Your account data remains in place. Please try again later.</p>
          <form action={signOutAction}><Button type="submit" variant="outline">Sign out</Button></form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30 lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="border-b border-border bg-[#171717] text-[#f3efe8] lg:min-h-screen lg:border-r lg:border-b-0">
        <div className="px-6 py-6">
          <Link href="/app" className="font-serif text-3xl tracking-tight">{settings.platformName}</Link>
          <p className="mt-2 text-xs uppercase tracking-[0.2em] text-[#b8afa1]">Workspace</p>
        </div>
        <nav className="grid gap-1 px-3 pb-6">
          {canViewAdmin ? <Link href="/admin" className="px-3 py-2 text-sm font-medium text-[#f3efe8] hover:bg-white/5">Administration</Link> : null}
          {nav.map(([label, href]) => (
            <Link key={href} href={href} className="px-3 py-2 text-sm text-[#ddd6cb] hover:bg-white/5 hover:text-white">{label}</Link>
          ))}
        </nav>
        <div className="px-6 pb-6">
          <p className="mb-3 text-xs text-[#b8afa1]">{profile?.full_name || user.email}</p>
          <form action={signOutAction}><Button type="submit" variant="outline" size="sm" className="border-[#444] bg-transparent text-[#f3efe8] hover:bg-white/5">Sign out</Button></form>
        </div>
      </aside>
      <div>
        <header className="border-b border-border bg-background px-4 py-4 sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{settings.platformName} Workspace</p>
              <p className="text-sm text-muted-foreground">{profile?.account_type ? `Account: ${profile.account_type}` : "Complete onboarding to personalize your workspace."}</p>
            </div>
            {!profile?.onboarding_completed ? <Button asChild size="sm"><Link href="/app/onboarding">Complete onboarding</Link></Button> : null}
          </div>
        </header>
        <main className="p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
