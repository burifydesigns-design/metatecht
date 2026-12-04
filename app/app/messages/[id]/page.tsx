import { getUserTimezone } from "@/lib/data/preferences";
import { formatDateTime } from "@/lib/utils/format";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SectionHeading } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form-primitives";
import { sendMessageAction } from "@/lib/actions/messages";

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const timezone = await getUserTimezone();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: membership } = await supabase.from("conversation_participants").select("conversation_id").eq("conversation_id", id).eq("user_id", user?.id ?? "").maybeSingle();
  if (!membership) notFound();
  const { data: messages } = await supabase.from("messages").select("id,body,sender_id,created_at,profiles(full_name)").eq("conversation_id", id).order("created_at", { ascending: true }).limit(200);
  async function send(formData: FormData) { "use server"; await sendMessageAction(id, formData); }
  return (
    <div>
      <SectionHeading eyebrow="Messaging" title="Conversation" description="Direct messages are visible only to conversation participants." />
      <div className="mt-8 space-y-3 border border-border bg-card p-4">
        {(messages ?? []).map((m: any) => (
          <div key={m.id} className={`max-w-2xl border p-3 text-sm ${m.sender_id === user?.id ? "ml-auto bg-muted/40" : "bg-background"}`}>
            <p className="text-xs text-muted-foreground">{m.profiles?.full_name || m.sender_id.slice(0,8)} · {formatDateTime(m.created_at, timezone)}</p>
            <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
          </div>
        ))}
        {!messages?.length ? <p className="text-sm text-muted-foreground">No messages yet.</p> : null}
      </div>
      <form action={send} className="mt-4 space-y-3">
        <Textarea name="body" placeholder="Write a message" required />
        <Button type="submit">Send</Button>
      </form>
    </div>
  );
}
