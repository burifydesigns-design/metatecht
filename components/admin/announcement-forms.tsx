"use client";

import { useState } from "react";
import { createAnnouncementAction, publishAnnouncementAction, updateAnnouncementAction, archiveAnnouncementAction, scheduleAnnouncementAction, unscheduleAnnouncementAction } from "@/lib/actions/communications";

export function CreateAnnouncementForm() {
  return (
    <form action={createAnnouncementAction} className="grid gap-3">
      <label className="grid gap-1 text-sm">Title<input name="title" minLength={3} maxLength={180} required className="h-10 border border-input bg-background px-3" /></label>
      <label className="grid gap-1 text-sm">Message<textarea name="body" minLength={5} maxLength={12000} required className="min-h-28 border border-input bg-background p-3" /></label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-xs">Countries (ISO codes, comma separated)<input name="countries" placeholder="US, GB, KE" className="h-9 border border-input bg-background px-2" /></label>
        <label className="grid gap-1 text-xs">Account types<input name="accountTypes" placeholder="professional, organisation" className="h-9 border border-input bg-background px-2" /></label>
        <label className="grid gap-1 text-xs">Professional categories<input name="professionalCategories" placeholder="architect, engineer" className="h-9 border border-input bg-background px-2" /></label>
      </div>
      <p className="text-xs text-muted-foreground">Leave all audience filters empty to target all active accounts. Delivery is in-app only; no email provider is configured.</p>
      <button type="submit" className="h-10 justify-self-start bg-primary px-4 text-sm text-primary-foreground">Save as draft</button>
    </form>
  );
}

export function PublishAnnouncementForm({ announcementId, recipientCount }: { announcementId: string; recipientCount: number }) {
  const [reason, setReason] = useState("");
  return (
    <form action={publishAnnouncementAction} onSubmit={(event) => {
      if (!window.confirm(`Publish this announcement to ${recipientCount.toLocaleString()} active account(s)? This creates in-app notifications.`)) {
        event.preventDefault();
      }
    }} className="grid gap-2">
      <input type="hidden" name="announcementId" value={announcementId} />
      <label className="grid gap-1 text-xs">Publication reason
        <input name="reason" value={reason} onChange={(event) => setReason(event.target.value)} minLength={10} required className="h-9 border border-input bg-background px-2" placeholder="Reason for this announcement" />
      </label>
      <button type="submit" disabled={reason.trim().length < 10} className="h-9 border border-border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50">Publish in-app</button>
    </form>
  );
}

export function EditAnnouncementForm({
  announcement,
}: {
  announcement: { id: string; title: string; body: string; audience: Record<string, unknown> };
}) {
  const countries = Array.isArray(announcement.audience.countries) ? announcement.audience.countries.join(", ") : "";
  const accountTypes = Array.isArray(announcement.audience.account_types) ? announcement.audience.account_types.join(", ") : "";
  const categories = Array.isArray(announcement.audience.professional_categories) ? announcement.audience.professional_categories.join(", ") : "";
  return (
    <form action={updateAnnouncementAction} className="grid gap-2 border-t border-border pt-4">
      <input type="hidden" name="announcementId" value={announcement.id}/>
      <label className="grid gap-1 text-xs">Title<input name="title" defaultValue={announcement.title} minLength={3} maxLength={180} required className="h-9 border border-input bg-background px-2"/></label>
      <label className="grid gap-1 text-xs">Message<textarea name="body" defaultValue={announcement.body} minLength={5} maxLength={12000} required className="min-h-24 border border-input bg-background p-2"/></label>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="grid gap-1 text-xs">Countries<input name="countries" defaultValue={countries} className="h-9 border border-input bg-background px-2"/></label>
        <label className="grid gap-1 text-xs">Account types<input name="accountTypes" defaultValue={accountTypes} className="h-9 border border-input bg-background px-2"/></label>
        <label className="grid gap-1 text-xs">Professional categories<input name="professionalCategories" defaultValue={categories} className="h-9 border border-input bg-background px-2"/></label>
      </div>
      <label className="grid gap-1 text-xs">Reason for editing<input name="reason" minLength={10} required className="h-9 border border-input bg-background px-2"/></label>
      <button type="submit" className="h-9 justify-self-start border border-border px-3 text-xs">Save draft changes</button>
    </form>
  );
}

export function ArchiveAnnouncementForm({ announcementId }: { announcementId: string }) {
  return (
    <form action={archiveAnnouncementAction} onSubmit={(event) => {
      if (!window.confirm("Archive this announcement? Existing notifications remain visible to recipients.")) event.preventDefault();
    }} className="flex flex-wrap gap-2 border-t border-border pt-3">
      <input type="hidden" name="announcementId" value={announcementId}/>
      <input name="reason" minLength={10} required placeholder="Archive reason (10+ characters)" className="h-9 min-w-0 flex-1 border border-input bg-background px-2 text-xs"/>
      <button type="submit" className="h-9 border border-border px-3 text-xs">Archive announcement</button>
    </form>
  );
}

export function ScheduleAnnouncementForm({announcementId}:{announcementId:string}) {
  const [reason,setReason]=useState("");
  const [localDate,setLocalDate]=useState("");
  return (
    <form action={scheduleAnnouncementAction} onSubmit={(event)=>{
      if(!localDate || !window.confirm("Schedule this in-app announcement? It will publish on the next daily scheduler run after the selected time.")){event.preventDefault();return;}
      const parsed=new Date(localDate);
      if(Number.isNaN(parsed.getTime())){event.preventDefault();return;}
      const target=event.currentTarget.elements.namedItem("scheduledAt");
      if(target instanceof HTMLInputElement) target.value=parsed.toISOString();
    }} className="grid gap-2 border-t border-border pt-3">
      <input type="hidden" name="announcementId" value={announcementId}/>
      <input type="hidden" name="scheduledAt"/>
      <label className="grid gap-1 text-xs">Earliest publish time (your local time)
        <input type="datetime-local" value={localDate} onChange={(event)=>setLocalDate(event.target.value)} required className="h-9 border border-input bg-background px-2"/>
      </label>
      <label className="grid gap-1 text-xs">Scheduling reason
        <input name="reason" value={reason} onChange={(event)=>setReason(event.target.value)} minLength={10} required className="h-9 border border-input bg-background px-2"/>
      </label>
      <button type="submit" disabled={!localDate || reason.trim().length<10} className="h-9 justify-self-start border border-border px-3 text-xs disabled:opacity-50">Schedule publication</button>
    </form>
  );
}

export function UnscheduleAnnouncementForm({announcementId}:{announcementId:string}) {
  return (
    <form action={unscheduleAnnouncementAction} onSubmit={(event)=>{
      if(!window.confirm("Return this scheduled announcement to draft status?")) event.preventDefault();
    }} className="flex flex-wrap gap-2 border-t border-border pt-3">
      <input type="hidden" name="announcementId" value={announcementId}/>
      <input name="reason" minLength={10} required placeholder="Reason for unscheduling (10+ characters)" className="h-9 min-w-0 flex-1 border border-input bg-background px-2 text-xs"/>
      <button type="submit" className="h-9 border border-border px-3 text-xs">Unschedule</button>
    </form>
  );
}
