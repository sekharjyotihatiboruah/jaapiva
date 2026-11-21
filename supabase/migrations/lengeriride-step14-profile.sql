-- Jaapiva Step 14: profile photo and short bio.
-- Run ONCE in Supabase: SQL Editor > New query > paste all > Run.

------------------------------------------------------------
-- 1. NEW PROFILE FIELDS
------------------------------------------------------------
alter table public.profiles add column avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500);
alter table public.profiles add column bio text check (bio is null or char_length(bio) <= 140);

-- Users may edit only these columns on their own profile (never is_suspended).
revoke update on public.profiles from authenticated;
grant update (display_name, avatar_url, bio) on public.profiles to authenticated;

------------------------------------------------------------
-- 2. PHOTO STORAGE
--    Public links: anyone who has the exact link can open a photo, but links are shown only to signed-in users.
--    Each person can add, replace or delete files only inside their own folder.
------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 300000, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "avatars insert own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars select own folder" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars update own folder" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
