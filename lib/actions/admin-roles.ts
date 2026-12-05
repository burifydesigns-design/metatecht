"use server";

import { revalidatePath } from "next/cache";
import { requireAdminPermission } from "@/lib/admin/auth";

function value(formData: FormData, key: string) {
  const item = formData.get(key);
  if (typeof item !== "string" || !item.trim()) throw new Error(`Missing required field: ${key}`);
  return item.trim();
}
function permissions(formData: FormData) {
  return formData.getAll("permissionKeys").filter((item): item is string => typeof item === "string");
}

export async function createAdminRoleAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.roles.manage");
  const { error } = await supabase.rpc("create_admin_role", {
    role_key: value(formData,"roleKey"),
    name: value(formData,"name"),
    description: value(formData,"description"),
    authority_level: Number(value(formData,"authorityLevel")),
    permission_keys: permissions(formData),
    reason: value(formData,"reason"),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/roles");
}

export async function updateAdminRoleAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.roles.manage");
  const { error } = await supabase.rpc("update_admin_role", {
    role_id: value(formData,"roleId"),
    name: value(formData,"name"),
    description: value(formData,"description"),
    authority_level: Number(value(formData,"authorityLevel")),
    permission_keys: permissions(formData),
    is_active: formData.get("isActive") === "true",
    reason: value(formData,"reason"),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/roles");
  revalidatePath("/admin/users");
}

export async function deleteAdminRoleAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.roles.manage");
  const { error } = await supabase.rpc("delete_admin_role", {
    role_id: value(formData,"roleId"),
    reason: value(formData,"reason"),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/roles");
}
