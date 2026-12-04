"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/utils/format";

export type ActionState = { error?: string; success?: string };

export async function createOpportunityAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };
  const title = String(formData.get("title") || "").trim();
  const type = String(formData.get("type") || "employment");
  if (title.length < 3) return { error: "Title is required" };
  const slug = `${slugify(title)}-${Date.now().toString(36)}`;
  const { data, error } = await supabase.from("opportunities").insert({
    created_by: user.id,
    organization_id: String(formData.get("organization_id")||"") || null,
    title, slug, type,
    status: String(formData.get("status")||"draft"),
    description: String(formData.get("description")||"") || null,
    country: String(formData.get("country")||"") || null,
    city: String(formData.get("city")||"") || null,
    requirements: String(formData.get("requirements")||"") || null,
    currency: String(formData.get("currency")||"USD") || "USD",
  }).select("id").single();
  if (error) return { error: error.message };
  revalidatePath("/app/opportunities");
  revalidatePath("/opportunities");
  redirect(`/app/opportunities/${data.id}`);
}

export async function applyToOpportunityAction(opportunityId: string, _: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };
  const { error } = await supabase.from("opportunity_applications").insert({
    opportunity_id: opportunityId,
    applicant_id: user.id,
    cover_letter: String(formData.get("cover_letter")||"") || null,
    status: "submitted",
  });
  if (error) return { error: error.message };
  revalidatePath("/app/applications");
  return { success: "Application submitted." };
}
