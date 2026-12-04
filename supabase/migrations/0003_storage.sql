-- Storage buckets and policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif']),
  ('organization-assets', 'organization-assets', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml']),
  ('project-media', 'project-media', true, 10485760, array['image/jpeg','image/png','image/webp','image/gif']),
  ('project-documents', 'project-documents', false, 52428800, array['application/pdf','image/jpeg','image/png','image/webp','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','text/plain']),
  ('project-models', 'project-models', false, 104857600, array['model/gltf-binary','model/gltf+json','application/octet-stream','application/json'])
on conflict (id) do update set public = excluded.public;

-- Storage RLS policies
drop policy if exists avatars_public_read on storage.objects;
create policy avatars_public_read on storage.objects for select using (bucket_id in ('avatars','organization-assets','project-media'));
drop policy if exists avatars_auth_write on storage.objects;
create policy avatars_auth_write on storage.objects for insert with check (bucket_id in ('avatars','organization-assets','project-media') and auth.role() = 'authenticated');
drop policy if exists avatars_owner_update on storage.objects;
create policy avatars_owner_update on storage.objects for update using (bucket_id in ('avatars','organization-assets','project-media') and owner = auth.uid());
drop policy if exists avatars_owner_delete on storage.objects;
create policy avatars_owner_delete on storage.objects for delete using (bucket_id in ('avatars','organization-assets','project-media') and owner = auth.uid());

-- Private buckets: project members only (path convention: projectId/...)
drop policy if exists project_documents_read on storage.objects;
create policy project_documents_read on storage.objects for select using (
  bucket_id in ('project-documents','project-models')
  and (
    public.is_platform_admin(auth.uid())
    or public.is_project_member((storage.foldername(name))[1]::uuid, auth.uid())
  )
);
drop policy if exists project_documents_insert on storage.objects;
create policy project_documents_insert on storage.objects for insert with check (
  bucket_id in ('project-documents','project-models')
  and auth.role() = 'authenticated'
  and (
    public.is_platform_admin(auth.uid())
    or public.is_project_member((storage.foldername(name))[1]::uuid, auth.uid())
  )
);
drop policy if exists project_documents_delete on storage.objects;
create policy project_documents_delete on storage.objects for delete using (
  bucket_id in ('project-documents','project-models')
  and (
    public.is_platform_admin(auth.uid())
    or public.can_manage_project((storage.foldername(name))[1]::uuid, auth.uid())
  )
);
