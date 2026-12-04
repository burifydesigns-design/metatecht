import { getUserTimezone } from "@/lib/data/preferences";
import { createClient } from "@/lib/supabase/server";
import { SectionHeading, EmptyState } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/form-primitives";
import { createEventAction } from "@/lib/actions/calendar";
import { formatDateTime } from "@/lib/utils/format";

export default async function CalendarPage() {
  const timezone = await getUserTimezone();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: events } = await supabase.from("calendar_events").select("id,title,event_type,start_at,end_at,location,project_id").or(`owner_id.eq.${user?.id}`).order("start_at",{ascending:true}).limit(100);
  async function create(formData: FormData) { "use server"; await createEventAction(formData); }
  return (
    <div className="space-y-8">
      <SectionHeading eyebrow="Calendar" title="Calendar & deadlines" description="Track meetings, milestones, and project deadlines." />
      <form action={create} className="grid gap-4 border border-border bg-card p-6 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2"><Label htmlFor="title">Title</Label><Input id="title" name="title" required /></div>
        <div className="space-y-2"><Label htmlFor="event_type">Type</Label><select id="event_type" name="event_type" className="h-10 w-full border border-input bg-background px-3 text-sm"><option value="event">Event</option><option value="meeting">Meeting</option><option value="deadline">Deadline</option><option value="milestone">Milestone</option></select></div>
        <div className="space-y-2"><Label htmlFor="timezone">Timezone</Label><Input id="timezone" name="timezone" defaultValue={timezone} /></div>
        <div className="space-y-2"><Label htmlFor="start_at">Start</Label><Input id="start_at" name="start_at" type="datetime-local" required /></div>
        <div className="space-y-2"><Label htmlFor="end_at">End</Label><Input id="end_at" name="end_at" type="datetime-local" /></div>
        <div className="space-y-2 md:col-span-2"><Label htmlFor="location">Location</Label><Input id="location" name="location" /></div>
        <div className="md:col-span-2"><Button type="submit">Add event</Button></div>
      </form>
      <div className="space-y-3">
        {(events ?? []).map((e: any) => (
          <div key={e.id} className="border border-border bg-card p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{e.event_type}</p>
            <p className="font-medium">{e.title}</p>
            <p className="text-sm text-muted-foreground">{formatDateTime(e.start_at, timezone)} {e.end_at ? `– ${formatDateTime(e.end_at, timezone)}` : ""} {e.location ? `· ${e.location}` : ""}</p>
          </div>
        ))}
        {!events?.length ? <EmptyState title="No calendar events" description="Add meetings, deadlines, and milestones to keep delivery on track." /> : null}
      </div>
    </div>
  );
}
