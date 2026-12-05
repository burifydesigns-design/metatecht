import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { createSupportTicketAction, sendSupportTicketMessageAction } from "@/lib/actions/support";
import { SupportFeedbackForm } from "@/components/support/support-feedback-form";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function UserSupportPage({searchParams}:{searchParams:Promise<{attachmentError?:string}>}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/app/support");
  const {attachmentError}=await searchParams;
  const { data: tickets, error } = await supabase.from("support_tickets")
    .select("id,ticket_number,subject,category,status,priority,created_at,last_message_at")
    .eq("created_by", user.id).order("updated_at", { ascending: false }).limit(50);
  const ticketIds = (tickets ?? []).map((ticket) => ticket.id);
  const { data: feedback } = ticketIds.length
    ? await supabase.from("support_ticket_feedback").select("ticket_id,rating,comment").in("ticket_id",ticketIds)
    : {data:[]};
  const feedbackByTicket=new Map((feedback??[]).map((item)=>[item.ticket_id,item]));
  const { data: messages } = ticketIds.length
    ? await supabase.from("support_ticket_messages").select("id,ticket_id,sender_id,body,created_at,attachment_paths")
      .in("ticket_id", ticketIds).eq("is_internal", false).order("created_at")
    : { data: [] };
  const messagesWithAttachments=await Promise.all((messages??[]).map(async(message)=>{
    const paths=(message.attachment_paths??[]) as string[];
    const attachments=await Promise.all(paths.map(async(path)=>{
      const {data}=await supabase.storage.from("support-ticket-attachments").createSignedUrl(path,60);
      return {name:path.split("/").at(-1)??"Attachment",url:data?.signedUrl??null};
    }));
    return {...message,attachments};
  }));
  const messagesByTicket = new Map<string, typeof messagesWithAttachments>();
  for (const message of messagesWithAttachments) {
    messagesByTicket.set(message.ticket_id, [...(messagesByTicket.get(message.ticket_id) ?? []), message]);
  }

  return (
    <div className="space-y-8">
      <SectionHeading eyebrow="Help centre" title="Support requests" description="Create a support request and follow the conversation with the Metatecht support team. Attachments are private, limited to five files and 20 MB total." />
      {attachmentError?<p role="status" className="border border-amber-500/40 bg-amber-500/5 p-3 text-sm">Your ticket was created, but one or more attachments could not be uploaded. You can attach them in a reply.</p>:null}
      <Card><CardContent className="p-5">
        <h2 className="font-serif text-2xl">Create a ticket</h2>
        <form action={createSupportTicketAction} encType="multipart/form-data" className="mt-4 grid gap-3">
          <label className="grid gap-1 text-sm">Subject<input name="subject" minLength={4} maxLength={180} required className="h-10 border border-input bg-background px-3" /></label>
          <label className="grid gap-1 text-sm">Category<select name="category" className="h-10 border border-input bg-background px-3"><option value="general">General</option><option value="account">Account access</option><option value="verification">Verification</option><option value="project">Project</option><option value="organisation">Organisation</option><option value="billing">Billing</option><option value="safety">Safety or abuse report</option></select></label>
          <label className="grid gap-1 text-sm">Describe the issue<textarea name="description" minLength={10} maxLength={10000} required className="min-h-28 border border-input bg-background p-3" /></label>
          <label className="grid gap-1 text-sm">Attachments (optional)<input type="file" name="attachments" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.doc,.docx,.xls,.xlsx,.ppt,.pptx" className="text-sm file:mr-3 file:border file:border-border file:bg-background file:px-3 file:py-2"/></label>
          <p className="text-xs text-muted-foreground">PDF, images, text and Office documents. Maximum five files, 10 MB each and 20 MB total.</p>
          <button type="submit" className="h-10 justify-self-start bg-primary px-4 text-sm text-primary-foreground">Submit support request</button>
        </form>
      </CardContent></Card>
      <div className="space-y-4">
        <h2 className="font-serif text-2xl">Your requests</h2>
        {error ? <p role="alert" className="text-sm text-destructive">{error.message}</p> : null}
        {(tickets ?? []).map((ticket) => (
          <Card key={ticket.id}><CardContent className="space-y-4 p-5">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-medium">#{ticket.ticket_number} · {ticket.subject}</h3><p className="text-xs text-muted-foreground">{ticket.category} · {new Date(ticket.created_at).toLocaleDateString()}</p></div><span className="border border-border px-2 py-1 text-xs capitalize">{ticket.status.replaceAll("_"," ")}</span></div>
            <div className="space-y-2">
              {(messagesByTicket.get(ticket.id) ?? []).map((message) => <div key={message.id} className="border border-border p-3"><p className="text-xs text-muted-foreground">{message.sender_id === user.id ? "You" : "Support team"} · {new Date(message.created_at).toLocaleString()}</p><p className="mt-2 whitespace-pre-wrap text-sm">{message.body}</p>{message.attachments.length?<div className="mt-2 flex flex-wrap gap-3">{message.attachments.map((attachment,index)=>attachment.url?<a key={index} href={attachment.url} target="_blank" rel="noreferrer" className="text-xs underline">{attachment.name}</a>:<span key={index} className="text-xs text-destructive">Attachment unavailable</span>)}</div>:null}</div>)}
            </div>
            {ticket.status === "closed" || ticket.status === "resolved" ? (
              <SupportFeedbackForm ticketId={ticket.id} initialRating={feedbackByTicket.get(ticket.id)?.rating} initialComment={feedbackByTicket.get(ticket.id)?.comment}/>
            ) : null}
            {(
              <form action={sendSupportTicketMessageAction} encType="multipart/form-data" className="grid gap-2">
                <input type="hidden" name="ticketId" value={ticket.id} />
                <textarea name="body" required maxLength={10000} className="min-h-20 border border-input bg-background p-3" placeholder="Add information or reply..." />
                <label className="grid gap-1 text-xs">Attachments<input type="file" name="attachments" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.doc,.docx,.xls,.xlsx,.ppt,.pptx" className="text-xs"/></label>
                <p className="text-xs text-muted-foreground">{ticket.status === "closed" || ticket.status === "resolved" ? "Sending a reply will reopen this ticket." : "Your reply will be added to the conversation."}</p>
                <button type="submit" className="h-9 justify-self-start border border-border px-3 text-sm">Send reply</button>
              </form>
            )}
          </CardContent></Card>
        ))}
        {!error && (tickets ?? []).length === 0 ? <p className="text-sm text-muted-foreground">You have not created any support requests.</p> : null}
      </div>
    </div>
  );
}
