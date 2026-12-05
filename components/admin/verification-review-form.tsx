"use client";

import { useState } from "react";
import { reviewProfessionalVerificationAction } from "@/lib/actions/admin";

export function VerificationReviewForm({ verificationId }: { verificationId: string }) {
  const [decision, setDecision] = useState("approved");

  return (
    <form
      action={reviewProfessionalVerificationAction}
      onSubmit={(event) => {
        if (!window.confirm(`Confirm verification decision: ${decision.replaceAll("_", " ")}?`)) {
          event.preventDefault();
        }
      }}
      className="grid gap-2"
    >
      <input type="hidden" name="verificationId" value={verificationId} />
      <label className="grid gap-1 text-xs">
        Decision
        <select
          name="decision"
          value={decision}
          onChange={(event) => setDecision(event.target.value)}
          className="h-9 border border-input bg-background px-2"
        >
          <option value="approved">Approve</option>
          <option value="rejected">Reject</option>
          <option value="additional_documents_requested">Request additional documents</option>
        </select>
      </label>
      <label className="grid gap-1 text-xs">
        Review reason
        <textarea name="reason" minLength={10} required className="min-h-20 border border-input bg-background p-2" />
      </label>
      {decision === "additional_documents_requested" ? (
        <label className="grid gap-1 text-xs">
          Required documents
          <textarea name="requestedDocuments" minLength={5} required className="min-h-16 border border-input bg-background p-2" />
        </label>
      ) : null}
      <button type="submit" className="h-9 border border-border px-3 text-xs font-medium hover:bg-muted">
        Submit review
      </button>
    </form>
  );
}
