import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SectionHeading, EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";

export default async function AppCompaniesPage() {
  const supabase = await createClient();
  const { data: orgs } = await supabase.from("organizations").select("id,name,category,city,country,description").order("created_at",{ascending:false}).limit(40);
  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <SectionHeading eyebrow="Organizations" title="Companies" description="Discover and manage organizations across the built environment." />
        <Button asChild><Link href="/app/companies/new">New organization</Link></Button>
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(orgs ?? []).map((o: any) => (
          <Link key={o.id} href={`/app/companies/${o.id}`} className="border border-border bg-card p-6 hover:bg-muted/20">
            <p className="font-serif text-2xl">{o.name}</p>
            <p className="text-sm text-muted-foreground">{o.category || "Organization"}</p>
            <p className="mt-2 text-sm text-muted-foreground">{[o.city,o.country].filter(Boolean).join(", ")}</p>
            <p className="mt-3 text-sm text-muted-foreground line-clamp-3">{o.description || ""}</p>
          </Link>
        ))}
        {!orgs?.length ? <EmptyState title="No organizations yet" description="Create an organization workspace for your company." actionHref="/app/companies/new" actionLabel="Create organization" /> : null}
      </div>
    </div>
  );
}
