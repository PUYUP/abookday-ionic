-- Covers of private books live in their own bucket, readable only by the owner.
-- Covers of public books stay in the public bucket "book-covers".
--
-- Run this BEFORE deploying the app version that uses the new bucket.
-- Safe to run more than once. Moves no files: the app does that while syncing.

begin;

insert into storage.buckets (id, name, public)
values ('book-covers-private', 'book-covers-private', false)
on conflict (id) do update set public = false;

-- Files are stored as covers/<user id>/<book id>.<ext>
drop policy if exists "private covers: owner only" on storage.objects;
create policy "private covers: owner only"
  on storage.objects
  for all
  to authenticated
  using (
    bucket_id = 'book-covers-private'
    and (storage.foldername(name))[1] = 'covers'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'book-covers-private'
    and (storage.foldername(name))[1] = 'covers'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

-- Keeps the new bucket closed even if an existing policy covers every bucket
drop policy if exists "private covers: never for others" on storage.objects;
create policy "private covers: never for others"
  on storage.objects
  as restrictive
  for all
  to public
  using (
    bucket_id <> 'book-covers-private'
    or (storage.foldername(name))[2] = (select auth.uid())::text
  )
  with check (
    bucket_id <> 'book-covers-private'
    or (storage.foldername(name))[2] = (select auth.uid())::text
  );

-- Deleting needs both select and delete. The app removes the public copy
-- when a book becomes private.
drop policy if exists "public covers: owner can list own" on storage.objects;
create policy "public covers: owner can list own"
  on storage.objects for select to authenticated
  using (bucket_id = 'book-covers' and (storage.foldername(name))[2] = (select auth.uid())::text);

drop policy if exists "public covers: owner can delete own" on storage.objects;
create policy "public covers: owner can delete own"
  on storage.objects for delete to authenticated
  using (bucket_id = 'book-covers' and (storage.foldername(name))[2] = (select auth.uid())::text);

commit;
