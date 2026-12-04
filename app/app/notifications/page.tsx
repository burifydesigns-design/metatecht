import { getUserTimezone } from "@/lib/data/preferences";
import { createClient } from "@/lib/supabase/server";
import { SectionHeading, EmptyState } from "@/components/shared/page";
import { formatDate } from "@/lib/utils/format";

export default async function NotificationsPage() {
  const timezone = await getUserTimezone();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: notifications } = await supabase.from("notifications").select("id,title,body,type,read_at,created_at").eq("user_id", user?.id ?? "").order("created_at",{ascending:false}).limit(100);
  return (
    <div>
      <SectionHeading eyebrow="Notifications" title="Notifications" description="Updates from projects, network, opportunities, and documents." />
      <div className="mt-8 space-y-3">
        {(notifications ?? []).map((n: any) => (
          <div key={n.id} className={`border border-border p-4 ${n.read_at ? "bg-card" : "bg-muted/30"}`}>
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{n.type}</p>
            <p className="mt-1 font-medium">{n.title}</p>
            {n.body ? <p className="text-sm text-muted-foreground">{n.body}</p> : null}
            <p className="mt-2 text-xs text-muted-foreground">{formatDate(n.created_at, timezone)}</p>
          </div>
        ))}
        {!notifications?.length ? <EmptyState title="No notifications" description="Notifications will appear as your network and projects become active." /> : null}
      </div>
    </div>
  );
}
