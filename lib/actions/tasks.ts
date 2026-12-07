"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function createTaskAction(projectId: string, formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };
  const title = String(formData.get("title") || "").trim();
  if (!title) return { error: "Title required" };
  const { error } = await supabase.from("tasks").insert({
    project_id: projectId,
    title,
    description: String(formData.get("description") || "") || null,
    status: String(formData.get("status") || "todo"),
    priority: String(formData.get("priority") || "medium"),
    due_date: String(formData.get("due_date") || "") || null,
    created_by: user.id,
  });
  if (error) return { error: error.message };
  revalidatePath(`/app/projects/${projectId}`);
  return { success: "Task created" };
}

export async function updateTaskStatusAction(taskId: string, projectId: string, status: string) {
  const allowedStatuses = ["todo", "in_progress", "review", "blocked", "done"] as const;
  if (!allowedStatuses.includes(status as (typeof allowedStatuses)[number])) {
    return { error: "Invalid task status" };
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };
  const { error } = await supabase.from("tasks").update({ status, completed_at: status === "done" ? new Date().toISOString() : null }).eq("id", taskId);
  if (error) return { error: error.message };
  revalidatePath(`/app/projects/${projectId}`);
  return { success: "Updated" };
}
