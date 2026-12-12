-- Storage buckets and policies.
-- Object paths always start with the owner's user id: "<uid>/<random>.<ext>".
--  avatars             public   profile photos only
--  request-photos      private  visible to the request owner, booking parties, and signed-in users while the request is open
--  credentials         private  owner + admins only (signed URLs, short expiry)
--  identity-documents  private  owner + admins only; deleted after review

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('request-photos', 'request-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('credentials', 'credentials', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('identity-documents', 'identity-documents', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- avatars ------------------------------------------------------------------
create policy "avatars: owner uploads" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: owner updates" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: owner deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- request-photos -------------------------------------------------------------
create policy "request photos: owner uploads" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'request-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "request photos: owner deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'request-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "request photos: visible with request" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'request-photos' and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.service_requests r
        where name = any (r.photo_paths)
          and (r.status = 'open' or public.is_request_party(r.id) or public.is_admin())
      )
    )
  );

-- credentials ----------------------------------------------------------------
create policy "credentials: owner uploads" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'credentials' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "credentials: owner or admin reads" on storage.objects
  for select to authenticated
  using (bucket_id = 'credentials' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));
create policy "credentials: owner deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'credentials' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- identity-documents ---------------------------------------------------------
create policy "identity docs: owner uploads" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'identity-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "identity docs: owner or admin reads" on storage.objects
  for select to authenticated
  using (bucket_id = 'identity-documents' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));
create policy "identity docs: owner or admin deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'identity-documents' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));
