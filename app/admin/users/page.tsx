import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { AdminRoleControls, UserAccountStatusForm } from "@/components/admin/user-controls";
import { requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { canGrantRole, canManageTargetAccount, getHighestActiveAuthority, isPlatformSuperAdmin, type RoleAuthority } from "@/lib/admin/role-policy";

type AdminRole = { role_key: string; name: string; authority_level: number; is_active?: boolean };
type Filters = {
  q: string; country: string; category: string; accountType: string; status: string;
  verificationStatus: string; roleKey: string; organization: string; sort: string; page: number;
};

function addConstraint(current: Set<string> | null, ids: string[]) {
  const next = new Set(ids);
  if (current === null) return next;
  return new Set([...current].filter((id) => next.has(id)));
}

function buildQuery(filters: Filters, page: number) {
  const params = new URLSearchParams();
  for (const key of ["q","country","category","accountType","status","verificationStatus","roleKey","organization","sort"] as const) {
    if (filters[key]) params.set(key, filters[key]);
  }
  params.set("page", String(page));
  return params.toString();
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Partial<Record<keyof Filters, string>>>;
}) {
  const { user, supabase } = await requireAdminPermission("admin.users.read");
  const { data: permissionData } = await supabase.rpc("get_admin_permissions");
  const permissionSet = new Set(permissionData ?? []);
  const params = await searchParams;
  const filters: Filters = {
    q: params.q ?? "", country: params.country ?? "", category: params.category ?? "",
    accountType: params.accountType ?? "", status: params.status ?? "",
    verificationStatus: params.verificationStatus ?? "", roleKey: params.roleKey ?? "",
    organization: params.organization ?? "", sort: params.sort ?? "recent",
    page: Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1),
  };
  const admin = createAdminClient();
  const pageSize = 25;
  const [{ data: actorRoles }, { data: allRoles }] = await Promise.all([
    admin.from("admin_user_roles").select("role:admin_roles(role_key,authority_level,is_active)").eq("user_id", user.id),
    admin.from("admin_roles").select("role_key,name,authority_level,is_active").order("authority_level", { ascending: false }),
  ]);
  const canManageRoles = permissionSet.has("admin.roles.assign");
  const actorRoleValues = (actorRoles ?? []).map((row) => row.role as unknown as RoleAuthority | null).filter((role): role is RoleAuthority => Boolean(role));
  const actorLevel = getHighestActiveAuthority(actorRoleValues);
  const isSuperAdmin = isPlatformSuperAdmin(actorRoleValues);
  const availableRoles = ((allRoles ?? []) as (AdminRole & {is_active:boolean})[]).filter((role) => canGrantRole(actorRoleValues, role));

  let constrainedIds: Set<string> | null = null;
  if (filters.organization.trim()) {
    const { data: orgs } = await admin.from("organizations").select("id,owner_id").ilike("name", `%${filters.organization.trim().replace(/[%,()]/g,"")}%`).limit(100);
    const orgIds = (orgs ?? []).map((org) => org.id);
    const ownerIds = (orgs ?? []).map((org) => org.owner_id);
    const { data: memberships } = orgIds.length
      ? await admin.from("organization_members").select("user_id").in("organization_id", orgIds)
      : { data: [] };
    constrainedIds = addConstraint(constrainedIds, [...ownerIds, ...(memberships ?? []).map((member) => member.user_id)]);
  }
  if (filters.verificationStatus) {
    const [{ data: professional }, { data: organisation }] = await Promise.all([
      admin.from("professional_verifications").select("user_id").eq("status", filters.verificationStatus).limit(5000),
      admin.from("organization_verifications").select("submitted_by").eq("status", filters.verificationStatus).limit(5000),
    ]);
    constrainedIds = addConstraint(constrainedIds, [
      ...(professional ?? []).map((row) => row.user_id),
      ...(organisation ?? []).map((row) => row.submitted_by),
    ]);
  }
  if (filters.roleKey) {
    const { data: role } = await admin.from("admin_roles").select("id").eq("role_key", filters.roleKey).maybeSingle();
    const { data: assignments } = role
      ? await admin.from("admin_user_roles").select("user_id").eq("role_id", role.id).limit(5000)
      : { data: [] };
    constrainedIds = addConstraint(constrainedIds, (assignments ?? []).map((row) => row.user_id));
  }

  let profileQuery = admin.from("profiles")
    .select("id,full_name,display_name,contact_email,country,city,account_type,discipline,professional_title,is_suspended,account_status,created_at", { count: "exact" });
  const safeQuery = filters.q.trim().replace(/[%,()]/g,"");
  if (safeQuery) {
    if (/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(safeQuery)) profileQuery = profileQuery.eq("id", safeQuery);
    else profileQuery = profileQuery.or(`full_name.ilike.%${safeQuery}%,display_name.ilike.%${safeQuery}%,contact_email.ilike.%${safeQuery}%`);
  }
  if (filters.country) profileQuery = profileQuery.ilike("country", `%${filters.country.replace(/[%,()]/g,"")}%`);
  if (filters.category) profileQuery = profileQuery.ilike("discipline", `%${filters.category.replace(/[%,()]/g,"")}%`);
  if (filters.accountType) profileQuery = profileQuery.eq("account_type", filters.accountType);
  if (filters.status) profileQuery = profileQuery.eq("account_status", filters.status);
  if (constrainedIds !== null) {
    if (constrainedIds.size === 0) constrainedIds.add("00000000-0000-0000-0000-000000000000");
    profileQuery = profileQuery.in("id", [...constrainedIds]);
  }
  profileQuery = profileQuery.order(filters.sort === "name" ? "full_name" : "created_at", { ascending: filters.sort === "name" })
    .range((filters.page - 1) * pageSize, filters.page * pageSize - 1);

  const { data: profiles, count, error } = await profileQuery;
  const profileIds = (profiles ?? []).map((profile) => profile.id);
  const [{ data: roleRows }, { data: professionalChecks }, { data: organisationChecks }] = await Promise.all([
    profileIds.length
      ? admin.from("admin_user_roles").select("user_id,role:admin_roles(role_key,name,authority_level,is_active)").in("user_id", profileIds)
      : Promise.resolve({ data: [] }),
    profileIds.length
      ? admin.from("professional_verifications").select("user_id,status,submitted_at").in("user_id", profileIds).order("submitted_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    profileIds.length
      ? admin.from("organization_verifications").select("submitted_by,status,submitted_at").in("submitted_by", profileIds).order("submitted_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const verificationByUser = new Map<string, string>();
  for (const check of [...(professionalChecks ?? []).map((item) => ({ userId: item.user_id, status: item.status, submittedAt: item.submitted_at })), ...(organisationChecks ?? []).map((item) => ({ userId: item.submitted_by, status: item.status, submittedAt: item.submitted_at }))].sort((a,b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())) {
    if (!verificationByUser.has(check.userId)) verificationByUser.set(check.userId, check.status);
  }

  const rolesByUser = new Map<string, AdminRole[]>();
  for (const row of roleRows ?? []) {
    const role = row.role as unknown as AdminRole | null;
    if (role) rolesByUser.set(row.user_id, [...(rolesByUser.get(row.user_id) ?? []), role]);
  }
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / pageSize));

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="Ecosystem management" title="Platform users" description="Search, filter, inspect and manage accounts. Privileged changes are permission-checked and audited." />
      <Card><CardContent className="p-4">
        <form action="/admin/users" method="get" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="grid gap-1 text-xs">Name, email or user ID<input name="q" defaultValue={filters.q} placeholder="Search account" className="h-9 border border-input bg-background px-2 text-sm" /></label>
          <label className="grid gap-1 text-xs">Organisation<input name="organization" defaultValue={filters.organization} placeholder="Organisation name" className="h-9 border border-input bg-background px-2 text-sm" /></label>
          <label className="grid gap-1 text-xs">Category / discipline<input name="category" defaultValue={filters.category} placeholder="Architect, engineer..." className="h-9 border border-input bg-background px-2 text-sm" /></label>
          <label className="grid gap-1 text-xs">Country<input name="country" defaultValue={filters.country} placeholder="Country" className="h-9 border border-input bg-background px-2 text-sm" /></label>
          <label className="grid gap-1 text-xs">Account type<input name="accountType" defaultValue={filters.accountType} placeholder="Account type" className="h-9 border border-input bg-background px-2 text-sm" /></label>
          <label className="grid gap-1 text-xs">Account status<select name="status" defaultValue={filters.status} className="h-9 border border-input bg-background px-2 text-sm"><option value="">All statuses</option>{["active","suspended","deactivated","restricted"].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
          <label className="grid gap-1 text-xs">Verification status<select name="verificationStatus" defaultValue={filters.verificationStatus} className="h-9 border border-input bg-background px-2 text-sm"><option value="">All verification statuses</option>{["pending","under_review","approved","rejected","additional_documents_requested","expired"].map((value) => <option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}</select></label>
          <label className="grid gap-1 text-xs">Administrative role<select name="roleKey" defaultValue={filters.roleKey} className="h-9 border border-input bg-background px-2 text-sm"><option value="">All roles</option>{((allRoles ?? []) as AdminRole[]).map((role) => <option key={role.role_key} value={role.role_key}>{role.name}</option>)}</select></label>
          <label className="grid gap-1 text-xs">Sort by<select name="sort" defaultValue={filters.sort} className="h-9 border border-input bg-background px-2 text-sm"><option value="recent">Most recent</option><option value="name">Name A–Z</option></select></label>
          <div className="flex items-end gap-2"><button className="h-9 border border-border px-4 text-sm" type="submit">Apply filters</button><Link href="/admin/users" className="py-2 text-xs underline">Clear</Link></div>
        </form>
      </CardContent></Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{count ?? 0} matching account(s) · Page {filters.page} of {totalPages}</p>
        {permissionSet.has("admin.users.export") ? <form action="/admin/users/export" method="post" className="flex flex-wrap items-center gap-2">
          {(["q","country","category","accountType","status","verificationStatus","roleKey","organization"] as const).map((key) => <input key={key} type="hidden" name={key} value={filters[key]} />)}
          <input name="reason" minLength={10} required placeholder="Export reason" className="h-9 border border-input bg-background px-2 text-xs" />
          <button type="submit" className="h-9 border border-border px-3 text-xs">Export privacy-safe CSV</button>
        </form> : null}
      </div>

      {error ? <p role="alert" className="text-sm text-destructive">User records could not be loaded: {error.message}</p> : null}
      <div className="grid gap-3">
        {(profiles ?? []).map((profile) => {
          const assigned = rolesByUser.get(profile.id) ?? [];
          const canManageAccount = canManageTargetAccount(actorRoleValues, assigned, profile.id === user.id);
          return (
            <Card key={profile.id}>
              <CardContent className="grid gap-5 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(240px,0.8fr)_minmax(260px,1fr)] lg:items-start">
                <div className="min-w-0">
                  <Link href={`/admin/users/${profile.id}`} className="font-medium underline decoration-transparent hover:decoration-current">{profile.full_name || profile.display_name || "Unnamed account"}</Link>
                  <p className="break-all text-sm text-muted-foreground">{profile.contact_email || "No contact email"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{[profile.city, profile.country].filter(Boolean).join(", ") || "Location not supplied"} · {profile.account_type || "Account type not set"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{profile.professional_title || profile.discipline || "Professional category not supplied"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Verification: {verificationByUser.get(profile.id)?.replaceAll("_"," ") || "No submission"}</p>
                  <p className="mt-2 text-xs text-muted-foreground">Joined {new Date(profile.created_at).toLocaleDateString()}</p>
                  <p className="mt-2 break-all text-[11px] text-muted-foreground">ID: {profile.id}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Account status</p>
                  <p className={profile.account_status === "active" ? "mt-1 text-sm font-medium" : "mt-1 text-sm font-medium text-destructive"}>{profile.account_status}</p>
                  {canManageAccount ? <div className="mt-3"><UserAccountStatusForm userId={profile.id} accountStatus={profile.account_status} /></div> : <p className="mt-2 text-xs text-muted-foreground">Status changes restricted by authority level.</p>}
                </div>
                <div className="min-w-0">
                  <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Administrative roles</p>
                  <div className="mb-3 flex flex-wrap gap-1">
                    {assigned.length ? assigned.map((role) => <span key={role.role_key} className="border border-border px-2 py-1 text-xs">{role.name}</span>) : <span className="text-xs text-muted-foreground">No administrative role</span>}
                  </div>
                  <AdminRoleControls userId={profile.id} currentUserId={user.id} currentRoles={assigned} availableRoles={availableRoles} canManageRoles={canManageRoles} actorLevel={actorLevel} isSuperAdmin={isSuperAdmin} />
                </div>
              </CardContent>
            </Card>
          );
        })}
        {!error && (profiles ?? []).length === 0 ? <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No accounts matched these filters.</CardContent></Card> : null}
      </div>

      <div className="flex items-center justify-between">
        <Link aria-disabled={filters.page <= 1} href={filters.page <= 1 ? "#" : `/admin/users?${buildQuery(filters, filters.page - 1)}`} className={filters.page <= 1 ? "pointer-events-none text-xs text-muted-foreground" : "text-xs underline"}>Previous page</Link>
        <span className="text-xs text-muted-foreground">{(profiles ?? []).length} displayed</span>
        <Link aria-disabled={filters.page >= totalPages} href={filters.page >= totalPages ? "#" : `/admin/users?${buildQuery(filters, filters.page + 1)}`} className={filters.page >= totalPages ? "pointer-events-none text-xs text-muted-foreground" : "text-xs underline"}>Next page</Link>
      </div>
    </div>
  );
}
