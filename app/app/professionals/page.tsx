import { createClient } from "@/lib/supabase/server";
import { SectionHeading, EmptyState } from "@/components/shared/page";
import { sendConnectionRequestAction } from "@/lib/actions/network";
import { Button } from "@/components/ui/button";

export default async function AppProfessionalsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: people } = await supabase.from("profiles").select("id,full_name,professional_title,discipline,country,city,bio").neq("id", user?.id ?? "").order("created_at",{ascending:false}).limit(40);
  return (
    <div>
      <SectionHeading eyebrow="Network" title="Professionals" description="Discover and connect with built-environment professionals." />
      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(people ?? []).map((p: any) => (
          <div key={p.id} className="border border-border bg-card p-6">
            <p className="font-serif text-2xl">{p.full_name || "Unnamed profile"}</p>
            <p className="text-sm text-muted-foreground">{p.professional_title || p.discipline || "Professional"}</p>
            <p className="mt-2 text-sm text-muted-foreground">{[p.city,p.country].filter(Boolean).join(", ")}</p>
            <p className="mt-3 text-sm text-muted-foreground line-clamp-3">{p.bio || ""}</p>
            <form action={async () => { "use server"; await sendConnectionRequestAction(p.id); }} className="mt-4">
              <Button type="submit" variant="outline" size="sm">Connect</Button>
            </form>
          </div>
        ))}
        {!people?.length ? <EmptyState title="No professionals found" description="Profiles appear as users join and complete onboarding." /> : null}
      </div>
    </div>
  );
}
