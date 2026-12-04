-- Break recursive RLS evaluation for conversations and participants.
create or replace function private.is_conversation_participant(cid uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.conversation_participants cp
    where cp.conversation_id = cid
      and cp.user_id = uid
  );
$$;

revoke all on function private.is_conversation_participant(uuid, uuid) from public;
grant execute on function private.is_conversation_participant(uuid, uuid) to anon, authenticated;

drop policy if exists conversations_select on public.conversations;
create policy conversations_select on public.conversations for select
using (
  private.is_conversation_participant(id, (select auth.uid()))
  or private.is_platform_admin((select auth.uid()))
);

drop policy if exists conversation_participants_select on public.conversation_participants;
create policy conversation_participants_select on public.conversation_participants for select
using (
  user_id = (select auth.uid())
  or private.is_conversation_participant(conversation_id, (select auth.uid()))
  or private.is_platform_admin((select auth.uid()))
);
