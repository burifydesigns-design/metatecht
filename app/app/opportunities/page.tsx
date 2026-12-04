import { getUserTimezone } from "@/lib/data/preferences";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SectionHeading, EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils/format";

export default async function AppOpportunitiesPage() {
  const timezone = await getUserTimezone();
  const supabase = await createClient();
  const { data: opps } = await supabase.from("opportunities").select("id,title,type,status,city,country,deadline,organizations(name)").order("created_at",{ascending:false}).limit(50);
  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <SectionHeading eyebrow="Marketplace" title="Opportunities" description="Manage and discover jobs, tenders, contracts, and partnerships." />
        <Button asChild><Link href="/app/opportunities/new">New opportunity</Link></Button>
      </div>
      <div className="mt-8 space-y-3">
        {(opps ?? []).map((o: any) => (
          <Link key={o.id} href={`/app/opportunities/${o.id}`} className="block border border-border bg-card p-5 hover:bg-muted/20">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{o.type} · {o.status}</p><h3 className="mt-1 font-serif text-2xl">{o.title}</h3><p className="text-sm text-muted-foreground">{o.organizations?.name || "Independent"} · {[o.city,o.country].filter(Boolean).join(", ")}</p></div>
              <p className="text-sm text-muted-foreground">Deadline: {formatDate(o.deadline, timezone)}</p>
            </div>
          </Link>
        ))}
        {!opps?.length ? <EmptyState title="No opportunities" description="Create the first opportunity." actionHref="/app/opportunities/new" actionLabel="Create opportunity" /> : null}
      </div>
    </div>
  );
}
