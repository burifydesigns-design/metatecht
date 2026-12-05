import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AdminPermission =
  | "admin.dashboard.view"
  | "admin.users.read"
  | "admin.users.manage"
  | "admin.users.export"
  | "admin.organizations.read"
  | "admin.organizations.manage"
  | "admin.projects.read"
  | "admin.projects.manage"
  | "admin.verifications.read"
  | "admin.verifications.review"
  | "admin.opportunities.read"
  | "admin.opportunities.manage"
  | "admin.moderation.read"
  | "admin.moderation.manage"
  | "admin.support.read"
  | "admin.support.manage"
  | "admin.finance.read"
  | "admin.finance.manage"
  | "admin.communication.manage"
  | "admin.security.read"
  | "admin.security.manage"
  | "admin.settings.read"
  | "admin.settings.manage"
  | "admin.analytics.read"
  | "admin.audit.read"
  | "admin.audit.export"
  | "admin.roles.read"
  | "admin.roles.assign"
  | "admin.roles.manage";

export async function getAdminPermissions() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Set<AdminPermission>();
  const { data, error } = await supabase.rpc("get_admin_permissions");
  if (error) return new Set<AdminPermission>();
  return new Set((data ?? []) as AdminPermission[]);
}

export async function hasAdminPermission(permission: AdminPermission) {
  const permissions = await getAdminPermissions();
  return permissions.has(permission);
}

export async function requireAdminAccess() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/admin");

  const { data: isAdmin, error: adminError } = await supabase.rpc("is_admin_user");
  if (adminError || isAdmin !== true) redirect("/app");

  const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError || assurance?.currentLevel !== "aal2" || assurance?.nextLevel !== "aal2") {
    redirect("/admin-mfa?next=%2Fadmin");
  }

  return { user, supabase };
}

export async function requireAdminPermission(permission: AdminPermission) {
  const { user, supabase } = await requireAdminAccess();
  const { data, error } = await supabase.rpc("has_admin_permission", {
    permission_key: permission,
  });
  if (error || data !== true) redirect("/app");
  return { user, supabase };
}
