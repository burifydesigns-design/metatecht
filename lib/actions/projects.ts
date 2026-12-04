"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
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

  // A project owner must have a matching public.profiles row. The auth trigger
  // normally creates it at signup; repair older or manually provisioned users
  // safely before attempting the project insert.
  const { data: profile, error: profileLookupError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();
  if (profileLookupError) return { error: "Could not verify your account profile. Please try again." };
  if (!profile) {
    try {
      const admin = createAdminClient();
      const { error: profileCreateError } = await admin.from("profiles").upsert({
        id: user.id,
        full_name: String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? "").trim() || null,
        contact_email: user.email ?? null,
      }, { onConflict: "id" });
      if (profileCreateError) {
        return { error: "Your account profile is not initialized, so a project cannot be created yet. Please sign out and back in, then try again." };
      }
    } catch {
      return { error: "Your account profile is missing and could not be initialized. Please contact support if this continues." };
    }
  }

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
  if (error) {
    if (error.code === "23503" && error.message.includes("projects_owner_id_fkey")) {
      return { error: "Your account profile could not be matched to this project. Refresh your session and try again." };
    }
    return { error: error.message };
  }
  await supabase.from("project_members").upsert({ project_id: data.id, user_id: user.id, role: "owner", can_edit: true, can_manage_documents: true, can_manage_members: true });
  await supabase.from("activity_logs").insert({ actor_id: user.id, project_id: data.id, action: "project.created", entity_type: "project", entity_id: data.id, metadata: { title: parsed.data.title } });
  revalidatePath("/app/projects");
  redirect(`/app/projects/${data.id}`);
}
