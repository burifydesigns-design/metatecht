"use client";

import { useState } from "react";
import { setProjectStatusAction, transferProjectOwnershipAction } from "@/lib/actions/admin";

const statuses = ["draft", "active", "on_hold", "completed", "archived"];

export function ProjectStatusForm({ projectId, currentStatus }: { projectId: string; currentStatus: string }) {
  const [status, setStatus] = useState(currentStatus);
  return (
    <form action={setProjectStatusAction} onSubmit={(event) => {
      if (!window.confirm(`Change project status to ${status.replaceAll("_"," ")}?`)) event.preventDefault();
    }} className="grid gap-2">
      <input type="hidden" name="projectId" value={projectId} />
      <label className="grid gap-1 text-xs">Project status
        <select name="status" value={status} onChange={(event) => setStatus(event.target.value)} className="h-9 border border-input bg-background px-2">
          {statuses.map((value) => <option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs">Reason
        <input name="reason" minLength={10} required className="h-9 border border-input bg-background px-2" placeholder="Reason (10+ characters)" />
      </label>
      <button type="submit" className="h-9 border border-border px-3 text-xs font-medium hover:bg-muted">Update status</button>
    </form>
  );
}

type OwnerOption = { id: string; full_name: string | null; contact_email: string | null };

export function ProjectTransferForm({ projectId, owners, currentOwnerId }: { projectId: string; owners: OwnerOption[]; currentOwnerId: string }) {
  const available = owners.filter((owner) => owner.id !== currentOwnerId);
  const [newOwnerId, setNewOwnerId] = useState(available[0]?.id ?? "");
  return (
    <form action={transferProjectOwnershipAction} onSubmit={(event) => {
      if (!window.confirm("Transfer project ownership? This change is recorded permanently in the ownership history.")) event.preventDefault();
    }} className="grid gap-2">
      <input type="hidden" name="projectId" value={projectId} />
      <label className="grid gap-1 text-xs">New owner
        <select name="newOwnerId" value={newOwnerId} onChange={(event) => setNewOwnerId(event.target.value)} required className="h-9 border border-input bg-background px-2">
          {available.map((owner) => <option key={owner.id} value={owner.id}>{owner.full_name || owner.contact_email || owner.id}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs">Transfer reason
        <input name="reason" minLength={10} required className="h-9 border border-input bg-background px-2" placeholder="Reason (10+ characters)" />
      </label>
      <button type="submit" disabled={!newOwnerId} className="h-9 border border-border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50">Transfer ownership</button>
      <p className="text-xs text-muted-foreground">Transfer is audited and the previous/new owner IDs are retained.</p>
    </form>
  );
}
