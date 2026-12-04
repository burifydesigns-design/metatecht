import { notFound } from "next/navigation";
import { PageContainer } from "@/components/shared/page";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils/format";

export default async function OpportunityDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: opp } = await supabase.from("opportunities").select("*, organizations(name)").eq("id", id).eq("status","published").maybeSingle();
  if (!opp) notFound();
  return (
    <PageContainer className="py-16">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{opp.type}</p>
      <h1 className="mt-3 font-serif text-5xl">{opp.title}</h1>
      <p className="mt-3 text-muted-foreground">{opp.organizations?.name || "Independent posting"} · {[opp.city, opp.country].filter(Boolean).join(", ")}</p>
      <div className="mt-8 grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 border border-border bg-card p-6"><h2 className="font-serif text-2xl">Description</h2><p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{opp.description || "No description provided."}</p>{opp.requirements ? <><h3 className="mt-8 font-serif text-xl">Requirements</h3><p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{opp.requirements}</p></> : null}</div>
        <div className="border border-border bg-card p-6 text-sm"><p><span className="text-muted-foreground">Deadline:</span> {formatDate(opp.deadline)}</p><p className="mt-2"><span className="text-muted-foreground">Budget:</span> {opp.budget_min || opp.budget_max ? `${opp.currency || "USD"} ${opp.budget_min ?? "—"} - ${opp.budget_max ?? "—"}` : "Not specified"}</p><p className="mt-4 text-muted-foreground">Sign in to apply.</p></div>
      </div>
    </PageContainer>
  );
}
