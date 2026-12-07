import { createClient } from "@/lib/supabase/server";
import { SectionHeading, EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { respondConnectionAction } from "@/lib/actions/network";

export default async function NetworkPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const uid = user?.id ?? "";
  const { data: connections } = await supabase.from("connections").select("id,status,requester_id,addressee_id,created_at,requester:profiles!connections_requester_id_fkey(full_name),addressee:profiles!connections_addressee_id_fkey(full_name)").or(`requester_id.eq.${uid},addressee_id.eq.${uid}`).order("created_at",{ascending:false}).limit(100);
  return (
    <div>
      <SectionHeading eyebrow="Network" title="Connections" description="Manage connection requests and professional relationships." />
      <div className="mt-8 space-y-3">
        {(connections ?? []).map((c) => {
          const incoming = c.addressee_id === uid && c.status === "pending";
          const other = c.requester_id === uid ? c.addressee?.[0]?.full_name : c.requester?.[0]?.full_name;
          return (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 border border-border bg-card p-4">
              <div><p className="font-medium">{other || "User"}</p><p className="text-sm text-muted-foreground">{c.status}{incoming ? " · incoming request" : ""}</p></div>
              {incoming ? (
                <div className="flex gap-2">
                  <form action={async () => { "use server"; await respondConnectionAction(c.id, "accepted"); }}><Button size="sm" type="submit">Accept</Button></form>
                  <form action={async () => { "use server"; await respondConnectionAction(c.id, "declined"); }}><Button size="sm" variant="outline" type="submit">Decline</Button></form>
                </div>
              ) : null}
            </div>
          );
        })}
        {!connections?.length ? <EmptyState title="No connections" description="Connect with professionals from the directory to build your network." /> : null}
      </div>
    </div>
  );
}
