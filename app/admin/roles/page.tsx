import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { CreateAdminRoleForm, DeleteAdminRoleForm, EditAdminRoleForm } from "@/components/admin/role-management-forms";
import { requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { canEditCustomRole, getHighestActiveAuthority, type RoleAuthority } from "@/lib/admin/role-policy";

type Permission = { permission_key: string; description: string };
type Role = {
  id: string; role_key: string; name: string; description: string; authority_level: number;
  is_system: boolean; is_active: boolean;
  admin_role_permissions: { permission: { permission_key: string }[] | null }[];
};

const protectedKeys = new Set(["admin.users.export","admin.roles.assign","admin.roles.manage","admin.security.read","admin.security.manage","admin.settings.read","admin.settings.manage","admin.audit.export","admin.roles.read","admin.finance.manage"]);

export default async function AdminRolesPage() {
  const { user, supabase } = await requireAdminPermission("admin.roles.read");
  const { data: permissionData } = await supabase.rpc("get_admin_permissions");
  const permissionSet = new Set(permissionData ?? []);
  const canManage = permissionSet.has("admin.roles.manage");
  const isSuperAdmin = permissionSet.has("admin.security.manage");
  const admin = createAdminClient();
  const [{ data: roles, error }, { data: permissions }, { data: assignments }, { data: actorRows }] = await Promise.all([
    admin.from("admin_roles").select("id,role_key,name,description,authority_level,is_system,is_active,admin_role_permissions(permission:admin_permissions(permission_key))").order("authority_level",{ascending:false}),
    admin.from("admin_permissions").select("permission_key,description").order("permission_key"),
    admin.from("admin_user_roles").select("role_id"),
    admin.from("admin_user_roles").select("role:admin_roles(authority_level,is_active)").eq("user_id",user.id),
  ]);
  const actorRoles = (actorRows??[]).map((row)=>row.role as unknown as RoleAuthority|null).filter((role):role is RoleAuthority=>Boolean(role));
  const actorLevel = getHighestActiveAuthority(actorRoles);
  const counts = new Map<string,number>();
  for(const assignment of assignments??[]) counts.set(assignment.role_id,(counts.get(assignment.role_id)??0)+1);

  return (
    <div className="space-y-8">
      <SectionHeading eyebrow="Access governance" title="Roles and permissions" description="System roles are immutable. Custom roles can be created, edited, deactivated and deleted when unassigned. Database functions enforce authority limits and protected permissions." />
      {error?<p role="alert" className="text-sm text-destructive">{error.message}</p>:null}
      {canManage?<Card><CardContent className="p-5"><h2 className="mb-4 font-serif text-2xl">Create a custom role</h2><CreateAdminRoleForm permissions={(permissions??[]) as Permission[]} isSuperAdmin={isSuperAdmin} maxAuthority={actorLevel} /></CardContent></Card>:null}
      <div className="grid gap-3 lg:grid-cols-2">
        {((roles??[]) as unknown as Role[]).map((role)=>{
          const selected=(role.admin_role_permissions??[]).flatMap((entry)=>entry.permission?.map((item)=>item.permission_key)??[]).filter(Boolean) as string[];
          const containsProtected=selected.some((key)=>protectedKeys.has(key));
          const canEdit=canManage&&canEditCustomRole(actorRoles,role,containsProtected);
          const assignedCount=counts.get(role.id)??0;
          return (
            <Card key={role.id}><CardContent className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><h2 className="font-medium">{role.name}</h2><p className="mt-1 text-xs text-muted-foreground">{role.role_key} · {role.is_system?"System role":"Custom role"}</p></div>
                <div className="text-right"><p className="text-xs">Authority {role.authority_level}/100</p><p className={role.is_active?"text-xs text-muted-foreground":"text-xs text-destructive"}>{role.is_active?"Active":"Inactive"}</p></div>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{role.description}</p>
              <p className="mt-3 text-xs text-muted-foreground">{assignedCount} assigned account(s) · {selected.length} permission(s)</p>
              <details className="mt-3 text-xs"><summary className="cursor-pointer underline">View permission matrix</summary><ul className="mt-2 grid gap-1 sm:grid-cols-2">{selected.map((permission)=><li key={permission} className="text-muted-foreground">{permission}</li>)}</ul></details>
              {role.is_system?<p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">System role — immutable by design.</p>:null}
              {canEdit?<div className="mt-4 border-t border-border pt-4"><h3 className="mb-3 text-sm font-medium">Edit custom role</h3><EditAdminRoleForm role={role} permissions={(permissions??[]) as Permission[]} selected={selected} isSuperAdmin={isSuperAdmin} maxAuthority={actorLevel}/>{assignedCount===0?<DeleteAdminRoleForm roleId={role.id} roleName={role.name}/>:<p className="mt-3 text-xs text-muted-foreground">Deletion is available only after all users are reassigned. You can deactivate this role instead.</p>}</div>:null}
              {canManage&&!role.is_system&&!canEdit?<p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">This role contains protected permissions or has authority at/above yours; only the Super Administrator can edit it.</p>:null}
            </CardContent></Card>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">The last active Super Administrator cannot be demoted, removed, suspended or deactivated. Custom roles cannot grant protected security, settings, finance or role-governance permissions unless approved by the Super Administrator.</p>
    </div>
  );
}
