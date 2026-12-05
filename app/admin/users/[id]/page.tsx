import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { AdminRoleControls, UserAccountStatusForm, UserSessionRevocationForm } from "@/components/admin/user-controls";
import { requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { canGrantRole, canManageTargetAccount, getHighestActiveAuthority, isPlatformSuperAdmin, type RoleAuthority } from "@/lib/admin/role-policy";

type AdminRole = { role_key: string; name: string; authority_level: number; is_active?: boolean };

export default async function AdminUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, supabase } = await requireAdminPermission("admin.users.read");
  const { data: permissionData } = await supabase.rpc("get_admin_permissions");
  const permissionSet = new Set(permissionData ?? []);
  const { id } = await params;
  const admin = createAdminClient();
  const [{ data: profile }, authResult, { data: roleRows }, { data: roles }, { data: actorRows }, { data: memberships }, { data: projects }, { data: opportunities }, { data: verifications }] = await Promise.all([
    admin.from("profiles").select("*").eq("id", id).maybeSingle(),
    admin.auth.admin.getUserById(id),
    admin.from("admin_user_roles").select("role:admin_roles(role_key,name,authority_level,is_active)").eq("user_id", id),
    admin.from("admin_roles").select("role_key,name,authority_level,is_active").order("authority_level", { ascending: false }),
    admin.from("admin_user_roles").select("role:admin_roles(role_key,authority_level,is_active)").eq("user_id", user.id),
    admin.from("organization_members").select("role,joined_at,organization:organizations(id,name,country,city)").eq("user_id", id),
    admin.from("projects").select("id,title,status,stage,created_at,updated_at").eq("owner_id", id).order("updated_at", { ascending: false }).limit(50),
    admin.from("opportunities").select("id,title,type,status,created_at").eq("created_by", id).order("created_at", { ascending: false }).limit(50),
    admin.from("professional_verifications").select("id,professional_category,country_of_registration,status,submitted_at,review_reason").eq("user_id", id).order("submitted_at", { ascending: false }).limit(20),
  ]);
  if (!profile) notFound();

  const assigned = (roleRows ?? []).map((row) => row.role as unknown as AdminRole | null).filter(Boolean) as AdminRole[];
  const actorRoles = (actorRows ?? []).map((row) => row.role as unknown as RoleAuthority | null).filter((role): role is RoleAuthority => Boolean(role));
  const actorLevel = getHighestActiveAuthority(actorRoles);
  const isSuperAdmin = isPlatformSuperAdmin(actorRoles);
  const canManageAccount = canManageTargetAccount(actorRoles, assigned, profile.id === user.id);
  const canManageRoles = permissionSet.has("admin.roles.assign");
  const availableRoles = ((roles ?? []) as (AdminRole & {is_active:boolean})[]).filter((role) => canGrantRole(actorRoles, role));
  const authUser = authResult.data?.user;

  return (
    <div className="space-y-6">
      <Link href="/admin/users" className="text-sm underline">Back to users</Link>
      <SectionHeading eyebrow="Account profile" title={profile.full_name || profile.display_name || "User details"} description="Platform identity, organisation memberships, project ownership, listings, verification history and account controls." />
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Profile information</h2>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                ["User ID",profile.id],["Email",authUser?.email || profile.contact_email],["Phone",profile.phone],
                ["Account type",profile.account_type],["Professional title",profile.professional_title],["Discipline",profile.discipline],
                ["Country",profile.country],["City",profile.city],["Website",profile.website],
                ["Created",new Date(profile.created_at).toLocaleString()],["Last sign in",authUser?.last_sign_in_at ? new Date(authUser.last_sign_in_at).toLocaleString() : "Not available"],
                ["Onboarding",profile.onboarding_completed ? "Completed" : `Step ${profile.onboarding_step}`],
              ].map(([label,value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-all text-sm">{value || "Not supplied"}</dd></div>)}
            </dl>
            {profile.bio ? <div className="mt-4 border-t border-border pt-4"><p className="text-xs text-muted-foreground">Bio</p><p className="mt-1 whitespace-pre-wrap text-sm">{profile.bio}</p></div> : null}
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Organisation memberships</h2>
            <div className="mt-3 divide-y divide-border">
              {(memberships ?? []).map((membership) => {
                const org = membership.organization as unknown as { id: string; name: string; country: string | null; city: string | null } | null;
                return <div key={org?.id ?? membership.joined_at} className="py-3"><p className="text-sm font-medium">{org?.name || "Organisation unavailable"}</p><p className="text-xs text-muted-foreground">{membership.role} · {[org?.city,org?.country].filter(Boolean).join(", ")}</p></div>;
              })}
              {(memberships ?? []).length===0 ? <p className="py-3 text-sm text-muted-foreground">No organisation memberships.</p> : null}
            </div>
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Owned projects</h2>
            <div className="mt-3 divide-y divide-border">
              {(projects ?? []).map((project) => <div key={project.id} className="flex flex-wrap justify-between gap-2 py-3"><div><p className="text-sm font-medium">{project.title}</p><p className="text-xs text-muted-foreground">{project.stage}</p></div><span className="text-xs capitalize text-muted-foreground">{project.status.replaceAll("_"," ")}</span></div>)}
              {(projects ?? []).length===0 ? <p className="py-3 text-sm text-muted-foreground">No owned projects.</p> : null}
            </div>
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Opportunity listings</h2>
            <div className="mt-3 divide-y divide-border">
              {(opportunities ?? []).map((item) => <div key={item.id} className="flex flex-wrap justify-between gap-2 py-3"><div><p className="text-sm font-medium">{item.title}</p><p className="text-xs text-muted-foreground">{item.type}</p></div><span className="text-xs capitalize text-muted-foreground">{item.status}</span></div>)}
              {(opportunities ?? []).length===0 ? <p className="py-3 text-sm text-muted-foreground">No opportunity listings.</p> : null}
            </div>
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Professional verification history</h2>
            <div className="mt-3 divide-y divide-border">
              {(verifications ?? []).map((item) => <div key={item.id} className="py-3"><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-medium">{item.professional_category} · {item.country_of_registration}</p><span className="text-xs capitalize text-muted-foreground">{item.status.replaceAll("_"," ")}</span></div><p className="mt-1 text-xs text-muted-foreground">Submitted {new Date(item.submitted_at).toLocaleDateString()}{item.review_reason ? ` · ${item.review_reason}` : ""}</p></div>)}
              {(verifications ?? []).length===0 ? <p className="py-3 text-sm text-muted-foreground">No professional verification submissions.</p> : null}
            </div>
          </CardContent></Card>
        </div>

        <div className="space-y-4">
          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Account controls</h2>
            <p className="mt-2 text-sm">Current status: <strong>{profile.account_status}</strong></p>
            {canManageAccount ? <div className="mt-4"><UserAccountStatusForm userId={profile.id} accountStatus={profile.account_status} /></div> : <p className="mt-3 text-xs text-muted-foreground">Your role cannot change this account&apos;s status.</p>}
            {canManageAccount ? <div className="mt-5 border-t border-border pt-4"><h3 className="mb-2 text-sm font-medium">Session management</h3><UserSessionRevocationForm userId={profile.id} /></div> : null}
          </CardContent></Card>
          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Administrative roles</h2>
            <div className="my-3 flex flex-wrap gap-1">{assigned.length ? assigned.map((role) => <span key={role.role_key} className="border border-border px-2 py-1 text-xs">{role.name}</span>) : <span className="text-xs text-muted-foreground">No administrative roles</span>}</div>
            <AdminRoleControls userId={profile.id} currentUserId={user.id} currentRoles={assigned} availableRoles={availableRoles} canManageRoles={canManageRoles} actorLevel={actorLevel} isSuperAdmin={isSuperAdmin} />
          </CardContent></Card>
        </div>
      </div>
    </div>
  );
}
