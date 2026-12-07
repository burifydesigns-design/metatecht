import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SectionHeading } from "@/components/shared/page";
import { Card, CardContent } from "@/components/ui/card";

export default async function CompanyDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: org } = await supabase
    .from("organizations")
    .select("id,name,slug,category,description,city,country,website,logo_url,cover_url,company_size,services,specializations,created_at,updated_at")
    .eq("id", id)
    .maybeSingle();
  if (!org) notFound();
  const { data: members } = await supabase.from("organization_members").select("user_id,role,profiles(full_name,professional_title)").eq("organization_id", id);
  return (
    <div className="space-y-6">
      <SectionHeading eyebrow={org.category || "Organization"} title={org.name} description={org.description || "No organization description provided."} />
      <Card><CardContent className="p-6 text-sm space-y-2">
        <p><span className="text-muted-foreground">Location:</span> {[org.city, org.country].filter(Boolean).join(", ") || "—"}</p>
        <p><span className="text-muted-foreground">Website:</span> {org.website || "—"}</p>
      </CardContent></Card>
      <div>
        <h2 className="font-serif text-2xl">Team</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {(members ?? []).map((m) => (
            <div key={m.user_id} className="border border-border bg-card p-4 text-sm"><p className="font-medium">{m.profiles?.[0]?.full_name || m.user_id}</p><p className="text-muted-foreground">{m.profiles?.[0]?.professional_title || m.role}</p></div>
          ))}
        </div>
      </div>
    </div>
  );
}
