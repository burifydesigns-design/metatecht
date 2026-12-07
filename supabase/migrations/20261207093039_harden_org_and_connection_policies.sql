-- Close two authorization gaps found in the live Metatecht database.
-- 1. Allow an organization owner to establish their own initial owner membership.
-- 2. Limit connection responses to the addressee and prevent participants from
--    rewriting the identity fields of a connection.

begin;

drop policy if exists organization_members_insert on public.organization_members;
create policy organization_members_insert
on public.organization_members
for insert
to authenticated
with check (
  private.is_platform_admin(auth.uid())
  or private.has_org_role(
    organization_id,
    auth.uid(),
    array['owner','administrator']::public.org_role[]
  )
  or (
    user_id = auth.uid()
    and role = 'owner'
    and exists (
      select 1
      from public.organizations o
      where o.id = organization_members.organization_id
        and o.owner_id = auth.uid()
    )
  )
);

drop policy if exists connections_update on public.connections;
create policy connections_update
on public.connections
for update
to authenticated
using (
  requester_id = auth.uid()
  or addressee_id = auth.uid()
  or private.is_platform_admin(auth.uid())
)
with check (
  (requester_id = auth.uid() and status = 'withdrawn')
  or (addressee_id = auth.uid() and status in ('accepted','declined'))
  or private.is_platform_admin(auth.uid())
);

revoke update on table public.connections from authenticated;
revoke update (id, requester_id, addressee_id, created_at, updated_at)
  on table public.connections from authenticated;
grant update (status, responded_at) on table public.connections to authenticated;

commit;
