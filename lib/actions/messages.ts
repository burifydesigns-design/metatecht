"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function sendMessageAction(conversationId: string, formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };
  const body = String(formData.get("body") || "").trim();
  if (!body) return { error: "Message required" };
  const { error } = await supabase.from("messages").insert({ conversation_id: conversationId, sender_id: user.id, body });
  if (error) return { error: error.message };
  await supabase.from("conversations").update({ last_message_at: new Date().toISOString() }).eq("id", conversationId);
  revalidatePath(`/app/messages/${conversationId}`);
  revalidatePath("/app/messages");
  return { success: "Sent" };
}

export async function startConversationAction(otherUserId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };
  const { data: mine } = await supabase.from("conversation_participants").select("conversation_id").eq("user_id", user.id);
  const { data: theirs } = await supabase.from("conversation_participants").select("conversation_id").eq("user_id", otherUserId);
  const mineIds = new Set((mine ?? []).map((m: any) => m.conversation_id));
  const existing = (theirs ?? []).find((t: any) => mineIds.has(t.conversation_id));
  if (existing) return { conversationId: existing.conversation_id };
  const { data: conv, error } = await supabase.from("conversations").insert({ created_by: user.id, is_direct: true }).select("id").single();
  if (error) return { error: error.message };
  await supabase.from("conversation_participants").insert([{ conversation_id: conv.id, user_id: user.id }, { conversation_id: conv.id, user_id: otherUserId }]);
  return { conversationId: conv.id };
}
