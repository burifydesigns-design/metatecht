"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminPermission } from "@/lib/admin/auth";
import { createClient } from "@/lib/supabase/server";

function field(formData: FormData, name: string) {
  const value = formData.get(name);
  if (typeof value !== "string" || !value.trim()) throw new Error(`Missing required field: ${name}`);
  return value.trim();
}

const SUPPORT_ATTACHMENT_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);
const MAX_SUPPORT_ATTACHMENTS = 5;
const MAX_SUPPORT_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const MAX_SUPPORT_TOTAL_BYTES = 20 * 1024 * 1024;

function getSupportAttachmentFiles(formData: FormData) {
  const files = formData.getAll("attachments").filter((value): value is File => value instanceof File && value.size > 0);
  if (files.length > MAX_SUPPORT_ATTACHMENTS) throw new Error("Attach no more than five files.");
  let total = 0;
  for (const file of files) {
    if (file.size > MAX_SUPPORT_ATTACHMENT_BYTES) throw new Error(`${file.name} exceeds the 10 MB per-file limit.`);
    if (!SUPPORT_ATTACHMENT_MIME_TYPES.has(file.type)) throw new Error(`${file.name} has an unsupported file type.`);
    total += file.size;
  }
  if (total > MAX_SUPPORT_TOTAL_BYTES) throw new Error("Attachments must total no more than 20 MB.");
  return files;
}

async function uploadSupportAttachments(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ticketId: string,
  userId: string,
  files: File[],
) {
  const paths: string[] = [];
  for (const file of files) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120);
    const path = `${ticketId}/${userId}/${crypto.randomUUID()}-${safeName}`;
    const { error } = await supabase.storage.from("support-ticket-attachments").upload(path, file, {
      upsert: false,
      contentType: file.type,
    });
    if (error) {
      if (paths.length) await supabase.storage.from("support-ticket-attachments").remove(paths);
      throw new Error(error.message);
    }
    paths.push(path);
  }
  return paths;
}

async function removeSupportAttachments(
  supabase: Awaited<ReturnType<typeof createClient>>,
  paths: string[],
) {
  if (paths.length) await supabase.storage.from("support-ticket-attachments").remove(paths);
}

export async function createSupportTicketAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/app/support");

  const subject = field(formData, "subject");
  const description = field(formData, "description");
  const category = field(formData, "category");
  const files = getSupportAttachmentFiles(formData);

  const { data: ticket, error } = await supabase.from("support_tickets")
    .insert({ created_by: user.id, subject, description, category })
    .select("id")
    .single();
  if (error || !ticket) throw new Error(error?.message ?? "Could not create support ticket.");

  let attachmentPaths: string[] = [];
  let attachmentError = false;
  try {
    attachmentPaths = await uploadSupportAttachments(supabase, ticket.id, user.id, files);
  } catch {
    attachmentError = files.length > 0;
  }

  const { error: messageError } = await supabase.from("support_ticket_messages").insert({
    ticket_id: ticket.id,
    sender_id: user.id,
    body: description,
    is_internal: false,
    attachment_paths: attachmentPaths,
  });
  if (messageError) {
    await removeSupportAttachments(supabase, attachmentPaths);
    throw new Error(messageError.message);
  }

  revalidatePath("/app/support");
  redirect(`/app/support?created=${ticket.id}${attachmentError ? "&attachmentError=1" : ""}`);
}

export async function sendSupportTicketMessageAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/app/support");

  const ticketId = field(formData, "ticketId");
  const body = field(formData, "body");
  const isInternal = formData.get("isInternal") === "true";
  const files = getSupportAttachmentFiles(formData);
  if (isInternal) await requireAdminPermission("admin.support.manage");

  const attachmentPaths = await uploadSupportAttachments(supabase, ticketId, user.id, files);
  const { error } = await supabase.from("support_ticket_messages").insert({
    ticket_id: ticketId,
    sender_id: user.id,
    body,
    is_internal: isInternal,
    attachment_paths: attachmentPaths,
  });
  if (error) {
    await removeSupportAttachments(supabase, attachmentPaths);
    throw new Error(error.message);
  }

  revalidatePath("/app/support");
  revalidatePath("/admin/support");
  revalidatePath(`/admin/support/${ticketId}`);
}

export async function updateSupportTicketAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.support.manage");
  const ticketId = field(formData, "ticketId");
  const status = field(formData, "status");
  const priority = field(formData, "priority");
  const assignedTo = String(formData.get("assignedTo") ?? "").trim() || null;
  const reason = field(formData, "reason");
  const { error } = await supabase.rpc("update_support_ticket", {
    ticket_id: ticketId,
    status,
    priority,
    assigned_to: assignedTo,
    reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/support");
  revalidatePath(`/admin/support/${ticketId}`);
  revalidatePath("/app/support");
}

export async function submitSupportTicketFeedbackAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/app/support");
  const ticketId = field(formData, "ticketId");
  const rating = Number(field(formData, "rating"));
  const comment = String(formData.get("comment") ?? "").trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error("Choose a rating from one to five.");
  const { error } = await supabase.rpc("submit_support_ticket_feedback", {
    ticket_id: ticketId, rating, comment,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/app/support");
  revalidatePath(`/admin/support/${ticketId}`);
}
