import { getUserTimezone } from "@/lib/data/preferences";
import { formatDateTime } from "@/lib/utils/format";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading, EmptyState } from "@/components/shared/page";
import Link from "next/link";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const userId = user?.id;
  const timezone = await getUserTimezone();
  const [projects, tasks, notifications, opportunities] = await Promise.all([
    userId ? supabase.from("projects").select("id,title,status,stage,updated_at").or(`owner_id.eq.${userId}`).order("updated_at", { ascending: false }).limit(5) : Promise.resolve({ data: [] }),
    userId ? supabase.from("tasks").select("id,title,status,due_date,project_id").eq("assignee_id", userId).order("due_date", { ascending: true }).limit(5) : Promise.resolve({ data: [] }),
    userId ? supabase.from("notifications").select("id,title,created_at,read_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(5) : Promise.resolve({ data: [] }),
    supabase.from("opportunities").select("id,title,type,status").eq("status", "published").order("created_at", { ascending: false }).limit(5),
  ]);

  const cards = [
    { label: "Active projects", value: (projects.data ?? []).filter((p: any) => p.status === "active" || p.status === "draft").length },
    { label: "Assigned tasks", value: (tasks.data ?? []).length },
    { label: "Unread notifications", value: (notifications.data ?? []).filter((n: any) => !n.read_at).length },
    { label: "Open opportunities", value: (opportunities.data ?? []).length },
  ];

  return (
    <div className="space-y-8">
      <SectionHeading eyebrow="Dashboard" title="Workspace overview" description="Real data from your Metatecht workspace." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label}><CardContent className="p-6"><p className="text-sm text-muted-foreground">{c.label}</p><p className="mt-2 font-serif text-4xl">{c.value}</p></CardContent></Card>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card><CardContent className="p-6">
          <div className="flex items-center justify-between"><h3 className="font-serif text-2xl">Recent projects</h3><Link href="/app/projects" className="text-sm underline">View all</Link></div>
          <div className="mt-4 space-y-3">
            {(projects.data ?? []).length ? (projects.data ?? []).map((p: any) => (
              <Link key={p.id} href={`/app/projects/${p.id}`} className="block border border-border p-3 hover:bg-muted/40">
                <p className="font-medium">{p.title}</p><p className="text-xs text-muted-foreground">{p.stage} | {p.status}</p>
              </Link>
            )) : <EmptyState title="No projects yet" description="Create a project to start managing work." actionHref="/app/projects/new" actionLabel="New project" />}
          </div>
        </CardContent></Card>
        <Card><CardContent className="p-6">
          <div className="flex items-center justify-between"><h3 className="font-serif text-2xl">Notifications</h3><Link href="/app/notifications" className="text-sm underline">View all</Link></div>
          <div className="mt-4 space-y-3">
            {(notifications.data ?? []).length ? (notifications.data ?? []).map((n: any) => (
              <div key={n.id} className="border border-border p-3"><p className="font-medium">{n.title}</p><p className="text-xs text-muted-foreground">{formatDateTime(n.created_at, timezone)}</p></div>
            )) : <p className="text-sm text-muted-foreground">No notifications yet.</p>}
          </div>
        </CardContent></Card>
      </div>
    </div>
  );
}
