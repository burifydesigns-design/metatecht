"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function createEventAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };
  const title = String(formData.get("title") || "").trim();
  const start_at = String(formData.get("start_at") || "");
  if (!title || !start_at) return { error: "Title and start time are required" };
  const { error } = await supabase.from("calendar_events").insert({
    owner_id: user.id,
    project_id: String(formData.get("project_id") || "") || null,
    title,
    description: String(formData.get("description") || "") || null,
    event_type: String(formData.get("event_type") || "event"),
    start_at,
    end_at: String(formData.get("end_at") || "") || null,
    timezone: String(formData.get("timezone") || "UTC"),
    location: String(formData.get("location") || "") || null,
  });
  if (error) return { error: error.message };
  revalidatePath("/app/calendar");
  return { success: "Event created" };
}
