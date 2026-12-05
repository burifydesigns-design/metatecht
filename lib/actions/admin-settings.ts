"use server";

import { revalidatePath } from "next/cache";
import { requireAdminPermission } from "@/lib/admin/auth";

function required(formData: FormData, key: string) {
  const value = formData.get(key);
  if (typeof value !== "string" || !value.trim()) throw new Error(`Missing required field: ${key}`);
  return value.trim();
}
function csv(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.split(",").map((item) => item.trim()).filter(Boolean) : [];
}

export async function updateSystemSettingAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.settings.manage");
  const settingKey = required(formData, "settingKey");
  const reason = required(formData, "reason");
  let value: unknown;
  try { value = JSON.parse(required(formData, "value")); }
  catch { throw new Error("Setting value must be valid JSON."); }

  const { error } = await supabase.rpc("update_system_setting", {
    setting_key: settingKey, value, reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/settings");
}

export async function upsertVerificationRequirementAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.settings.manage");
  const countryCode = required(formData, "countryCode").toUpperCase();
  const category = required(formData, "category");
  const reason = required(formData, "reason");
  const requiredFields = csv(formData, "requiredFields");
  const requiredDocuments = csv(formData, "requiredDocuments");
  const expiryRequired = formData.get("expiryRequired") === "true";
  const isActive = formData.get("isActive") === "true";

  const { error } = await supabase.rpc("upsert_verification_requirement", {
    country_code: countryCode,
    category,
    required_fields: requiredFields,
    required_documents: requiredDocuments,
    expiry_required: expiryRequired,
    is_active: isActive,
    reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/settings");
}

export async function saveAdminReportAction(formData: FormData) {
  const { user, supabase } = await requireAdminPermission("admin.analytics.read");
  const name = required(formData, "name");
  const reportType = required(formData, "reportType");
  const filtersText = formData.get("filters");
  let filters: unknown = {};
  if (typeof filtersText === "string" && filtersText.trim()) {
    try { filters = JSON.parse(filtersText); }
    catch { throw new Error("Report filters must be valid JSON."); }
  }
  const { error } = await supabase.from("admin_saved_reports").insert({
    created_by: user.id, name, report_type: reportType, filters,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/analytics");
}
