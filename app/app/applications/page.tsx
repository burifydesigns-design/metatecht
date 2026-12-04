import { getUserTimezone } from "@/lib/data/preferences";
import { createClient } from "@/lib/supabase/server";
import { SectionHeading, EmptyState } from "@/components/shared/page";
import { formatDate } from "@/lib/utils/format";

export default async function ApplicationsPage() {
  const timezone = await getUserTimezone();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: apps } = await supabase.from("opportunity_applications").select("id,status,created_at,opportunities(title,type)").eq("applicant_id", user?.id ?? "").order("created_at",{ascending:false});
  return (
    <div>
      <SectionHeading eyebrow="Opportunities" title="Applications" description="Track your submitted opportunity applications." />
      <div className="mt-8 space-y-3">
        {(apps ?? []).map((a: any) => (
          <div key={a.id} className="border border-border bg-card p-5">
            <p className="font-serif text-xl">{a.opportunities?.title || "Opportunity"}</p>
            <p className="text-sm text-muted-foreground">{a.opportunities?.type} · {a.status} · {formatDate(a.created_at, timezone)}</p>
          </div>
        ))}
        {!apps?.length ? <EmptyState title="No applications" description="Applications you submit will appear here." /> : null}
      </div>
    </div>
  );
}
