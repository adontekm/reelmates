-- A picture or GIF on a review. Deletes nothing, and it is safe to run more than once.
begin;
alter table public.reviews add column if not exists meme text;
alter table public.reviews drop constraint if exists rm_meme;
-- Only a file from the person's own folder, so nobody can point at another site.
alter table public.reviews add constraint rm_meme check (meme is null or meme ~ ('^' || author_id::text || '/[0-9]+\.(jpg|gif)$'));
-- True when there's something to read or look at, not just stars.
alter table public.reviews add column if not exists said boolean generated always as (coalesce(content, '') <> '' or meme is not null) stored;
create index if not exists reviews_said on public.reviews (created_at desc) where said;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('memes', 'memes', true, 5242880, array['image/jpeg', 'image/gif'])
  on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists rm_memes_add on storage.objects;
drop policy if exists rm_memes_see on storage.objects;
drop policy if exists rm_memes_remove on storage.objects;
create policy rm_memes_add on storage.objects for insert to authenticated with check (bucket_id = 'memes' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.passed_two_step()));
create policy rm_memes_see on storage.objects for select to authenticated using (bucket_id = 'memes' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.passed_two_step()));
create policy rm_memes_remove on storage.objects for delete to authenticated using (bucket_id = 'memes' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.passed_two_step()));
commit;
notify pgrst, 'reload schema';

-- ready should say true.
select 'review memes' as "update", (select count(*) from pg_policies where schemaname = 'storage' and policyname like 'rm\_memes\_%') = 3 as "ready";
