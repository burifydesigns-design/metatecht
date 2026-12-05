"use server";

import { revalidatePath } from "next/cache";
import { requireAdminPermission } from "@/lib/admin/auth";

function requiredValue(formData: FormData, key: string) {
  const value = formData.get(key);
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Missing required field: ${key}`);
  }
  return value.trim();
}

export async function setUserSuspensionAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.users.manage");
  const userId = requiredValue(formData, "userId");
  const reason = requiredValue(formData, "reason");
  const suspended = requiredValue(formData, "suspended") === "true";

  const { error } = await supabase.rpc("set_user_suspension", {
    target_user_id: userId,
    suspended,
    reason,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/admin");
  revalidatePath("/admin/users");
}

export async function assignAdminRoleAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.roles.assign");
  const targetUserId = requiredValue(formData, "userId");
  const roleKey = requiredValue(formData, "roleKey");
  const reason = requiredValue(formData, "reason");

  const { error } = await supabase.rpc("assign_admin_role", {
    target_user_id: targetUserId,
    role_key: roleKey,
    reason,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/admin/users");
  revalidatePath("/admin/roles");
}

export async function revokeAdminRoleAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.roles.assign");
  const targetUserId = requiredValue(formData, "userId");
  const roleKey = requiredValue(formData, "roleKey");
  const reason = requiredValue(formData, "reason");

  const { error } = await supabase.rpc("revoke_admin_role", {
    target_user_id: targetUserId,
    role_key: roleKey,
    reason,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/admin/users");
  revalidatePath("/admin/roles");
}

export async function reviewProfessionalVerificationAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.verifications.review");
  const verificationId = requiredValue(formData, "verificationId");
  const decision = requiredValue(formData, "decision");
  const reason = requiredValue(formData, "reason");
  const requestedDocuments = formData.get("requestedDocuments");

  const { error } = await supabase.rpc("review_professional_verification", {
    verification_id: verificationId,
    decision,
    reason,
    requested_documents:
      typeof requestedDocuments === "string" && requestedDocuments.trim()
        ? requestedDocuments.trim()
        : null,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/admin");
  revalidatePath("/admin/verifications");
}

export async function reviewOrganizationVerificationAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.verifications.review");
  const verificationId = requiredValue(formData, "verificationId");
  const decision = requiredValue(formData, "decision");
  const reason = requiredValue(formData, "reason");
  const requestedDocuments = formData.get("requestedDocuments");

  const { error } = await supabase.rpc("review_organization_verification", {
    verification_id: verificationId,
    decision,
    reason,
    requested_documents:
      typeof requestedDocuments === "string" && requestedDocuments.trim()
        ? requestedDocuments.trim()
        : null,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/admin");
  revalidatePath("/admin/verifications");
}

export async function reviewReportAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.moderation.manage");
  const reportId = requiredValue(formData, "reportId");
  const decision = requiredValue(formData, "decision");
  const reason = requiredValue(formData, "reason");

  const { error } = await supabase.rpc("review_report", {
    report_id: reportId,
    decision,
    reason,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/admin");
  revalidatePath("/admin/moderation");
}

export async function setOrganizationSuspensionAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.organizations.manage");
  const organizationId = requiredValue(formData, "organizationId");
  const suspended = requiredValue(formData, "suspended") === "true";
  const reason = requiredValue(formData, "reason");
  const { error } = await supabase.rpc("set_organization_suspension", {
    organization_id: organizationId, suspended, reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
  revalidatePath("/admin/organizations");
}

export async function setProjectStatusAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.projects.manage");
  const projectId = requiredValue(formData, "projectId");
  const status = requiredValue(formData, "status");
  const reason = requiredValue(formData, "reason");
  const { error } = await supabase.rpc("set_project_status", {
    project_id: projectId, status, reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
  revalidatePath("/admin/projects");
}

export async function transferProjectOwnershipAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.projects.manage");
  const projectId = requiredValue(formData, "projectId");
  const newOwnerId = requiredValue(formData, "newOwnerId");
  const reason = requiredValue(formData, "reason");
  const { error } = await supabase.rpc("transfer_project_ownership", {
    project_id: projectId, new_owner_id: newOwnerId, reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/projects");
}

export async function setOpportunityStatusAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.opportunities.manage");
  const opportunityId = requiredValue(formData, "opportunityId");
  const status = requiredValue(formData, "status");
  const reason = requiredValue(formData, "reason");
  const { error } = await supabase.rpc("set_opportunity_status", {
    opportunity_id: opportunityId, status, reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
  revalidatePath("/admin/opportunities");
}

export async function setUserAccountStatusAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.users.manage");
  const userId = requiredValue(formData, "userId");
  const status = requiredValue(formData, "status");
  const reason = requiredValue(formData, "reason");
  const { error } = await supabase.rpc("set_user_account_status", {
    target_user_id: userId,
    status,
    reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${userId}`);
}

export async function revokeUserSessionsAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.users.manage");
  const userId = requiredValue(formData, "userId");
  const reason = requiredValue(formData, "reason");
  const { error } = await supabase.rpc("record_user_session_revocation", {
    target_user_id: userId,
    reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/users/${userId}`);
}

export async function setOrganizationMemberRoleAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.organizations.manage");
  const organizationId = requiredValue(formData, "organizationId");
  const userId = requiredValue(formData, "userId");
  const role = requiredValue(formData, "role");
  const reason = requiredValue(formData, "reason");
  const { error } = await supabase.rpc("set_organization_member_role", {
    organization_id: organizationId, user_id: userId, role, reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/organizations/${organizationId}`);
}

export async function removeOrganizationMemberAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.organizations.manage");
  const organizationId = requiredValue(formData, "organizationId");
  const userId = requiredValue(formData, "userId");
  const reason = requiredValue(formData, "reason");
  const { error } = await supabase.rpc("remove_organization_member", {
    organization_id: organizationId, user_id: userId, reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/organizations/${organizationId}`);
}

export async function transferOrganizationOwnershipAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.organizations.manage");
  const organizationId = requiredValue(formData, "organizationId");
  const newOwnerId = requiredValue(formData, "newOwnerId");
  const reason = requiredValue(formData, "reason");
  const { error } = await supabase.rpc("transfer_organization_ownership", {
    organization_id: organizationId, new_owner_id: newOwnerId, reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/organizations");
  revalidatePath(`/admin/organizations/${organizationId}`);
}

export async function setOpportunityApplicationStatusAction(formData: FormData) {
  const { supabase } = await requireAdminPermission("admin.opportunities.manage");
  const applicationId = requiredValue(formData, "applicationId");
  const status = requiredValue(formData, "status");
  const reviewerNotes = String(formData.get("reviewerNotes") ?? "").trim();
  const reason = requiredValue(formData, "reason");
  const { error } = await supabase.rpc("set_opportunity_application_status", {
    application_id: applicationId, status, reviewer_notes: reviewerNotes, reason,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/opportunities");
}
