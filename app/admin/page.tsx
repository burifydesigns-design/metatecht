import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { requireAdminPermission } from "@/lib/admin/auth";

export default async function AdminOverviewPage() {
  const { supabase } = await requireAdminPermission("admin.dashboard.view");
  const { data: permissionData } = await supabase.rpc("get_admin_permissions");
  const permissionSet = new Set(permissionData ?? []);
  const has = (permission: string) => permissionSet.has(permission);
  const metricPermissions = [
    ["Registered accounts", "admin.users.read", "/admin/users", "profiles"],
    ["Organisations", "admin.organizations.read", "/admin/organizations", "organizations"],
    ["Projects", "admin.projects.read", "/admin/projects", "projects"],
    ["Opportunities", "admin.opportunities.read", "/admin/opportunities", "opportunities"],
  ] as const;

  const allowedMetrics = metricPermissions.map(([label, permission, href, table]) => ({
    label, permission, href, table, allowed: has(permission),
  }));

  const metrics: { label: string; href: string; value: number; error: boolean }[] = await Promise.all(allowedMetrics.filter((item) => item.allowed).map(async (item) => {
    const { count, error } = await supabase.from(item.table).select("id", { count: "exact", head: true });
    return { label: item.label, href: item.href, value: count ?? 0, error: Boolean(error) };
  }));

  const canModerate = has("admin.moderation.read");
  const canVerify = has("admin.verifications.read");
  const canAudit = has("admin.audit.read");
  const canSupport = has("admin.support.read");

  if (canModerate) {
    const { count, error } = await supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "open");
    metrics.push({ label: "Open reports", href: "/admin/moderation", value: count ?? 0, error: Boolean(error) });
  }
  if (canVerify) {
    const [{ count: professionalCount, error: professionalError }, { count: organisationCount, error: organisationError }] = await Promise.all([
      supabase.from("professional_verifications").select("id", { count: "exact", head: true }).in("status", ["pending", "under_review"]),
      supabase.from("organization_verifications").select("id", { count: "exact", head: true }).in("status", ["pending", "under_review"]),
    ]);
    metrics.push({ label: "Verification queue", href: "/admin/verifications", value: (professionalCount ?? 0) + (organisationCount ?? 0), error: Boolean(professionalError || organisationError) });
  }
  if (canSupport) {
    const { count, error } = await supabase.from("support_tickets").select("id", { count: "exact", head: true }).in("status", ["open","assigned","in_progress","escalated"]);
    metrics.push({ label: "Open support tickets", href: "/admin/support", value: count ?? 0, error: Boolean(error) });
  }

  const audit = canAudit
    ? await supabase.from("admin_audit_logs").select("id,action,resource_type,reason,severity,created_at").order("created_at", { ascending: false }).limit(8)
    : null;
  const hasMetricErrors = metrics.some((metric) => metric.error);

  return (
    <div className="space-y-8">
      <SectionHeading eyebrow="Platform administration" title="Control room" description="Live platform totals and recent administrative activity. Only data permitted by your assigned role is shown." />
      {hasMetricErrors ? (
        <p role="alert" className="border border-destructive/40 bg-destructive/5 p-3 text-sm">
          Some metrics could not be loaded. The affected values may be incomplete; check database permissions and migration status.
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map((metric) => (
          <Link href={metric.href} key={metric.label} className="block">
            <Card className="h-full transition-colors hover:bg-muted/30">
              <CardContent className="p-5">
                <p className="text-sm text-muted-foreground">{metric.label}</p>
                <p className="mt-2 font-serif text-4xl tabular-nums">{metric.value.toLocaleString()}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
        {metrics.length === 0 ? <Card><CardContent className="p-5 text-sm text-muted-foreground">No metric permissions are assigned to this role yet.</CardContent></Card> : null}
      </div>
      {canAudit ? (
        <Card>
          <CardContent className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl">Recent administrative activity</h2>
                <p className="mt-1 text-sm text-muted-foreground">Latest audited changes, not general user activity.</p>
              </div>
              <Link href="/admin/audit" className="text-sm underline">View audit log</Link>
            </div>
            <div className="mt-5 divide-y divide-border">
              {(audit?.data ?? []).length ? (audit?.data ?? []).map((event) => (
                <div key={event.id} className="grid gap-1 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div>
                    <p className="text-sm font-medium">{event.action}</p>
                    <p className="text-xs text-muted-foreground">{event.resource_type}{event.reason ? ` · ${event.reason}` : ""}</p>
                  </div>
                  <p className="text-xs text-muted-foreground">{new Date(event.created_at).toLocaleString()}</p>
                </div>
              )) : (
                <p className="py-6 text-sm text-muted-foreground">{audit?.error ? "Audit records are unavailable until the RBAC migration is applied." : "No administrative events have been recorded yet."}</p>
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
