import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminSupportPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requireAdminPermission("admin.support.read");
  const { status = "all", q = "" } = await searchParams;
  const admin = createAdminClient();
  let query = admin.from("support_tickets")
    .select("id,ticket_number,subject,category,priority,status,created_by,assigned_to,last_message_at,created_at")
    .order("updated_at", { ascending: false }).limit(100);
  if (status !== "all") query = query.eq("status", status);
  const safeQuery = q.replace(/[%,()]/g,"").trim();
  if (safeQuery) query = query.or(`subject.ilike.%${safeQuery}%,category.ilike.%${safeQuery}%`);
  const { data, error } = await query;

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="Business operations" title="Support and complaints" description="Manage user requests, assign agents, prioritise incidents and retain the complete response history." />
      <form action="/admin/support" method="get" className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search subject or category" className="h-10 min-w-0 flex-1 border border-input bg-background px-3 text-sm sm:max-w-sm" />
        <select name="status" defaultValue={status} className="h-10 border border-input bg-background px-3 text-sm">
          {["all","open","assigned","in_progress","waiting_for_user","escalated","resolved","closed"].map((value) => <option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}
        </select>
        <button className="h-10 border border-border px-4 text-sm" type="submit">Filter</button>
      </form>
      {error ? <p role="alert" className="text-sm text-destructive">{error.message}</p> : null}
      <div className="grid gap-3">
        {(data ?? []).map((ticket) => (
          <Link href={`/admin/support/${ticket.id}`} key={ticket.id}>
            <Card className="transition-colors hover:bg-muted/30"><CardContent className="grid gap-2 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
              <div><p className="font-medium">#{ticket.ticket_number} · {ticket.subject}</p><p className="text-xs text-muted-foreground">{ticket.category} · Requester {ticket.created_by}</p><p className="mt-1 text-xs text-muted-foreground">Last message {new Date(ticket.last_message_at).toLocaleString()}</p></div>
              <div className="flex flex-wrap gap-2 text-xs"><span className="border border-border px-2 py-1 capitalize">{ticket.status.replaceAll("_"," ")}</span><span className="border border-border px-2 py-1 capitalize">{ticket.priority}</span></div>
            </CardContent></Card>
          </Link>
        ))}
        {!error && (data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No support tickets match these filters.</p> : null}
      </div>
      <p className="text-xs text-muted-foreground">Showing at most 100 tickets. Use status and subject filters to narrow the queue.</p>
    </div>
  );
}
