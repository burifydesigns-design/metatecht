"use client";

import { updateSupportTicketAction, sendSupportTicketMessageAction } from "@/lib/actions/support";

const statuses = ["open","assigned","in_progress","waiting_for_user","escalated","resolved","closed"];
const priorities = ["low","normal","high","urgent"];

type Assignee = { id: string; full_name: string | null; contact_email: string | null };

export function SupportTicketUpdateForm({
  ticketId, status, priority, assignedTo, assignees,
}: {
  ticketId: string; status: string; priority: string; assignedTo: string | null; assignees: Assignee[];
}) {
  return (
    <form action={updateSupportTicketAction} className="grid gap-3">
      <input type="hidden" name="ticketId" value={ticketId} />
      <label className="grid gap-1 text-xs">Status
        <select name="status" defaultValue={status} className="h-9 border border-input bg-background px-2">
          {statuses.map((value) => <option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs">Priority
        <select name="priority" defaultValue={priority} className="h-9 border border-input bg-background px-2">
          {priorities.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs">Assigned agent
        <select name="assignedTo" defaultValue={assignedTo ?? ""} className="h-9 border border-input bg-background px-2">
          <option value="">Unassigned</option>
          {assignees.map((agent) => <option key={agent.id} value={agent.id}>{agent.full_name || agent.contact_email || agent.id}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs">Reason for change
        <textarea name="reason" minLength={10} required className="min-h-20 border border-input bg-background p-2" />
      </label>
      <button type="submit" className="h-10 border border-border px-3 text-sm font-medium hover:bg-muted">Save ticket changes</button>
    </form>
  );
}

export function SupportMessageForm({ ticketId, allowInternal = false }: { ticketId: string; allowInternal?: boolean }) {
  return (
    <form action={sendSupportTicketMessageAction} className="grid gap-2">
      <input type="hidden" name="ticketId" value={ticketId} />
      <label className="grid gap-1 text-xs">Message
        <textarea name="body" minLength={1} maxLength={10000} required className="min-h-24 border border-input bg-background p-3" placeholder="Write a clear response..." />
      </label>
      <label className="grid gap-1 text-xs">Attachments (optional)
        <input type="file" name="attachments" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.doc,.docx,.xls,.xlsx,.ppt,.pptx" className="text-xs"/>
      </label>
      <p className="text-xs text-muted-foreground">Maximum five files, 10 MB each and 20 MB total.</p>
      {allowInternal ? (
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" name="isInternal" value="true" />
          Internal note (not visible to the requester)
        </label>
      ) : null}
      <button type="submit" className="h-10 justify-self-start border border-border px-4 text-sm font-medium hover:bg-muted">Send message</button>
    </form>
  );
}
