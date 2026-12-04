import { createClient } from "@/lib/supabase/server";

export async function getUserTimezone() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return "UTC";
  const { data } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();
  return data?.timezone || "UTC";
}
