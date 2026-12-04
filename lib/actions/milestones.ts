"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function createMilestoneAction(projectId: string, formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };
  const title = String(formData.get("title") || "").trim();
  if (!title) return { error: "Title required" };
  const { error } = await supabase.from("project_milestones").insert({
    project_id: projectId, title,
    description: String(formData.get("description") || "") || null,
    due_date: String(formData.get("due_date") || "") || null,
    status: String(formData.get("status") || "planned"),
    created_by: user.id,
  });
  if (error) return { error: error.message };
  revalidatePath(`/app/projects/${projectId}`);
  return { success: "Milestone created" };
}
