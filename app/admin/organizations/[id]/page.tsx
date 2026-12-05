import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { OrganizationSuspensionForm } from "@/components/admin/organization-suspension-form";
import { AddOrganizationMemberForm, OrganizationMemberRoleForm, OrganizationOwnershipTransferForm, RemoveOrganizationMemberForm } from "@/components/admin/organization-member-controls";
import { hasAdminPermission, requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

type Person = { id: string; full_name: string | null; contact_email: string | null };

export default async function AdminOrganizationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPermission("admin.organizations.read");
  const { id } = await params;
  const canManage = await hasAdminPermission("admin.organizations.manage");
  const admin = createAdminClient();
  const [{ data: organization }, { data: members }, { data: people }, { data: projects }, { data: verifications }, { data: ownershipHistory }, { data: invitations }] = await Promise.all([
    admin.from("organizations").select("*").eq("id", id).maybeSingle(),
    admin.from("organization_members").select("user_id,role,joined_at,profile:profiles(id,full_name,contact_email,professional_title,country)").eq("organization_id", id).order("joined_at"),
    canManage ? admin.from("profiles").select("id,full_name,contact_email").order("full_name").limit(250) : Promise.resolve({ data: [] }),
    admin.from("projects").select("id,title,status,stage,owner_id,created_at,updated_at").eq("organization_id", id).order("updated_at", { ascending: false }).limit(100),
    admin.from("organization_verifications").select("id,status,registration_number,regulatory_body,country_of_registration,review_reason,submitted_at").eq("organization_id", id).order("submitted_at", { ascending: false }).limit(50),
    admin.from("organization_ownership_changes").select("id,previous_owner_id,new_owner_id,actor_id,reason,created_at").eq("organization_id", id).order("created_at", { ascending: false }).limit(50),
    admin.from("organization_invitations").select("id,email,role,status,expires_at,created_at").eq("organization_id", id).order("created_at", { ascending: false }).limit(50),
  ]);
  if (!organization) notFound();

  const personOptions = (people ?? []) as Person[];

  return (
    <div className="space-y-6">
      <Link href="/admin/organizations" className="text-sm underline">Back to organisations</Link>
      <SectionHeading eyebrow="Organisation record" title={organization.name} description={[organization.category,organization.city,organization.country].filter(Boolean).join(" · ") || "Organisation profile and governance record"} />
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Organisation profile</h2>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                ["Organisation ID",organization.id],["Owner ID",organization.owner_id],["Category",organization.category],
                ["Country",organization.country],["City",organization.city],["Website",organization.website],
                ["Contact email",organization.contact_email],["Company size",organization.company_size],
                ["Created",new Date(organization.created_at).toLocaleString()],
              ].map(([label,value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-all text-sm">{value || "Not supplied"}</dd></div>)}
            </dl>
            {organization.description ? <p className="mt-4 whitespace-pre-wrap text-sm text-muted-foreground">{organization.description}</p> : null}
            <p className={organization.is_suspended ? "mt-4 text-sm text-destructive" : "mt-4 text-sm"}>Status: {organization.is_suspended ? "Suspended" : "Active"}</p>
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Members and administrators</h2>
            <div className="mt-3 divide-y divide-border">
              {(members ?? []).map((member) => {
                const profile = member.profile as unknown as Person & { professional_title?: string | null; country?: string | null } | null;
                return (
                  <div key={member.user_id} className="grid gap-3 py-4 lg:grid-cols-[1fr_250px]">
                    <div><p className="text-sm font-medium">{profile?.full_name || profile?.contact_email || member.user_id}</p><p className="break-all text-xs text-muted-foreground">{profile?.contact_email || member.user_id}</p><p className="mt-1 text-xs text-muted-foreground">{profile?.professional_title || "Professional title not supplied"} · {member.role} · Joined {new Date(member.joined_at).toLocaleDateString()}</p><Link href={`/admin/users/${member.user_id}`} className="mt-1 inline-block text-xs underline">View user account</Link></div>
                    {canManage && member.user_id !== organization.owner_id ? <div className="space-y-3"><OrganizationMemberRoleForm organizationId={id} userId={member.user_id} currentRole={member.role} /><RemoveOrganizationMemberForm organizationId={id} userId={member.user_id} /></div> : null}
                    {member.user_id === organization.owner_id ? <p className="text-xs font-medium">Current owner — transfer ownership before changing this role.</p> : null}
                  </div>
                );
              })}
              {(members ?? []).length===0 ? <p className="py-3 text-sm text-muted-foreground">No member records. The owner is recorded on the organisation profile.</p> : null}
            </div>
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Organisation projects</h2>
            <div className="mt-3 divide-y divide-border">
              {(projects ?? []).map((project) => <div key={project.id} className="flex flex-wrap justify-between gap-2 py-3"><div><p className="text-sm font-medium">{project.title}</p><p className="text-xs text-muted-foreground">{project.stage} · Owner {project.owner_id}</p></div><span className="text-xs capitalize text-muted-foreground">{project.status.replaceAll("_"," ")}</span></div>)}
              {(projects ?? []).length===0 ? <p className="py-3 text-sm text-muted-foreground">No projects linked to this organisation.</p> : null}
            </div>
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Verification history</h2>
            <div className="mt-3 divide-y divide-border">
              {(verifications ?? []).map((item) => <div key={item.id} className="py-3"><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-medium">{item.country_of_registration} · {item.registration_number || "Registration number not supplied"}</p><span className="text-xs capitalize text-muted-foreground">{item.status.replaceAll("_"," ")}</span></div><p className="mt-1 text-xs text-muted-foreground">{item.regulatory_body || "Regulatory body not supplied"} · {new Date(item.submitted_at).toLocaleDateString()}</p>{item.review_reason ? <p className="mt-1 text-xs text-muted-foreground">{item.review_reason}</p> : null}</div>)}
              {(verifications ?? []).length===0 ? <p className="py-3 text-sm text-muted-foreground">No organisation verification submissions.</p> : null}
            </div>
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Invitations</h2>
            <div className="mt-3 divide-y divide-border">
              {(invitations ?? []).map((invite) => <div key={invite.id} className="flex flex-wrap justify-between gap-2 py-3"><div><p className="text-sm">{invite.email}</p><p className="text-xs text-muted-foreground">{invite.role} · Expires {new Date(invite.expires_at).toLocaleDateString()}</p></div><span className="text-xs capitalize text-muted-foreground">{invite.status}</span></div>)}
              {(invitations ?? []).length===0 ? <p className="py-3 text-sm text-muted-foreground">No invitations recorded.</p> : null}
            </div>
          </CardContent></Card>

          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Ownership history</h2>
            <div className="mt-3 divide-y divide-border">
              {(ownershipHistory ?? []).map((change) => <div key={change.id} className="py-3"><p className="text-xs text-muted-foreground">{new Date(change.created_at).toLocaleString()} · Actor {change.actor_id || "unknown"}</p><p className="mt-1 break-all text-xs">Previous: {change.previous_owner_id}</p><p className="break-all text-xs">New: {change.new_owner_id}</p><p className="mt-1 text-sm text-muted-foreground">{change.reason}</p></div>)}
              {(ownershipHistory ?? []).length===0 ? <p className="py-3 text-sm text-muted-foreground">No ownership transfers recorded.</p> : null}
            </div>
          </CardContent></Card>
        </div>

        <div className="space-y-4">
          {canManage ? <Card><CardContent className="p-5"><h2 className="font-serif text-2xl">Organisation controls</h2><div className="mt-4"><OrganizationSuspensionForm organizationId={id} suspended={organization.is_suspended} /></div><div className="mt-5 border-t border-border pt-4"><h3 className="mb-3 text-sm font-medium">Add member</h3><AddOrganizationMemberForm organizationId={id} people={personOptions} existingIds={(members ?? []).map((member) => member.user_id)} /></div><div className="mt-5 border-t border-border pt-4"><h3 className="mb-3 text-sm font-medium">Transfer ownership</h3><OrganizationOwnershipTransferForm organizationId={id} currentOwnerId={organization.owner_id} people={personOptions} /></div></CardContent></Card> : null}
        </div>
      </div>
    </div>
  );
}
