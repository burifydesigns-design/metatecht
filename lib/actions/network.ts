"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function sendConnectionRequestAction(addresseeId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.id === addresseeId) return { error: "Invalid request" };
  const { error } = await supabase.from("connections").insert({ requester_id: user.id, addressee_id: addresseeId, status: "pending" });
  if (error) return { error: error.message };
  revalidatePath("/app/network");
  revalidatePath("/app/professionals");
  return { success: "Connection request sent." };
}

export async function respondConnectionAction(connectionId: string, status: "accepted" | "declined") {
  if (status !== "accepted" && status !== "declined") return { error: "Invalid connection response" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };
  const { error } = await supabase
    .from("connections")
    .update({ status, responded_at: new Date().toISOString() })
    .eq("id", connectionId)
    .eq("addressee_id", user.id)
    .eq("status", "pending");
  if (error) return { error: error.message };
  revalidatePath("/app/network");
  return { success: `Connection ${status}.` };
}
