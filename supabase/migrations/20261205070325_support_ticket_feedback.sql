create table if not exists public.support_ticket_feedback (
 ticket_id uuid primary key references public.support_tickets(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 rating smallint not null check(rating between 1 and 5),
 comment text check(comment is null or length(comment)<=2000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists support_ticket_feedback_user_idx on public.support_ticket_feedback(user_id,created_at desc);
alter table public.support_ticket_feedback enable row level security;
revoke all on public.support_ticket_feedback from anon,authenticated;
grant select on public.support_ticket_feedback to authenticated;
drop policy if exists support_ticket_feedback_select on public.support_ticket_feedback;
create policy support_ticket_feedback_select on public.support_ticket_feedback for select to authenticated
using(user_id=(select auth.uid()) or private.has_admin_permission((select auth.uid()),'admin.support.read'));

create or replace function private.submit_support_ticket_feedback(p_ticket_id uuid,p_rating smallint,p_comment text)
returns void language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare v_actor uuid:=auth.uid(); v_ticket public.support_tickets%rowtype;
begin
 if v_actor is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_rating is null or p_rating<1 or p_rating>5 or length(coalesce(p_comment,''))>2000 then
  raise exception 'Rating must be 1–5 and feedback must not exceed 2,000 characters' using errcode='22023';
 end if;
 select * into v_ticket from public.support_tickets where id=p_ticket_id for update;
 if not found or v_ticket.created_by<>v_actor then raise exception 'Support ticket not found' using errcode='P0002'; end if;
 if v_ticket.status not in ('resolved','closed') then raise exception 'Feedback is available after a ticket is resolved or closed' using errcode='23514'; end if;
 insert into public.support_ticket_feedback(ticket_id,user_id,rating,comment)
 values(p_ticket_id,v_actor,p_rating,nullif(trim(p_comment),''))
 on conflict(ticket_id) do update set rating=excluded.rating,comment=excluded.comment,updated_at=now();
end;
$$;
create or replace function public.submit_support_ticket_feedback(ticket_id uuid,rating smallint,comment text)
returns void language sql security invoker set search_path=pg_catalog,private
as $$ select private.submit_support_ticket_feedback(ticket_id,rating,comment); $$;
revoke all on function private.submit_support_ticket_feedback(uuid,smallint,text) from public,anon;
grant execute on function private.submit_support_ticket_feedback(uuid,smallint,text) to authenticated;
revoke all on function public.submit_support_ticket_feedback(uuid,smallint,text) from public,anon;
grant execute on function public.submit_support_ticket_feedback(uuid,smallint,text) to authenticated;
