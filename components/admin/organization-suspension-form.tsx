"use client";

import { useState } from "react";
import { setOrganizationSuspensionAction } from "@/lib/actions/admin";

export function OrganizationSuspensionForm({ organizationId, suspended }: { organizationId: string; suspended: boolean }) {
  const [reason, setReason] = useState("");
  return (
    <form action={setOrganizationSuspensionAction} onSubmit={(event) => {
      if (!window.confirm(suspended ? "Reactivate this organisation?" : "Suspend this organisation?")) event.preventDefault();
    }} className="flex min-w-56 flex-col gap-2">
      <input type="hidden" name="organizationId" value={organizationId} />
      <input type="hidden" name="suspended" value={String(!suspended)} />
      <input name="reason" value={reason} onChange={(event) => setReason(event.target.value)} minLength={10} required placeholder="Reason (10+ characters)" className="h-9 border border-input bg-background px-2 text-xs" />
      <button type="submit" className="h-9 border border-border px-3 text-xs font-medium hover:bg-muted">{suspended ? "Reactivate" : "Suspend organisation"}</button>
    </form>
  );
}
