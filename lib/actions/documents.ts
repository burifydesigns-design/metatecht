"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function uploadProjectDocumentAction(projectId: string, formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };
  const file = formData.get("file") as File | null;
  const title = String(formData.get("title") || file?.name || "Untitled").trim();
  if (!file || !file.size) return { error: "File is required" };
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${projectId}/${Date.now()}-${safeName}`;
  const { error: upErr } = await supabase.storage.from("project-documents").upload(path, file, { upsert: false, contentType: file.type || undefined });
  if (upErr) return { error: upErr.message };
  const { data: doc, error: docErr } = await supabase.from("documents").insert({
    project_id: projectId, title, category: String(formData.get("category")||"") || null, status: "draft", created_by: user.id
  }).select("id").single();
  if (docErr) return { error: docErr.message };
  const { data: ver, error: verErr } = await supabase.from("document_versions").insert({
    document_id: doc.id, version_number: 1, file_path: path, file_name: file.name, file_size: file.size, content_type: file.type || null, uploaded_by: user.id, notes: String(formData.get("notes")||"") || null
  }).select("id").single();
  if (verErr) return { error: verErr.message };
  await supabase.from("documents").update({ current_version_id: ver.id }).eq("id", doc.id);
  await supabase.from("activity_logs").insert({ actor_id: user.id, project_id: projectId, action: "document.uploaded", entity_type: "document", entity_id: doc.id, metadata: { title } });
  revalidatePath(`/app/projects/${projectId}`);
  revalidatePath("/app/documents");
  return { success: "Document uploaded" };
}

export async function getDocumentDownloadUrlAction(filePath: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };
  const { data, error } = await supabase.storage.from("project-documents").createSignedUrl(filePath, 60);
  if (error) return { error: error.message };
  return { url: data.signedUrl };
}
