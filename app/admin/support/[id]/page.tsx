import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/shared/page";
import { SupportMessageForm, SupportTicketUpdateForm } from "@/components/admin/support-ticket-forms";
import { hasAdminPermission, requireAdminPermission } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminSupportTicketPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPermission("admin.support.read");
  const { id } = await params;
  const canManage = await hasAdminPermission("admin.support.manage");
  const admin = createAdminClient();
  const [{ data: ticket, error }, { data: messages }, { data: roleAssignments }, { data: feedback }] = await Promise.all([
    admin.from("support_tickets").select("*").eq("id", id).maybeSingle(),
    admin.from("support_ticket_messages").select("id,sender_id,body,is_internal,created_at,attachment_paths").eq("ticket_id", id).order("created_at"),
    canManage ? admin.from("admin_user_roles").select("user_id,role:admin_roles(role_key)") : Promise.resolve({ data: [] }),
    admin.from("support_ticket_feedback").select("rating,comment,created_at").eq("ticket_id",id).maybeSingle(),
  ]);
  if (!ticket) notFound();
  const messagesWithAttachments=await Promise.all((messages??[]).map(async(message)=>{
    const paths=(message.attachment_paths??[]) as string[];
    const attachments=await Promise.all(paths.map(async(path)=>{
      const {data}=await admin.storage.from("support-ticket-attachments").createSignedUrl(path,60);
      return {name:path.split("/").at(-1)??"Attachment",url:data?.signedUrl??null};
    }));
    return {...message,attachments};
  }));
  const firstPublicResponse=messagesWithAttachments.find((message)=>!message.is_internal&&message.sender_id!==ticket.created_by);
  const formatDuration=(milliseconds:number)=>{
    const minutes=Math.max(0,Math.floor(milliseconds/60000));
    if(minutes<60) return `${minutes} min`;
    const hours=Math.floor(minutes/60);
    const remaining=minutes%60;
    if(hours<24) return `${hours}h ${remaining}m`;
    return `${Math.floor(hours/24)}d ${hours%24}h`;
  };
  const firstResponseLabel=firstPublicResponse?formatDuration(new Date(firstPublicResponse.created_at).getTime()-new Date(ticket.created_at).getTime()):"Awaiting first response";
  const resolutionLabel=ticket.resolved_at?formatDuration(new Date(ticket.resolved_at).getTime()-new Date(ticket.created_at).getTime()):"Not resolved";
  const supportUserIds = (roleAssignments ?? []).filter((row) => {
    const role = row.role as unknown as { role_key: string } | null;
    return role && ["support_agent","platform_admin","platform_super_admin"].includes(role.role_key);
  }).map((row) => row.user_id);
  const { data: agents } = canManage && supportUserIds.length
    ? await admin.from("profiles").select("id,full_name,contact_email").in("id", supportUserIds).order("full_name").limit(200)
    : { data: [] };

  return (
    <div className="space-y-6">
      <Link href="/admin/support" className="text-sm underline">Back to support queue</Link>
      <SectionHeading eyebrow={`Support ticket #${ticket.ticket_number}`} title={ticket.subject} description={`${ticket.category} · Created ${new Date(ticket.created_at).toLocaleString()}`} />
      {error ? <p role="alert" className="text-sm text-destructive">{error.message}</p> : null}
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Card><CardContent className="p-5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Original request</p>
            <p className="mt-3 whitespace-pre-wrap text-sm">{ticket.description}</p>
            <p className="mt-3 break-all text-xs text-muted-foreground">Requester ID: {ticket.created_by}</p>
          </CardContent></Card>
          <Card><CardContent className="p-5">
            <h2 className="font-serif text-2xl">Conversation history</h2>
            <div className="mt-4 space-y-3">
              {messagesWithAttachments.map((message) => (
                <div key={message.id} className={message.is_internal ? "border border-amber-500/40 bg-amber-500/5 p-3" : "border border-border p-3"}>
                  <div className="flex flex-wrap justify-between gap-2"><p className="text-xs text-muted-foreground">{message.is_internal ? "Internal note" : `Sender ${message.sender_id}`}</p><p className="text-xs text-muted-foreground">{new Date(message.created_at).toLocaleString()}</p></div>
                  <p className="mt-2 whitespace-pre-wrap text-sm">{message.body}</p>
                  {message.attachments.length?<div className="mt-2 flex flex-wrap gap-3">{message.attachments.map((attachment,index)=>attachment.url?<a key={index} href={attachment.url} target="_blank" rel="noreferrer" className="text-xs underline">{attachment.name}</a>:<span key={index} className="text-xs text-destructive">Attachment unavailable</span>)}</div>:null}
                </div>
              ))}
              {messagesWithAttachments.length === 0 ? <p className="text-sm text-muted-foreground">No messages yet.</p> : null}
            </div>
          </CardContent></Card>
          {canManage ? <Card><CardContent className="p-5"><h2 className="mb-4 font-serif text-2xl">Reply or add an internal note</h2><SupportMessageForm ticketId={ticket.id} allowInternal /></CardContent></Card> : null}
        </div>
        <div className="space-y-4">
          <Card><CardContent className="p-5">
            <h2 className="mb-4 font-serif text-2xl">Ticket controls</h2>
            <div className="mb-4 flex flex-wrap gap-2 text-xs"><span className="border border-border px-2 py-1 capitalize">{ticket.status.replaceAll("_"," ")}</span><span className="border border-border px-2 py-1 capitalize">{ticket.priority}</span></div>
            {feedback?<div className="mb-4 border-b border-border pb-4"><p className="text-xs text-muted-foreground">Requester satisfaction</p><p className="mt-1 text-sm font-medium">{feedback.rating}/5</p>{feedback.comment?<p className="mt-1 text-sm text-muted-foreground">{feedback.comment}</p>:null}</div>:null}
            <dl className="mb-4 grid gap-2 border-b border-border pb-4 text-xs sm:grid-cols-2"><div><dt className="text-muted-foreground">First public response</dt><dd className="mt-1">{firstResponseLabel}</dd></div><div><dt className="text-muted-foreground">Time to resolution</dt><dd className="mt-1">{resolutionLabel}</dd></div></dl>
            {canManage ? <SupportTicketUpdateForm ticketId={ticket.id} status={ticket.status} priority={ticket.priority} assignedTo={ticket.assigned_to} assignees={agents ?? []} /> : <p className="text-sm text-muted-foreground">This role can read tickets but cannot change assignments or status.</p>}
          </CardContent></Card>
        </div>
      </div>
    </div>
  );
}
