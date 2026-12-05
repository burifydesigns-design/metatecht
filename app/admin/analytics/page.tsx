import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { saveAdminReportAction } from "@/lib/actions/admin-settings";
import { getDateRangeStart } from "@/lib/admin/date-range";

export default async function AdminAnalyticsPage({ searchParams }: { searchParams: Promise<{range?:string;country?:string;category?:string}> }) {
  await requireAdminPermission("admin.analytics.read");
  const {range="30d",country="",category=""}=await searchParams;
  const days=range==="7d"?7:range==="90d"?90:range==="365d"?365:null;
  const since=days?getDateRangeStart(days):null;
  const admin=createAdminClient();
  const definitions=[
    {label:"New accounts",table:"profiles",categoryField:"discipline"},
    {label:"New organisations",table:"organizations",categoryField:"category"},
    {label:"New projects",table:"projects",categoryField:null},
    {label:"New opportunities",table:"opportunities",categoryField:null},
  ] as const;
  const metrics=await Promise.all(definitions.map(async(definition)=>{
    let query=admin.from(definition.table).select("id",{count:"exact",head:true});
    if(since) query=query.gte("created_at",since);
    if(country) query=query.ilike("country",`%${country.replace(/[%,()]/g,"")}%`);
    if(category&&definition.categoryField) query=query.eq(definition.categoryField,category);
    const {count,error}=await query;
    return {label:definition.label,value:count??0,error:Boolean(error)};
  }));
  const {data:savedReports}=await admin.from("admin_saved_reports").select("id,name,report_type,filters,created_at").order("created_at",{ascending:false}).limit(50);

  return (
    <div className="space-y-8">
      <SectionHeading eyebrow="Reporting and insights" title="Platform analytics" description="Database-backed activity counts for the selected period. Filters apply to the supported source fields; these are operational counts, not revenue or engagement estimates."/>
      <Card><CardContent className="p-4"><form action="/admin/analytics" method="get" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="grid gap-1 text-xs">Period<select name="range" defaultValue={range} className="h-9 border border-input bg-background px-2 text-sm"><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="365d">Last 12 months</option><option value="all">All time</option></select></label>
        <label className="grid gap-1 text-xs">Country<input name="country" defaultValue={country} className="h-9 border border-input bg-background px-2 text-sm"/></label>
        <label className="grid gap-1 text-xs">Professional / organisation category<input name="category" defaultValue={category} className="h-9 border border-input bg-background px-2 text-sm"/></label>
        <div className="flex items-end"><button className="h-9 border border-border px-4 text-sm">Apply filters</button></div>
      </form></CardContent></Card>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric)=><Card key={metric.label}><CardContent className="p-5"><p className="text-sm text-muted-foreground">{metric.label}</p><p className="mt-2 font-serif text-4xl tabular-nums">{metric.value.toLocaleString()}</p>{metric.error?<p className="mt-1 text-xs text-destructive">Query failed</p>:null}</CardContent></Card>)}
      </div>
      <Card><CardContent className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-serif text-2xl">Export aggregate report</h2><p className="mt-1 text-xs text-muted-foreground">CSV contains counts only; no personal profile data.</p></div>
          <form action="/admin/analytics/export" method="post" className="flex flex-wrap gap-2"><input type="hidden" name="range" value={range}/><input type="hidden" name="country" value={country}/><input type="hidden" name="category" value={category}/><button className="h-9 border border-border px-3 text-xs">Export CSV</button></form>
        </div>
        <h2 className="mt-6 font-serif text-2xl">Save this report configuration</h2>
        <form action={saveAdminReportAction} className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
          <input name="name" required minLength={3} placeholder="Report name" className="h-10 border border-input bg-background px-3 text-sm"/>
          <input type="hidden" name="reportType" value="platform_activity"/>
          <input type="hidden" name="filters" value={JSON.stringify({range,country,category})}/>
          <button className="h-10 border border-border px-4 text-sm">Save report</button>
        </form>
      </CardContent></Card>
      <div className="space-y-3">
        <h2 className="font-serif text-2xl">Saved reports</h2>
        {(savedReports??[]).map((report)=><Card key={report.id}><CardContent className="flex flex-wrap justify-between gap-2 p-4"><div><p className="font-medium">{report.name}</p><p className="text-xs text-muted-foreground">{report.report_type} · {JSON.stringify(report.filters)}</p></div><p className="text-xs text-muted-foreground">{new Date(report.created_at).toLocaleDateString()}</p></CardContent></Card>)}
        {(savedReports??[]).length===0?<p className="text-sm text-muted-foreground">No saved report configurations yet.</p>:null}
      </div>
    </div>
  );
}
