import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

function csvCell(value: unknown) {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
function intersect(current: Set<string> | null, values: string[]) {
  const next = new Set(values);
  return current === null ? next : new Set([...current].filter((value) => next.has(value)));
}

export async function POST(request: NextRequest) {
  try {
    const { supabase } = await requireAdminPermission("admin.users.export");
    const form = await request.formData();
    const reason = String(form.get("reason") ?? "").trim();
    if (reason.length < 10) return NextResponse.json({ error: "Provide an export reason of at least 10 characters." }, { status: 400 });

    const q = String(form.get("q") ?? "").trim().replace(/[%,()]/g, "");
    const country = String(form.get("country") ?? "").trim().replace(/[%,()]/g, "");
    const category = String(form.get("category") ?? "").trim().replace(/[%,()]/g, "");
    const accountType = String(form.get("accountType") ?? "").trim();
    const status = String(form.get("status") ?? "").trim();
    const verificationStatus = String(form.get("verificationStatus") ?? "").trim();
    const roleKey = String(form.get("roleKey") ?? "").trim();
    const organization = String(form.get("organization") ?? "").trim().replace(/[%,()]/g, "");
    const admin = createAdminClient();
    let constrainedIds: Set<string> | null = null;

    if (organization) {
      const { data: orgs } = await admin.from("organizations").select("id,owner_id").ilike("name", `%${organization}%`).limit(100);
      const orgIds = (orgs ?? []).map((item) => item.id);
      const { data: memberships } = orgIds.length ? await admin.from("organization_members").select("user_id").in("organization_id", orgIds) : { data: [] };
      constrainedIds = intersect(constrainedIds, [...(orgs ?? []).map((item) => item.owner_id), ...(memberships ?? []).map((item) => item.user_id)]);
    }
    if (verificationStatus) {
      const [{ data: professional }, { data: organisations }] = await Promise.all([
        admin.from("professional_verifications").select("user_id").eq("status", verificationStatus).limit(5000),
        admin.from("organization_verifications").select("submitted_by").eq("status", verificationStatus).limit(5000),
      ]);
      constrainedIds = intersect(constrainedIds, [...(professional ?? []).map((item) => item.user_id), ...(organisations ?? []).map((item) => item.submitted_by)]);
    }
    if (roleKey) {
      const { data: role } = await admin.from("admin_roles").select("id").eq("role_key", roleKey).maybeSingle();
      const { data: assignments } = role ? await admin.from("admin_user_roles").select("user_id").eq("role_id", role.id).limit(5000) : { data: [] };
      constrainedIds = intersect(constrainedIds, (assignments ?? []).map((item) => item.user_id));
    }

    let query = admin.from("profiles")
      .select("id,full_name,display_name,contact_email,country,account_type,account_status,created_at", { count: "exact" })
      .order("created_at", { ascending: false }).range(0, 4999);
    if (q) {
      if (/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(q)) query = query.eq("id", q);
      else query = query.or(`full_name.ilike.%${q}%,display_name.ilike.%${q}%,contact_email.ilike.%${q}%`);
    }
    if (country) query = query.ilike("country", `%${country}%`);
    if (category) query = query.ilike("discipline", `%${category}%`);
    if (accountType) query = query.eq("account_type", accountType);
    if (status) query = query.eq("account_status", status);
    if (constrainedIds !== null) query = query.in("id", [...constrainedIds]);

    const { data: profiles, count, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if ((count ?? 0) > 5000) return NextResponse.json({ error: "Export is limited to 5,000 accounts. Narrow the filters and retry." }, { status: 413 });

    const ids = (profiles ?? []).map((profile) => profile.id);
    const { data: roles } = ids.length
      ? await admin.from("admin_user_roles").select("user_id,role:admin_roles(role_key)").in("user_id", ids)
      : { data: [] };
    const rolesByUser = new Map<string, string[]>();
    for (const row of roles ?? []) {
      const role = row.role as unknown as { role_key: string } | null;
      if (role) rolesByUser.set(row.user_id, [...(rolesByUser.get(row.user_id) ?? []), role.role_key]);
    }

    const headers = ["user_id","name","email","country","account_type","account_status","created_at","admin_roles"];
    const rows = (profiles ?? []).map((profile) => [
      profile.id, profile.full_name || profile.display_name, profile.contact_email,
      profile.country, profile.account_type, profile.account_status, profile.created_at,
      (rolesByUser.get(profile.id) ?? []).join("|"),
    ]);
    const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
    const { error: auditError } = await supabase.rpc("record_user_export", {
      row_count: rows.length,
      reason,
    });
    if (auditError) return NextResponse.json({ error: "Export completed but audit logging failed. Contact the platform owner." }, { status: 500 });

    const date = new Date().toISOString().slice(0, 10);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="metatecht-users-${date}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Export failed." }, { status: 500 });
  }
}
