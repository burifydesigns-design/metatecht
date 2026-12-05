"use client";

import { useState } from "react";
import { setOpportunityStatusAction } from "@/lib/actions/admin";

const statuses = ["draft", "published", "closed", "archived"];

export function OpportunityStatusForm({ opportunityId, currentStatus }: { opportunityId: string; currentStatus: string }) {
  const [status, setStatus] = useState(currentStatus);
  return (
    <form action={setOpportunityStatusAction} onSubmit={(event) => {
      if (!window.confirm(`Change opportunity status to ${status}?`)) event.preventDefault();
    }} className="grid gap-2">
      <input type="hidden" name="opportunityId" value={opportunityId} />
      <label className="grid gap-1 text-xs">Listing status
        <select name="status" value={status} onChange={(event) => setStatus(event.target.value)} className="h-9 border border-input bg-background px-2">
          {statuses.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs">Reason
        <input name="reason" minLength={10} required className="h-9 border border-input bg-background px-2" placeholder="Reason (10+ characters)" />
      </label>
      <button type="submit" className="h-9 border border-border px-3 text-xs font-medium hover:bg-muted">Update listing</button>
    </form>
  );
}
