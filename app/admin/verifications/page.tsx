import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { VerificationReviewForm } from "@/components/admin/verification-review-form";
import { OrganizationVerificationReviewForm } from "@/components/admin/organization-verification-review-form";
import { requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminVerificationsPage({ searchParams }: { searchParams: Promise<{q?:string;country?:string;category?:string;status?:string;scope?:string}> }) {
  await requireAdminPermission("admin.verifications.read");
  const {q="",country="",category="",status="",scope="all"}=await searchParams;
  const admin = createAdminClient();
  const safeQ=q.replace(/[%,()]/g,"").trim();
  let professionalQuery=admin.from("professional_verifications")
    .select("id,user_id,professional_category,qualification_title,qualification_institution,registration_number,licensing_body,country_of_registration,document_path,document_issue_date,document_expiry_date,status,review_reason,submitted_at")
    .order("submitted_at",{ascending:true}).limit(100);
  let organizationQuery=admin.from("organization_verifications")
    .select("id,organization_id,submitted_by,registration_number,regulatory_body,country_of_registration,document_path,status,review_reason,submitted_at")
    .order("submitted_at",{ascending:true}).limit(100);
  if(safeQ){
    professionalQuery=professionalQuery.or(`professional_category.ilike.%${safeQ}%,qualification_title.ilike.%${safeQ}%,registration_number.ilike.%${safeQ}%`);
    organizationQuery=organizationQuery.or(`registration_number.ilike.%${safeQ}%,regulatory_body.ilike.%${safeQ}%`);
  }
  if(country){professionalQuery=professionalQuery.ilike("country_of_registration",`%${country.replace(/[%,()]/g,"")}%`);organizationQuery=organizationQuery.ilike("country_of_registration",`%${country.replace(/[%,()]/g,"")}%`);}
  if(category) professionalQuery=professionalQuery.ilike("professional_category",`%${category.replace(/[%,()]/g,"")}%`);
  if(status){professionalQuery=professionalQuery.eq("status",status);organizationQuery=organizationQuery.eq("status",status);}
  const [{data:professionals,error:professionalError},{data:organizations,error:organizationError}]=await Promise.all([
    scope==="organization"?Promise.resolve({data:[],error:null}):professionalQuery,
    scope==="professional"?Promise.resolve({data:[],error:null}):organizationQuery,
  ]);
  const professionalRecords=await Promise.all((professionals??[]).map(async(record)=>{
    const {data:signed}=await admin.storage.from("professional-verification-documents").createSignedUrl(record.document_path,60);
    return {...record,documentUrl:signed?.signedUrl??null};
  }));
  const organizationRecords=await Promise.all((organizations??[]).map(async(record)=>{
    const {data:signed}=await admin.storage.from("organization-verification-documents").createSignedUrl(record.document_path,60);
    return {...record,documentUrl:signed?.signedUrl??null};
  }));

  return (
    <div className="space-y-10">
      <div className="space-y-6">
        <SectionHeading eyebrow="Professional verification" title="Review queue" description="Review professional submissions against configured country- and category-specific requirements. Evidence links are private and expire after 60 seconds."/>
        <Card><CardContent className="p-4"><form action="/admin/verifications" method="get" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <label className="grid gap-1 text-xs">Name, qualification or registration<input name="q" defaultValue={q} className="h-9 border border-input bg-background px-2 text-sm"/></label>
          <label className="grid gap-1 text-xs">Country<input name="country" defaultValue={country} className="h-9 border border-input bg-background px-2 text-sm"/></label>
          <label className="grid gap-1 text-xs">Professional category<input name="category" defaultValue={category} className="h-9 border border-input bg-background px-2 text-sm"/></label>
          <label className="grid gap-1 text-xs">Status<select name="status" defaultValue={status} className="h-9 border border-input bg-background px-2 text-sm"><option value="">All</option>{["pending","under_review","approved","rejected","additional_documents_requested","expired"].map((value)=><option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}</select></label>
          <label className="grid gap-1 text-xs">Queue<select name="scope" defaultValue={scope} className="h-9 border border-input bg-background px-2 text-sm"><option value="all">All submissions</option><option value="professional">Professionals</option><option value="organization">Organisations</option></select></label>
          <div className="flex items-end gap-2"><button className="h-9 border border-border px-4 text-sm">Apply filters</button><a href="/admin/verifications" className="py-2 text-xs underline">Clear</a></div>
        </form></CardContent></Card>
        {professionalError?<p role="alert" className="text-sm text-destructive">{professionalError.message}</p>:null}
        <div className="grid gap-3">
          {professionalRecords.map((record)=>(
            <Card key={record.id}><CardContent className="grid gap-5 p-4 lg:grid-cols-[1fr_300px]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><h2 className="font-medium">{record.professional_category}</h2><span className="border border-border px-2 py-1 text-xs capitalize">{record.status.replaceAll("_"," ")}</span></div>
                <p className="mt-2 text-sm">{record.qualification_title||"Qualification not specified"}{record.qualification_institution?` · ${record.qualification_institution}`:""}</p>
                <dl className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                  <div><dt>Registration number</dt><dd className="text-foreground">{record.registration_number||"Not supplied"}</dd></div>
                  <div><dt>Licensing body</dt><dd className="text-foreground">{record.licensing_body||"Not supplied"}</dd></div>
                  <div><dt>Country</dt><dd className="text-foreground">{record.country_of_registration}</dd></div>
                  <div><dt>Document dates</dt><dd className="text-foreground">{record.document_issue_date||"—"} to {record.document_expiry_date||"No expiry supplied"}</dd></div>
                </dl>
                <p className="mt-3 break-all text-xs text-muted-foreground">Applicant ID: {record.user_id}</p>
                {record.documentUrl?<a className="mt-3 inline-block text-sm underline" href={record.documentUrl} target="_blank" rel="noreferrer">Open private evidence</a>:<p className="mt-3 text-xs text-destructive">Evidence preview unavailable. Check the private storage path and policy.</p>}
                {record.review_reason?<p className="mt-2 text-xs text-muted-foreground">Previous review: {record.review_reason}</p>:null}
              </div>
              <div><p className="mb-3 text-xs uppercase tracking-wide text-muted-foreground">Review decision</p><VerificationReviewForm verificationId={record.id}/></div>
            </CardContent></Card>
          ))}
          {!professionalError&&professionalRecords.length===0&&scope!=="organization"?<p className="text-sm text-muted-foreground">No professional verification submissions match these filters.</p>:null}
        </div>
      </div>

      <div className="space-y-6">
        <SectionHeading eyebrow="Organisation verification" title="Company compliance queue" description="Review organisation registration evidence and configured country-specific compliance records."/>
        {organizationError?<p role="alert" className="text-sm text-destructive">{organizationError.message}</p>:null}
        <div className="grid gap-3">
          {organizationRecords.map((record)=>(
            <Card key={record.id}><CardContent className="grid gap-5 p-4 lg:grid-cols-[1fr_300px]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><h2 className="font-medium">Organisation {record.organization_id}</h2><span className="border border-border px-2 py-1 text-xs capitalize">{record.status.replaceAll("_"," ")}</span></div>
                <dl className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                  <div><dt>Registration number</dt><dd className="text-foreground">{record.registration_number||"Not supplied"}</dd></div>
                  <div><dt>Regulatory body</dt><dd className="text-foreground">{record.regulatory_body||"Not supplied"}</dd></div>
                  <div><dt>Country</dt><dd className="text-foreground">{record.country_of_registration}</dd></div>
                  <div><dt>Submitted by</dt><dd className="break-all text-foreground">{record.submitted_by}</dd></div>
                </dl>
                {record.documentUrl?<a className="mt-3 inline-block text-sm underline" href={record.documentUrl} target="_blank" rel="noreferrer">Open private evidence</a>:<p className="mt-3 text-xs text-destructive">Evidence preview unavailable. Check the private storage path and policy.</p>}
                {record.review_reason?<p className="mt-2 text-xs text-muted-foreground">Previous review: {record.review_reason}</p>:null}
              </div>
              <div><p className="mb-3 text-xs uppercase tracking-wide text-muted-foreground">Review decision</p><OrganizationVerificationReviewForm verificationId={record.id}/></div>
            </CardContent></Card>
          ))}
          {!organizationError&&organizationRecords.length===0&&scope!=="professional"?<p className="text-sm text-muted-foreground">No organisation verification submissions match these filters.</p>:null}
        </div>
      </div>
    </div>
  );
}
