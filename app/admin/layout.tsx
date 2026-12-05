import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdminAccess, type AdminPermission } from "@/lib/admin/auth";

const navigation: { label: string; href: string; permission: AdminPermission }[] = [
  { label: "Overview", href: "/admin", permission: "admin.dashboard.view" },
  { label: "Users", href: "/admin/users", permission: "admin.users.read" },
  { label: "Organisations", href: "/admin/organizations", permission: "admin.organizations.read" },
  { label: "Projects", href: "/admin/projects", permission: "admin.projects.read" },
  { label: "Verifications", href: "/admin/verifications", permission: "admin.verifications.read" },
  { label: "Opportunities", href: "/admin/opportunities", permission: "admin.opportunities.read" },
  { label: "Moderation", href: "/admin/moderation", permission: "admin.moderation.read" },
  { label: "Support", href: "/admin/support", permission: "admin.support.read" },
  { label: "Communications", href: "/admin/communications", permission: "admin.communication.manage" },
  { label: "Finance", href: "/admin/finance", permission: "admin.finance.read" },
  { label: "Analytics", href: "/admin/analytics", permission: "admin.analytics.read" },
  { label: "Security and health", href: "/admin/security", permission: "admin.security.read" },
  { label: "Settings", href: "/admin/settings", permission: "admin.settings.read" },
  { label: "Roles and permissions", href: "/admin/roles", permission: "admin.roles.read" },
  { label: "Audit log", href: "/admin/audit", permission: "admin.audit.read" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, supabase } = await requireAdminAccess();
  const [{ data: profile }, { data: permissions }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    supabase.rpc("get_admin_permissions"),
  ]);
  const permissionSet = new Set(permissions ?? []);
  const visibleLinks = navigation.filter((item) => permissionSet.has(item.permission));

  if (!user) redirect("/login");

  return (
    <AdminShell
      userLabel={profile?.full_name || user.email || "Administrator"}
      links={visibleLinks.map(({ label, href }) => ({ label, href }))}
    >
      {children}
    </AdminShell>
  );
}
