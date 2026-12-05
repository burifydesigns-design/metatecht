import { submitSupportTicketFeedbackAction } from "@/lib/actions/support";

export function SupportFeedbackForm({ticketId,initialRating,initialComment}:{ticketId:string;initialRating?:number|null;initialComment?:string|null}) {
  return (
    <form action={submitSupportTicketFeedbackAction} className="grid gap-2 border-t border-border pt-3">
      <input type="hidden" name="ticketId" value={ticketId}/>
      <p className="text-sm font-medium">How was your support experience?</p>
      <label className="grid gap-1 text-xs">Rating<select name="rating" defaultValue={String(initialRating??5)} className="h-9 border border-input bg-background px-2"><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Okay</option><option value="2">2 — Poor</option><option value="1">1 — Very poor</option></select></label>
      <label className="grid gap-1 text-xs">Optional feedback<textarea name="comment" defaultValue={initialComment??""} maxLength={2000} rows={2} className="border border-input bg-background p-2"/></label>
      <button type="submit" className="h-9 justify-self-start border border-border px-3 text-xs">Save feedback</button>
    </form>
  );
}
