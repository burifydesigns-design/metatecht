import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

function cell(value: unknown) {
  let text = value === null || value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  if (/^[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g,'""') + '"';
}

export async function POST(request: NextRequest) {
  try {
    const { supabase } = await requireAdminPermission("admin.audit.export");
    const form = await request.formData();
    const reason = String(form.get("reason") ?? "").trim();
    if (reason.length < 10) return NextResponse.json({error:"Provide an export reason of at least 10 characters."},{status:400});
    const q = String(form.get("q") ?? "").trim().replace(/[%,()]/g,"");
    const severity = String(form.get("severity") ?? "");
    const actorId = String(form.get("actorId") ?? "").trim();
    const resourceType = String(form.get("resourceType") ?? "").trim();
    const admin = createAdminClient();
    let query = admin.from("admin_audit_logs")
      .select("actor_id,actor_role,action,resource_type,resource_id,reason,severity,created_at,previous_value,new_value",{count:"exact"})
      .order("created_at",{ascending:false}).range(0,9999);
    if(q) query=query.or(`action.ilike.%${q}%,resource_type.ilike.%${q}%,reason.ilike.%${q}%`);
    if(severity) query=query.eq("severity",severity);
    if(actorId) query=query.eq("actor_id",actorId);
    if(resourceType) query=query.eq("resource_type",resourceType);
    const {data,count,error}=await query;
    if(error) return NextResponse.json({error:error.message},{status:500});
    if((count??0)>10000) return NextResponse.json({error:"Narrow filters to export no more than 10,000 audit events."},{status:413});
    const headers=["actor_id","actor_role","action","resource_type","resource_id","reason","severity","created_at","previous_value","new_value"];
    const csv=[headers,...(data??[]).map((row)=>headers.map((key)=>row[key as keyof typeof row]))]
      .map((row)=>row.map(cell).join(",")).join("\r\n");
    const {error:auditError}=await supabase.rpc("record_audit_export",{row_count:data?.length??0,reason});
    if(auditError) return NextResponse.json({error:"Export audit logging failed."},{status:500});
    return new NextResponse(csv,{status:200,headers:{
      "Content-Type":"text/csv; charset=utf-8",
      "Content-Disposition":`attachment; filename="metatecht-audit-${new Date().toISOString().slice(0,10)}.csv"`,
      "Cache-Control":"no-store",
    }});
  } catch(error) {
    return NextResponse.json({error:error instanceof Error?error.message:"Export failed."},{status:500});
  }
}
