"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isValidTimeZone, localDateTimeToUtc } from "@/lib/utils/timezone";

export async function createEventAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };
  const title = String(formData.get("title") || "").trim();
  const startValue = String(formData.get("start_at") || "");
  const endValue = String(formData.get("end_at") || "");
  const timezone = String(formData.get("timezone") || "UTC").trim();
  if (!title || !startValue) return { error: "Title and start time are required" };
  if (!isValidTimeZone(timezone)) return { error: "Choose a valid IANA time zone" };

  let start_at: string;
  let end_at: string | null = null;
  try {
    start_at = localDateTimeToUtc(startValue, timezone);
    end_at = endValue ? localDateTimeToUtc(endValue, timezone) : null;
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Invalid event time" };
  }
  if (end_at && new Date(end_at) <= new Date(start_at)) {
    return { error: "The event end must be after its start" };
  }

  const { error } = await supabase.from("calendar_events").insert({
    owner_id: user.id,
    project_id: String(formData.get("project_id") || "") || null,
    title,
    description: String(formData.get("description") || "") || null,
    event_type: String(formData.get("event_type") || "event"),
    start_at,
    end_at,
    timezone,
    location: String(formData.get("location") || "") || null,
  });
  if (error) return { error: error.message };
  revalidatePath("/app/calendar");
  return { success: "Event created" };
}
