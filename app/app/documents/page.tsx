import { getUserTimezone } from "@/lib/data/preferences";
import { createClient } from "@/lib/supabase/server";
import { SectionHeading, EmptyState } from "@/components/shared/page";
import { formatDate } from "@/lib/utils/format";

export default async function DocumentsPage() {
  const timezone = await getUserTimezone();
  const supabase = await createClient();
  const { data: docs } = await supabase.from("documents").select("id,title,status,category,created_at,projects(title)").order("created_at",{ascending:false}).limit(100);
  return (
    <div>
      <SectionHeading eyebrow="Documents" title="Documents" description="Project documents across workspaces you can access." />
      <div className="mt-8 space-y-3">
        {(docs ?? []).map((d: any) => (
          <div key={d.id} className="border border-border bg-card p-4">
            <p className="font-medium">{d.title}</p>
            <p className="text-sm text-muted-foreground">{d.projects?.title || "Project"} · {d.category || "Uncategorized"} · {d.status} · {formatDate(d.created_at, timezone)}</p>
          </div>
        ))}
        {!docs?.length ? <EmptyState title="No documents" description="Documents uploaded to projects will appear here." /> : null}
      </div>
    </div>
  );
}
