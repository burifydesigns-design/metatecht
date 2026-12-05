"use client";

import { useState } from "react";
import { reviewReportAction } from "@/lib/actions/admin";

type ContentAction = "archive_content" | "restrict_content" | "restore_content";

export function ReportReviewForm({
  reportId,
  contentActions = [],
}: {
  reportId: string;
  contentActions?: ContentAction[];
}) {
  const options = [
    { value: "resolve", label: "Resolve report only" },
    { value: "dismiss", label: "Dismiss report" },
    { value: "escalate", label: "Escalate for further review" },
    ...(contentActions.includes("archive_content") ? [{ value: "archive_content", label: "Archive reported content (reversible)" }] : []),
    ...(contentActions.includes("restrict_content") ? [{ value: "restrict_content", label: "Restrict reported content/account" }] : []),
    ...(contentActions.includes("restore_content") ? [{ value: "restore_content", label: "Restore previous content/account state" }] : []),
  ];
  const [decision, setDecision] = useState(options[0].value);

  return (
    <form
      action={reviewReportAction}
      onSubmit={(event) => {
        if (!window.confirm(`Confirm report action: ${options.find((item) => item.value === decision)?.label ?? decision}?`)) event.preventDefault();
      }}
      className="grid gap-2 sm:grid-cols-[minmax(180px,1fr)_minmax(180px,1fr)_auto]"
    >
      <input type="hidden" name="reportId" value={reportId} />
      <label className="grid gap-1 text-xs">
        Decision
        <select name="decision" value={decision} onChange={(event) => setDecision(event.target.value)} className="h-9 border border-input bg-background px-2">
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs">
        Reason
        <input name="reason" minLength={10} required className="h-9 border border-input bg-background px-2" placeholder="Reason (at least 10 characters)" />
      </label>
      <button type="submit" className="h-9 self-end border border-border px-3 text-xs font-medium hover:bg-muted">Record decision</button>
    </form>
  );
}
