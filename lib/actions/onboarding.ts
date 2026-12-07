"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function completeOnboardingAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const accountType = String(formData.get("account_type") || "individual");
  const payload = {
    account_type: accountType,
    full_name: String(formData.get("full_name") || ""),
    professional_title: String(formData.get("professional_title") || ""),
    discipline: String(formData.get("discipline") || ""),
    country: String(formData.get("country") || ""),
    city: String(formData.get("city") || ""),
    bio: String(formData.get("bio") || ""),
    availability: String(formData.get("availability") || ""),
    website: String(formData.get("website") || ""),
    onboarding_completed: true,
    onboarding_step: 2,
  };
  const { error: profileError } = await supabase.from("profiles").update(payload).eq("id", user.id);
  if (profileError) redirect("/app/onboarding?error=profile-save");

  if (["organization", "supplier", "contractor"].includes(accountType)) {
    const companyName = String(formData.get("company_name") || "").trim();
    if (companyName) {
      const slug = companyName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "") + "-" + user.id.slice(0, 8);
      const { data: org } = await supabase.from("organizations").insert({
        owner_id: user.id,
        name: companyName,
        slug,
        category: String(formData.get("organization_category") || accountType),
        country: String(formData.get("country") || ""),
        city: String(formData.get("city") || ""),
        website: String(formData.get("company_website") || ""),
        description: String(formData.get("company_description") || ""),
        contact_email: user.email,
      }).select("id").maybeSingle();
      if (!org?.id) redirect("/app/onboarding?error=organization-create");
      const { error: membershipError } = await supabase.from("organization_members").upsert({
        organization_id: org.id, user_id: user.id, role: "owner"
      });
      if (membershipError) redirect("/app/onboarding?error=organization-membership");
    }
  }
  revalidatePath("/app");
  redirect("/app");
}
