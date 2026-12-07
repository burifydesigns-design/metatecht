"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/utils/format";

export type ActionState = { error?: string; success?: string };

export async function createOrganizationAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };
  const name = String(formData.get("name") || "").trim();
  if (name.length < 2) return { error: "Organization name is required" };
  const slug = `${slugify(name)}-${Date.now().toString(36)}`;
  const { data, error } = await supabase.from("organizations").insert({
    owner_id: user.id, name, slug,
    category: String(formData.get("category")||"") || null,
    description: String(formData.get("description")||"") || null,
    country: String(formData.get("country")||"") || null,
    city: String(formData.get("city")||"") || null,
    website: String(formData.get("website")||"") || null,
    contact_email: user.email,
  }).select("id").single();
  if (error) return { error: error.message };
  const { error: membershipError } = await supabase.from("organization_members").upsert({ organization_id: data.id, user_id: user.id, role: "owner" });
  if (membershipError) return { error: "Organization was created, but owner membership could not be established. Please contact support." };
  revalidatePath("/app/companies");
  redirect(`/app/companies/${data.id}`);
}
