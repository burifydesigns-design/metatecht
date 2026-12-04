import { getUserTimezone } from "@/lib/data/preferences";
import { formatDateTime } from "@/lib/utils/format";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SectionHeading, EmptyState } from "@/components/shared/page";

export default async function MessagesPage() {
  const timezone = await getUserTimezone();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: parts } = await supabase.from("conversation_participants").select("conversation_id, conversations(id,last_message_at)").eq("user_id", user?.id ?? "");
  const convIds = (parts ?? []).map((p: any) => p.conversation_id);
  const { data: convs } = convIds.length ? await supabase.from("conversations").select("id,last_message_at,created_at").in("id", convIds).order("last_message_at", { ascending: false }) : { data: [] as any[] };
  return (
    <div>
      <SectionHeading eyebrow="Messaging" title="Messages" description="Direct conversations with collaborators and connections." />
      <div className="mt-8 space-y-3">
        {(convs ?? []).map((c: any) => (
          <Link key={c.id} href={`/app/messages/${c.id}`} className="block border border-border bg-card p-5 hover:bg-muted/20">
            <p className="font-medium">Conversation {c.id.slice(0, 8)}</p>
            <p className="text-sm text-muted-foreground">Last activity: {c.last_message_at ? formatDateTime(c.last_message_at, timezone) : formatDateTime(c.created_at, timezone)}</p>
          </Link>
        ))}
        {!convs?.length ? <EmptyState title="No conversations" description="Start a conversation from a professional profile or network connection." /> : null}
      </div>
    </div>
  );
}
