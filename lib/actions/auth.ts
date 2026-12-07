"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { loginSchema, registerSchema, profileSchema } from "@/lib/validations/auth";
import { safeInternalPath } from "@/lib/utils/redirect";

export type ActionState = { error?: string; success?: string };

export async function loginAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: error.message };
  const next = formData.get("next");
  redirect(safeInternalPath(typeof next === "string" ? next : null, "/app"));
}

export async function registerAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = registerSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    accountType: formData.get("accountType"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const supabase = await createClient();
  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL;
  const deploymentOrigin = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined;
  const origin = configuredOrigin || deploymentOrigin || (process.env.NODE_ENV === "production" ? null : "http://localhost:3000");
  if (!origin) return { error: "Authentication callback URL is not configured." };
  const emailRedirectTo = new URL("/auth/callback", origin).toString();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo,
      data: { full_name: parsed.data.fullName, account_type: parsed.data.accountType },
    },
  });
  if (error) return { error: error.message };
  return { success: "Account created. Check your email to verify your account before signing in." };
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function updateProfileAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const raw = Object.fromEntries(formData.entries());
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };
  const payload = {
    ...parsed.data,
    full_name: parsed.data.full_name || null,
    display_name: parsed.data.display_name || null,
    professional_title: parsed.data.professional_title || null,
    discipline: parsed.data.discipline || null,
    country: parsed.data.country || null,
    city: parsed.data.city || null,
    bio: parsed.data.bio || null,
    availability: parsed.data.availability || null,
    website: parsed.data.website || null,
  };
  const { error } = await supabase.from("profiles").update(payload).eq("id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/app/profile");
  revalidatePath("/app");
  return { success: "Profile updated." };
}
