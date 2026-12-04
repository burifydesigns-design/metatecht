import { getUserTimezone } from "@/lib/data/preferences";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SectionHeading } from "@/components/shared/page";
import { formatDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form-primitives";
import { applyToOpportunityAction } from "@/lib/actions/opportunities";

export default async function AppOpportunityDetail({ params }: { params: Promise<{ id: string }> }) {
  const timezone = await getUserTimezone();
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: opp } = await supabase.from("opportunities").select("*, organizations(name)").eq("id", id).maybeSingle();
  if (!opp) notFound();
  async function apply(formData: FormData) {
    "use server";
    await applyToOpportunityAction(id, {}, formData);
  }
  const isOwner = user?.id === opp.created_by;
  return (
    <div className="space-y-6">
      <SectionHeading eyebrow={`${opp.type} · ${opp.status}`} title={opp.title} description={`${opp.organizations?.name || "Independent"} · ${[opp.city,opp.country].filter(Boolean).join(", ")}`} />
      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 border border-border bg-card p-6 text-sm leading-7 text-muted-foreground whitespace-pre-wrap">{opp.description || "No description."}</div>
        <div className="border border-border bg-card p-6 text-sm space-y-3">
          <p><span className="text-muted-foreground">Deadline:</span> {formatDate(opp.deadline, timezone)}</p>
          {!isOwner ? (
            <form action={apply} className="space-y-3">
              <Textarea name="cover_letter" placeholder="Cover letter / message" />
              <Button type="submit">Apply</Button>
            </form>
          ) : <p className="text-muted-foreground">You created this opportunity.</p>}
        </div>
      </div>
    </div>
  );
}
