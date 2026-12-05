import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { ArchiveAnnouncementForm, CreateAnnouncementForm, EditAnnouncementForm, PublishAnnouncementForm, ScheduleAnnouncementForm, UnscheduleAnnouncementForm } from "@/components/admin/announcement-forms";
import { requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export default async function AdminCommunicationsPage() {
  await requireAdminPermission("admin.communication.manage");
  const admin = createAdminClient();
  const supabase = await createClient();
  const { data, error } = await admin.from("platform_announcements")
    .select("id,title,body,status,audience,send_email,email_status,created_at,published_at,scheduled_at")
    .order("created_at", { ascending: false }).limit(100);
  const announcements = await Promise.all((data ?? []).map(async (item) => {
    const { data: recipientCount } = item.status === "draft"
      ? await supabase.rpc("preview_announcement_recipients", { announcement_id: item.id })
      : { data: null };
    const { count } = item.status === "published"
      ? await admin.from("platform_announcement_deliveries").select("id", { count: "exact", head: true }).eq("announcement_id", item.id).eq("channel", "in_app")
      : { count: null };
    return { ...item, previewCount: recipientCount ?? null, deliveredCount: count ?? null };
  }));

  return (
    <div className="space-y-8">
      <SectionHeading eyebrow="Communications centre" title="Platform announcements" description="Create targeted in-app announcements, preview recipient counts and explicitly confirm publication. Email delivery remains disabled until a provider is configured." />
      <Card><CardContent className="p-5"><h2 className="mb-4 font-serif text-2xl">Create announcement</h2><CreateAnnouncementForm /></CardContent></Card>
      <div className="space-y-3">
        <h2 className="font-serif text-2xl">Announcement history</h2>
        {error ? <p role="alert" className="text-sm text-destructive">{error.message}</p> : null}
        {announcements.map((item) => (
          <Card key={item.id}><CardContent className="grid gap-4 p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><h3 className="font-medium">{item.title}</h3><p className="mt-1 text-xs text-muted-foreground">{new Date(item.created_at).toLocaleString()}</p></div>
              <span className="border border-border px-2 py-1 text-xs capitalize">{item.status}</span>
            </div>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">{item.body}</p>
            <div className="text-xs text-muted-foreground">
              <p>Audience: {item.audience?.all ? "All active accounts" : [
                ...(item.audience?.countries ?? []),
                ...(item.audience?.account_types ?? []),
                ...(item.audience?.professional_categories ?? []),
              ].join(" · ") || "No audience filters"}</p>
              <p>Email: {item.send_email ? item.email_status : "Not requested (in-app only)"}</p>
              {item.status === "scheduled" ? <p>Earliest publish time {item.scheduled_at ? new Date(item.scheduled_at).toLocaleString() : "—"} · The daily scheduler publishes due announcements around 07:05 UTC</p> : null}
              {item.status === "published" ? <p>In-app deliveries: {(item.deliveredCount ?? 0).toLocaleString()} · Published {item.published_at ? new Date(item.published_at).toLocaleString() : "—"}</p> : null}
            </div>
            {item.status === "draft" ? (
              <div className="grid gap-4 border-t border-border pt-4">
                <div className="max-w-md">
                  <p className="mb-2 text-sm">Recipient preview: <strong>{item.previewCount === null ? "Unavailable" : item.previewCount.toLocaleString()}</strong> active account(s)</p>
                  {item.previewCount !== null ? <PublishAnnouncementForm announcementId={item.id} recipientCount={item.previewCount} /> : <p className="text-xs text-destructive">Could not calculate recipients. Check announcement audience filters.</p>}
                </div>
                <EditAnnouncementForm announcement={{id:item.id,title:item.title,body:item.body,audience:item.audience as Record<string,unknown>}} />
                <ScheduleAnnouncementForm announcementId={item.id}/>
              </div>
            ) : null}
            {item.status === "scheduled" ? <UnscheduleAnnouncementForm announcementId={item.id}/> : null}
            {item.status === "published" || item.status === "scheduled" ? <ArchiveAnnouncementForm announcementId={item.id}/> : null}
          </CardContent></Card>
        ))}
        {!error && announcements.length === 0 ? <p className="text-sm text-muted-foreground">No announcements have been created.</p> : null}
      </div>
    </div>
  );
}
