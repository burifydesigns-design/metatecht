-- Correct conversation membership checks. The previous policies contained
-- ambiguous correlated references that could reduce to tautologies.

create or replace function private.can_add_conversation_participant(cid uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.conversations c
    where c.id = cid
      and c.created_by = uid
  )
  or private.is_conversation_participant(cid, uid);
$$;

revoke all on function private.can_add_conversation_participant(uuid, uuid) from public;
grant execute on function private.can_add_conversation_participant(uuid, uuid) to authenticated;

drop policy if exists conversations_insert on public.conversations;
create policy conversations_insert on public.conversations for insert
with check (created_by = (select auth.uid()));

drop policy if exists conversation_participants_insert on public.conversation_participants;
create policy conversation_participants_insert on public.conversation_participants for insert
with check (
  private.can_add_conversation_participant(conversation_id, (select auth.uid()))
);

drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert
with check (
  sender_id = (select auth.uid())
  and private.is_conversation_participant(conversation_id, (select auth.uid()))
);

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select
using (
  private.is_conversation_participant(conversation_id, (select auth.uid()))
  or private.is_platform_admin((select auth.uid()))
);
