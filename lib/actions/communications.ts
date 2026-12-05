"use server";

import { revalidatePath } from "next/cache";
import { requireAdminPermission } from "@/lib/admin/auth";

function textField(formData: FormData, key: string) {
  const value = formData.get(key);
  if (typeof value !== "string" || !value.trim()) throw new Error(`Missing required field: ${key}`);
  return value.trim();
}

function csvValues(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return [];
  return value.split(",").map((part) => part.trim()).filter(Boolean).slice(0, 100);
}

export async function createAnnouncementAction(formData: FormData) {
  const { user, supabase } = await requireAdminPermission("admin.communication.manage");
  const title = textField(formData, "title");
  const body = textField(formData, "body");
  const countries = csvValues(formData.get("countries")).map((value) => value.toUpperCase());
  const accountTypes = csvValues(formData.get("accountTypes"));
  const professionalCategories = csvValues(formData.get("professionalCategories"));

  const { error } = await supabase.from("platform_announcements").insert({
    title,
    body,
    status: "draft",
    created_by: user.id,
    send_email: false,
    audience: {
      all: countries.length === 0 && accountTypes.length === 0 && professionalCategories.length === 0,
      ...(countries.length ? { countries } : {}),
      ...(accountTypes.length ? { account_types: accountTypes } : {}),
      ...(professionalCategories.length ? { professional_categories: professionalCategories } : {}),
    },
  });
  if (error) throw new Error(error.message);

  revalidatePath("/admin/communications");
}

export async function publishAnnouncementAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.communication.manage");
  const announcementId = textField(formData, "announcementId");
  const reason = textField(formData, "reason");
  const { error } = await supabase.rpc("publish_announcement", {
    announcement_id: announcementId,
    confirmed: true,
    reason,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/admin/communications");
  revalidatePath("/admin");
}

export async function updateAnnouncementAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.communication.manage");
  const announcementId = textField(formData, "announcementId");
  const title = textField(formData, "title");
  const body = textField(formData, "body");
  const reason = textField(formData, "reason");
  const countries = csvValues(formData.get("countries")).map((value) => value.toUpperCase());
  const accountTypes = csvValues(formData.get("accountTypes"));
  const professionalCategories = csvValues(formData.get("professionalCategories"));
  const audience = {
    all: countries.length === 0 && accountTypes.length === 0 && professionalCategories.length === 0,
    ...(countries.length ? { countries } : {}),
    ...(accountTypes.length ? { account_types: accountTypes } : {}),
    ...(professionalCategories.length ? { professional_categories: professionalCategories } : {}),
  };
  const { error } = await supabase.rpc("update_announcement_draft", {
    announcement_id: announcementId, title, body, audience, reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/communications");
}

export async function archiveAnnouncementAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.communication.manage");
  const announcementId = textField(formData, "announcementId");
  const reason = textField(formData, "reason");
  const { error } = await supabase.rpc("archive_announcement", {
    announcement_id: announcementId, reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/communications");
}
export async function scheduleAnnouncementAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.communication.manage");
  const announcementId = textField(formData, "announcementId");
  const scheduledAt = textField(formData, "scheduledAt");
  const reason = textField(formData, "reason");
  const timestamp = new Date(scheduledAt);
  if (Number.isNaN(timestamp.getTime())) throw new Error("Choose a valid publication date and time.");
  const { error } = await supabase.rpc("schedule_announcement", {
    announcement_id: announcementId,
    scheduled_at: timestamp.toISOString(),
    confirmed: true,
    reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/communications");
}

export async function unscheduleAnnouncementAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.communication.manage");
  const announcementId = textField(formData, "announcementId");
  const reason = textField(formData, "reason");
  const { error } = await supabase.rpc("unschedule_announcement", {
    announcement_id: announcementId,
    reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/communications");
}
