import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { OrganizationSuspensionForm } from "@/components/admin/organization-suspension-form";
import { hasAdminPermission, requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminOrganizationsPage({ searchParams }: { searchParams: Promise<{ q?: string; country?: string; category?: string; status?: string; page?: string }> }) {
  await requireAdminPermission("admin.organizations.read");
  const canManage = await hasAdminPermission("admin.organizations.manage");
  const { q = "", country = "", category = "", status = "", page = "1" } = await searchParams;
  const pageNumber = Math.max(1, Number.parseInt(page,10) || 1);
  const admin = createAdminClient();
  let query = admin.from("organizations")
    .select("id,name,category,country,city,is_suspended,created_at,owner_id", { count: "exact" })
    .order("created_at", { ascending: false });
  const safeQ = q.replace(/[%,()]/g,"").trim();
  if (safeQ) query = query.or(`name.ilike.%${safeQ}%,city.ilike.%${safeQ}%,slug.ilike.%${safeQ}%`);
  if (country) query = query.ilike("country", `%${country.replace(/[%,()]/g,"")}%`);
  if (category) query = query.ilike("category", `%${category.replace(/[%,()]/g,"")}%`);
  if (status === "active") query = query.eq("is_suspended", false);
  if (status === "suspended") query = query.eq("is_suspended", true);
  const { data, error, count } = await query.range((pageNumber-1)*25,pageNumber*25-1);
  const totalPages = Math.max(1,Math.ceil((count ?? 0)/25));

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="Ecosystem management" title="Organisations" description="Search organisation records, inspect ownership and memberships, review compliance and suspend or reactivate accounts." />
      <Card><CardContent className="p-4">
        <form action="/admin/organizations" method="get" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="grid gap-1 text-xs">Name or city<input name="q" defaultValue={q} className="h-9 border border-input bg-background px-2 text-sm" placeholder="Search organisations" /></label>
          <label className="grid gap-1 text-xs">Country<input name="country" defaultValue={country} className="h-9 border border-input bg-background px-2 text-sm" /></label>
          <label className="grid gap-1 text-xs">Category<input name="category" defaultValue={category} className="h-9 border border-input bg-background px-2 text-sm" /></label>
          <label className="grid gap-1 text-xs">Status<select name="status" defaultValue={status} className="h-9 border border-input bg-background px-2 text-sm"><option value="">All</option><option value="active">Active</option><option value="suspended">Suspended</option></select></label>
          <div className="flex items-end gap-2"><button className="h-9 border border-border px-4 text-sm">Apply</button><Link href="/admin/organizations" className="py-2 text-xs underline">Clear</Link></div>
        </form>
      </CardContent></Card>
      <p className="text-sm text-muted-foreground">{count ?? 0} organisation(s) · Page {pageNumber} of {totalPages}</p>
      {error ? <p role="alert" className="text-sm text-destructive">{error.message}</p> : null}
      <div className="grid gap-3">
        {(data ?? []).map((org) => (
          <Card key={org.id}><CardContent className="grid gap-4 p-4 lg:grid-cols-[1fr_280px] lg:items-center">
            <div><Link href={`/admin/organizations/${org.id}`} className="font-medium underline decoration-transparent hover:decoration-current">{org.name}</Link><p className="text-xs text-muted-foreground">{[org.category,org.city,org.country].filter(Boolean).join(" · ")}</p><p className="mt-1 break-all text-xs text-muted-foreground">Owner ID: {org.owner_id}</p><p className="mt-1 text-xs text-muted-foreground">Created {new Date(org.created_at).toLocaleDateString()}</p><span className={org.is_suspended ? "mt-2 inline-block text-xs text-destructive" : "mt-2 inline-block text-xs text-muted-foreground"}>{org.is_suspended ? "Suspended" : "Active"}</span></div>
            {canManage ? <OrganizationSuspensionForm organizationId={org.id} suspended={org.is_suspended} /> : null}
          </CardContent></Card>
        ))}
        {!error && (data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No organisations match these filters.</p> : null}
      </div>
      <div className="flex justify-between"><Link href={pageNumber<=1?"#":`/admin/organizations?q=${encodeURIComponent(q)}&country=${encodeURIComponent(country)}&category=${encodeURIComponent(category)}&status=${status}&page=${pageNumber-1}`} className={pageNumber<=1?"pointer-events-none text-xs text-muted-foreground":"text-xs underline"}>Previous</Link><Link href={pageNumber>=totalPages?"#":`/admin/organizations?q=${encodeURIComponent(q)}&country=${encodeURIComponent(country)}&category=${encodeURIComponent(category)}&status=${status}&page=${pageNumber+1}`} className={pageNumber>=totalPages?"pointer-events-none text-xs text-muted-foreground":"text-xs underline"}>Next</Link></div>
    </div>
  );
}
