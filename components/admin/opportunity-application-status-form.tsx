"use client";

import { useState } from "react";
import { setOpportunityApplicationStatusAction } from "@/lib/actions/admin";

const statuses = ["submitted","under_review","shortlisted","interview","accepted","rejected","withdrawn"];

export function OpportunityApplicationStatusForm({ applicationId, currentStatus, reviewerNotes }: { applicationId: string; currentStatus: string; reviewerNotes: string | null }) {
  const [status,setStatus]=useState(currentStatus);
  return (
    <form action={setOpportunityApplicationStatusAction} onSubmit={(event)=>{
      if(!window.confirm(`Change application status to ${status}?`)) event.preventDefault();
    }} className="grid gap-2">
      <input type="hidden" name="applicationId" value={applicationId}/>
      <label className="grid gap-1 text-xs">Application status
        <select name="status" value={status} onChange={(event)=>setStatus(event.target.value)} className="h-9 border border-input bg-background px-2">
          {statuses.map((value)=><option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs">Reviewer notes<textarea name="reviewerNotes" defaultValue={reviewerNotes??""} rows={3} className="border border-input bg-background p-2"/></label>
      <label className="grid gap-1 text-xs">Reason for status change<input name="reason" minLength={10} required className="h-9 border border-input bg-background px-2"/></label>
      <button type="submit" className="h-9 border border-border px-3 text-xs">Save application review</button>
    </form>
  );
}
