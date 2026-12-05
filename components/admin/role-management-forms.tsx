"use client";

import { createAdminRoleAction, updateAdminRoleAction, deleteAdminRoleAction } from "@/lib/actions/admin-roles";

type Permission = { permission_key: string; description: string };
const protectedKeys = new Set(["admin.users.export","admin.roles.assign","admin.roles.manage","admin.security.read","admin.security.manage","admin.settings.read","admin.settings.manage","admin.audit.export","admin.roles.read","admin.finance.manage"]);

function PermissionChecklist({ permissions, selected = [], isSuperAdmin }: { permissions: Permission[]; selected?: string[]; isSuperAdmin: boolean }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {permissions.map((permission) => {
        const protectedPermission = protectedKeys.has(permission.permission_key);
        return (
          <label key={permission.permission_key} className="flex items-start gap-2 text-xs">
            <input
              type="checkbox"
              name="permissionKeys"
              value={permission.permission_key}
              defaultChecked={selected.includes(permission.permission_key)}
              disabled={protectedPermission && !isSuperAdmin}
              className="mt-0.5"
            />
            <span><strong className="font-medium">{permission.permission_key}</strong><span className="mt-0.5 block text-muted-foreground">{permission.description}{protectedPermission && !isSuperAdmin ? " · Super Admin only" : ""}</span></span>
          </label>
        );
      })}
    </div>
  );
}

export function CreateAdminRoleForm({ permissions, isSuperAdmin, maxAuthority }: { permissions: Permission[]; isSuperAdmin: boolean; maxAuthority: number }) {
  return (
    <form action={createAdminRoleAction} className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs">Role key<input name="roleKey" required pattern="[a-z][a-z0-9_]{2,49}" placeholder="regional_operations" className="h-9 border border-input bg-background px-2" /></label>
        <label className="grid gap-1 text-xs">Display name<input name="name" minLength={3} required className="h-9 border border-input bg-background px-2" /></label>
      </div>
      <label className="grid gap-1 text-xs">Description<input name="description" minLength={10} required className="h-9 border border-input bg-background px-2" /></label>
      <label className="grid gap-1 text-xs">Authority level (must be below {maxAuthority})<input name="authorityLevel" type="number" min={1} max={Math.max(1,maxAuthority-1)} defaultValue={Math.max(1,maxAuthority-10)} required className="h-9 border border-input bg-background px-2" /></label>
      <div className="border-t border-border pt-3"><p className="mb-3 text-xs font-medium uppercase tracking-wide">Permission matrix</p><PermissionChecklist permissions={permissions} isSuperAdmin={isSuperAdmin} /></div>
      <label className="grid gap-1 text-xs">Reason for creating this role<input name="reason" minLength={10} required className="h-9 border border-input bg-background px-2" /></label>
      <button type="submit" className="h-10 justify-self-start border border-border px-4 text-sm font-medium hover:bg-muted">Create custom role</button>
    </form>
  );
}

export function EditAdminRoleForm({
  role, permissions, selected, isSuperAdmin, maxAuthority,
}: {
  role: { id: string; name: string; description: string; authority_level: number; is_active: boolean };
  permissions: Permission[];
  selected: string[];
  isSuperAdmin: boolean;
  maxAuthority: number;
}) {
  return (
    <form action={updateAdminRoleAction} onSubmit={(event) => {
      if (!window.confirm(`Save changes to role ${role.name}?`)) event.preventDefault();
    }} className="grid gap-3">
      <input type="hidden" name="roleId" value={role.id} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs">Display name<input name="name" defaultValue={role.name} minLength={3} required className="h-9 border border-input bg-background px-2" /></label>
        <label className="grid gap-1 text-xs">Authority level<input name="authorityLevel" type="number" min={1} max={Math.max(1,maxAuthority-1)} defaultValue={role.authority_level} required className="h-9 border border-input bg-background px-2" /></label>
      </div>
      <label className="grid gap-1 text-xs">Description<input name="description" defaultValue={role.description} minLength={10} required className="h-9 border border-input bg-background px-2" /></label>
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="isActive" value="true" defaultChecked={role.is_active} /> Role active</label>
      <div className="border-t border-border pt-3"><p className="mb-3 text-xs font-medium uppercase tracking-wide">Permission matrix</p><PermissionChecklist permissions={permissions} selected={selected} isSuperAdmin={isSuperAdmin} /></div>
      <label className="grid gap-1 text-xs">Reason for changes<input name="reason" minLength={10} required className="h-9 border border-input bg-background px-2" /></label>
      <button type="submit" className="h-9 justify-self-start border border-border px-3 text-xs font-medium hover:bg-muted">Save role changes</button>
    </form>
  );
}

export function DeleteAdminRoleForm({ roleId, roleName }: { roleId: string; roleName: string }) {
  return (
    <form action={deleteAdminRoleAction} onSubmit={(event) => {
      if (!window.confirm(`Permanently delete the unassigned custom role ${roleName}?`)) event.preventDefault();
    }} className="mt-3 flex flex-wrap gap-2">
      <input type="hidden" name="roleId" value={roleId} />
      <input name="reason" minLength={10} required placeholder="Deletion reason (10+ characters)" className="h-9 min-w-0 flex-1 border border-input bg-background px-2 text-xs" />
      <button type="submit" className="h-9 border border-destructive/50 px-3 text-xs text-destructive">Delete role</button>
    </form>
  );
}
