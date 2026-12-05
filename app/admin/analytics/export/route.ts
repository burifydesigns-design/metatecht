import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDateRangeStart } from "@/lib/admin/date-range";

export async function POST(request: NextRequest) {
  try {
    await requireAdminPermission("admin.analytics.read");
    const form=await request.formData();
    const range=String(form.get("range")??"30d");
    const country=String(form.get("country")??"").trim().replace(/[%,()]/g,"");
    const category=String(form.get("category")??"").trim().replace(/[%,()]/g,"");
    const days=range==="7d"?7:range==="90d"?90:range==="365d"?365:range==="all"?null:30;
    const since=days?getDateRangeStart(days):null;
    const admin=createAdminClient();
    const definitions=[
      {label:"New accounts",table:"profiles",categoryField:"discipline"},
      {label:"New organisations",table:"organizations",categoryField:"category"},
      {label:"New projects",table:"projects",categoryField:null},
      {label:"New opportunities",table:"opportunities",categoryField:null},
    ] as const;
    const results=await Promise.all(definitions.map(async(definition)=>{
      let query=admin.from(definition.table).select("id",{count:"exact",head:true});
      if(since) query=query.gte("created_at",since);
      if(country) query=query.ilike("country",`%${country}%`);
      if(category&&definition.categoryField) query=query.eq(definition.categoryField,category);
      const {count,error}=await query;
      if(error) throw new Error(`${definition.label}: ${error.message}`);
      return {metric:definition.label,count:count??0,range,country,category};
    }));
    const headers=["metric","count","range","country","category"];
    const cell=(value:unknown)=>'"'+String(value??"").replace(/"/g,'""')+'"';
    const csv=[headers,...results.map((item)=>[item.metric,item.count,item.range,item.country,item.category])].map((row)=>row.map(cell).join(",")).join("\r\n");
    return new NextResponse(csv,{status:200,headers:{
      "Content-Type":"text/csv; charset=utf-8",
      "Content-Disposition":`attachment; filename="metatecht-analytics-${new Date().toISOString().slice(0,10)}.csv"`,
      "Cache-Control":"no-store",
    }});
  } catch(error) {
    return NextResponse.json({error:error instanceof Error?error.message:"Analytics export failed."},{status:500});
  }
}
