"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

import { isValidTimeZone } from "@/lib/utils/timezone";

export async function saveTimezoneAction(formData: FormData) {
  const timezone = String(formData.get("timezone") ?? "").trim();
  if (!isValidTimeZone(timezone)) {
    redirect("/app/settings?error=invalid-timezone");
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase
    .from("profiles")
    .update({ timezone })
    .eq("id", user.id);

  if (error) {
    redirect("/app/settings?error=timezone-save-failed");
  }

  revalidatePath("/app/settings");
  revalidatePath("/app");
  redirect("/app/settings?saved=timezone");
}
