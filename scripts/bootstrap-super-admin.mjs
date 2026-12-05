import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SECRET_KEY;
const email = process.env.INITIAL_SUPER_ADMIN_EMAIL?.trim().toLowerCase();

if (!supabaseUrl || !serviceKey || !email) {
  throw new Error("Set SUPABASE_URL, SUPABASE_SECRET_KEY and INITIAL_SUPER_ADMIN_EMAIL before running this one-time bootstrap.");
}

const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: profile, error: profileError } = await supabase
  .from("profiles")
  .select("id,contact_email,account_status")
  .ilike("contact_email", email)
  .maybeSingle();

if (profileError) throw new Error(profileError.message);
if (!profile) throw new Error("No profile matches INITIAL_SUPER_ADMIN_EMAIL.");
if (profile.account_status !== "active") throw new Error("The selected account must be active.");

const { data: authUser, error: authError } = await supabase.auth.admin.getUserById(profile.id);
if (authError) throw new Error(authError.message);
if (!authUser.user?.email_confirmed_at) throw new Error("The selected account email must be confirmed.");

const { error } = await supabase.rpc("bootstrap_initial_super_admin", {
  user_id: profile.id,
  reason: "One-time initial platform Super Administrator bootstrap after account identity confirmation.",
});
if (error) throw new Error(error.message);

process.stdout.write(`Initial Super Administrator assigned to confirmed account ${email}. The user must enroll and verify MFA before accessing admin routes.\n`);
