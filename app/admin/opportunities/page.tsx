import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { OpportunityStatusForm } from "@/components/admin/opportunity-status-form";
import { hasAdminPermission, requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminOpportunitiesPage({ searchParams }: { searchParams: Promise<{q?:string;status?:string;type?:string;country?:string;page?:string}> }) {
  await requireAdminPermission("admin.opportunities.read");
  const canManage = await hasAdminPermission("admin.opportunities.manage");
  const {q="",status="",type="",country="",page="1"}=await searchParams;
  const pageNumber=Math.max(1,Number.parseInt(page,10)||1);
  const admin = createAdminClient();
  let query=admin.from("opportunities").select("id,title,type,status,country,city,created_at,created_by,organization_id",{count:"exact"}).order("created_at",{ascending:false});
  const safeQ=q.replace(/[%,()]/g,"").trim();
  if(safeQ) query=query.or(`title.ilike.%${safeQ}%,city.ilike.%${safeQ}%,country.ilike.%${safeQ}%`);
  if(status) query=query.eq("status",status);
  if(type) query=query.eq("type",type);
  if(country) query=query.ilike("country",`%${country.replace(/[%,()]/g,"")}%`);
  const {data,error,count}=await query.range((pageNumber-1)*25,pageNumber*25-1);
  const totalPages=Math.max(1,Math.ceil((count??0)/25));

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="Marketplace oversight" title="Opportunities" description="Search and filter listings, inspect ownership and control publication, closure and archival status. All administrative status changes are audited."/>
      <Card><CardContent className="p-4"><form action="/admin/opportunities" method="get" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="grid gap-1 text-xs">Title, city or country<input name="q" defaultValue={q} className="h-9 border border-input bg-background px-2 text-sm"/></label>
        <label className="grid gap-1 text-xs">Country<input name="country" defaultValue={country} className="h-9 border border-input bg-background px-2 text-sm"/></label>
        <label className="grid gap-1 text-xs">Type<select name="type" defaultValue={type} className="h-9 border border-input bg-background px-2 text-sm"><option value="">All</option>{["employment","consultancy","tender","construction_contract","subcontracting","supplier_opportunity","partnership","procurement_request"].map((value)=><option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}</select></label>
        <label className="grid gap-1 text-xs">Status<select name="status" defaultValue={status} className="h-9 border border-input bg-background px-2 text-sm"><option value="">All</option>{["draft","published","closed","archived"].map((value)=><option key={value} value={value}>{value}</option>)}</select></label>
        <div className="flex items-end gap-2"><button className="h-9 border border-border px-4 text-sm">Apply</button><Link href="/admin/opportunities" className="py-2 text-xs underline">Clear</Link></div>
      </form></CardContent></Card>
      <p className="text-sm text-muted-foreground">{count??0} listing(s) · Page {pageNumber} of {totalPages}</p>
      {error?<p role="alert" className="text-sm text-destructive">{error.message}</p>:null}
      <div className="grid gap-3">
        {(data??[]).map((item)=>(
          <Card key={item.id}><CardContent className="grid gap-5 p-4 lg:grid-cols-[1fr_280px]">
            <div><Link href={`/admin/opportunities/${item.id}`} className="font-medium underline decoration-transparent hover:decoration-current">{item.title}</Link><p className="text-xs text-muted-foreground">{[item.type,item.city,item.country].filter(Boolean).join(" · ")}</p><p className="mt-1 break-all text-xs text-muted-foreground">Created by {item.created_by}</p><span className="mt-2 inline-block text-xs capitalize text-muted-foreground">{item.status}</span></div>
            {canManage?<OpportunityStatusForm opportunityId={item.id} currentStatus={item.status}/>:null}
          </CardContent></Card>
        ))}
        {!error&&(data??[]).length===0?<p className="text-sm text-muted-foreground">No opportunities match these filters.</p>:null}
      </div>
      <div className="flex justify-between"><Link href={pageNumber<=1?"#":`/admin/opportunities?q=${encodeURIComponent(q)}&status=${status}&type=${encodeURIComponent(type)}&country=${encodeURIComponent(country)}&page=${pageNumber-1}`} className={pageNumber<=1?"pointer-events-none text-xs text-muted-foreground":"text-xs underline"}>Previous</Link><Link href={pageNumber>=totalPages?"#":`/admin/opportunities?q=${encodeURIComponent(q)}&status=${status}&type=${encodeURIComponent(type)}&country=${encodeURIComponent(country)}&page=${pageNumber+1}`} className={pageNumber>=totalPages?"pointer-events-none text-xs text-muted-foreground":"text-xs underline"}>Next</Link></div>
    </div>
  );
}
