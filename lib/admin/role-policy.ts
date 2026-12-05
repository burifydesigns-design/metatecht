export type RoleAuthority = {
  role_key: string;
  authority_level: number;
  is_active?: boolean;
};

export function getHighestActiveAuthority(roles: RoleAuthority[]): number {
  return Math.max(0, ...roles.filter((role) => role.is_active !== false).map((role) => role.authority_level));
}

export function isPlatformSuperAdmin(roles: RoleAuthority[]): boolean {
  return roles.some((role) => role.is_active !== false && role.role_key === "platform_super_admin");
}

export function canManageTargetAccount(
  actorRoles: RoleAuthority[],
  targetRoles: RoleAuthority[],
  isSelf: boolean,
): boolean {
  if (isSelf) return false;
  if (isPlatformSuperAdmin(actorRoles)) return true;
  return getHighestActiveAuthority(targetRoles) < getHighestActiveAuthority(actorRoles);
}

export function canGrantRole(actorRoles: RoleAuthority[], targetRole: RoleAuthority): boolean {
  if (targetRole.is_active === false) return false;
  if (isPlatformSuperAdmin(actorRoles)) return true;
  return targetRole.authority_level < getHighestActiveAuthority(actorRoles);
}

export function canEditCustomRole(
  actorRoles: RoleAuthority[],
  targetRole: RoleAuthority & { is_system: boolean },
  containsProtectedPermission: boolean,
): boolean {
  if (targetRole.is_system) return false;
  if (isPlatformSuperAdmin(actorRoles)) return true;
  return !containsProtectedPermission && targetRole.authority_level < getHighestActiveAuthority(actorRoles);
}
