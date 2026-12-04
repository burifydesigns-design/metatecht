"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { projectSchema } from "@/lib/validations/project";
import { slugify } from "@/lib/utils/format";

export type ActionState = { error?: string; success?: string };

export async function createProjectAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const raw = Object.fromEntries(formData.entries());
  const parsed = projectSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid project data" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };
  const slug = `${slugify(parsed.data.title)}-${Date.now().toString(36)}`;
  const { data, error } = await supabase.from("projects").insert({
    ...parsed.data,
    description: parsed.data.description || null,
    project_type: parsed.data.project_type || null,
    location: parsed.data.location || null,
    country: parsed.data.country || null,
    city: parsed.data.city || null,
    client_name: parsed.data.client_name || null,
    developer_name: parsed.data.developer_name || null,
    owner_id: user.id,
    slug,
  }).select("id").single();
  if (error) return { error: error.message };
  await supabase.from("project_members").upsert({ project_id: data.id, user_id: user.id, role: "owner", can_edit: true, can_manage_documents: true, can_manage_members: true });
  await supabase.from("activity_logs").insert({ actor_id: user.id, project_id: data.id, action: "project.created", entity_type: "project", entity_id: data.id, metadata: { title: parsed.data.title } });
  revalidatePath("/app/projects");
  redirect(`/app/projects/${data.id}`);
}
