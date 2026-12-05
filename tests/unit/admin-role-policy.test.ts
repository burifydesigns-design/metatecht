import { describe, expect, it } from "vitest";
import {
  canEditCustomRole,
  canGrantRole,
  canManageTargetAccount,
  getHighestActiveAuthority,
  isPlatformSuperAdmin,
  type RoleAuthority,
} from "@/lib/admin/role-policy";

const systemAdmin: RoleAuthority = { role_key: "platform_admin", authority_level: 80, is_active: true };
const superAdmin: RoleAuthority = { role_key: "platform_super_admin", authority_level: 100, is_active: true };
const operationsAdmin: RoleAuthority = { role_key: "operations_admin", authority_level: 65, is_active: true };
const inactiveSuperAdmin: RoleAuthority = { role_key: "platform_super_admin", authority_level: 100, is_active: false };

describe("administrative role authority policy", () => {
  it("uses only active role assignments to calculate authority", () => {
    expect(getHighestActiveAuthority([operationsAdmin, inactiveSuperAdmin])).toBe(65);
    expect(isPlatformSuperAdmin([inactiveSuperAdmin])).toBe(false);
  });

  it("allows a system administrator to grant only lower-authority roles", () => {
    expect(canGrantRole([systemAdmin], operationsAdmin)).toBe(true);
    expect(canGrantRole([systemAdmin], systemAdmin)).toBe(false);
    expect(canGrantRole([systemAdmin], superAdmin)).toBe(false);
  });

  it("allows a super administrator to grant a lower custom role", () => {
    expect(canGrantRole([superAdmin], { role_key: "regional_admin", authority_level: 99, is_active: true })).toBe(true);
  });

  it("prevents self-management even for a super administrator", () => {
    expect(canManageTargetAccount([superAdmin], [], true)).toBe(false);
  });

  it("allows lower-level account management but protects equal and higher roles", () => {
    expect(canManageTargetAccount([systemAdmin], [], false)).toBe(true);
    expect(canManageTargetAccount([systemAdmin], [operationsAdmin], false)).toBe(true);
    expect(canManageTargetAccount([systemAdmin], [systemAdmin], false)).toBe(false);
    expect(canManageTargetAccount([systemAdmin], [superAdmin], false)).toBe(false);
  });

  it("allows custom role editing only within authority and protected-permission limits", () => {
    const customRole = { role_key: "regional_admin", authority_level: 60, is_active: true, is_system: false };
    expect(canEditCustomRole([systemAdmin], customRole, false)).toBe(true);
    expect(canEditCustomRole([systemAdmin], customRole, true)).toBe(false);
    expect(canEditCustomRole([systemAdmin], { ...customRole, authority_level: 80 }, false)).toBe(false);
    expect(canEditCustomRole([superAdmin], customRole, true)).toBe(true);
    expect(canEditCustomRole([superAdmin], { ...customRole, is_system: true }, false)).toBe(false);
  });

  it("allows an authorised administrator to reactivate a lower custom role", () => {
    expect(canEditCustomRole([systemAdmin], {
      role_key: "regional_admin",
      authority_level: 60,
      is_active: false,
      is_system: false,
    }, false)).toBe(true);
  });
});
