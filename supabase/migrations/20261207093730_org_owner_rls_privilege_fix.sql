-- Check organization ownership without granting clients direct access to owner_id.
create or replace function private.is_org_owner(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.organizations o
    where o.id = p_organization_id
      and o.owner_id = (select auth.uid())
  );
$$;

revoke all on function private.is_org_owner(uuid) from public;
revoke all on function private.is_org_owner(uuid) from anon;
grant usage on schema private to authenticated;
grant execute on function private.is_org_owner(uuid) to authenticated;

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
    and private.is_org_owner(organization_id)
  )
);
