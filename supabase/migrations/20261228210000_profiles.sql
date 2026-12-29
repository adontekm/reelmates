-- Profiles: up to three film roles (optional), up to three work links, four genres everyone can see, and a photo.
-- It deletes nothing, and it is safe to run more than once.
begin;

create or replace function public.links_ok(list text[]) returns boolean language sql immutable set search_path = '' as $$
  select cardinality(list) <= 3 and not exists (select 1 from unnest(list) l where l is null or char_length(l) > 200 or l !~ '^https://[^\s/@]+\.[^\s/@]+(/\S*)?$') $$;

alter table public.profiles
  add column if not exists roles text[] not null default '{}',
  add column if not exists links text[] not null default '{}',
  add column if not exists genres text[] not null default '{}';

alter table public.profiles drop constraint if exists rm_roles, drop constraint if exists rm_links, drop constraint if exists rm_genres,
  drop constraint if exists rm_city, drop constraint if exists rm_photo;
alter table public.profiles
  add constraint rm_roles check (cardinality(roles) <= 3 and roles <@ array['Actor','Animator','Cinematographer','Composer','Costume','Director','Editor','Gaffer','Makeup','Producer','Production design','Sound','VFX','Writer']),
  add constraint rm_links check (public.links_ok(links)),
  add constraint rm_genres check (cardinality(genres) <= 4 and genres <@ array['Action','Adventure','Animation','Comedy','Crime','Documentary','Drama','Fantasy','Horror','Mystery','Romance','Sci-Fi','Thriller','War','Western']),
  add constraint rm_city check (char_length(location) <= 60),
  -- Only a photo from the person's own folder, so nobody can point their picture at another site.
  add constraint rm_photo check (avatar_url is null or avatar_url ~ ('^' || id::text || '/[0-9]+\.jpg$'));

-- The first four genres people picked at signup, which that page says will show on their profile.
update public.profiles p set genres = array(
  select g.v from jsonb_array_elements_text(u.raw_user_meta_data->'genres') with ordinality g(v, n)
  where g.v = any (array['Action','Adventure','Animation','Comedy','Crime','Documentary','Drama','Fantasy','Horror','Mystery','Romance','Sci-Fi','Thriller','War','Western']) order by g.n limit 4)
from auth.users u where u.id = p.id and p.genres = '{}' and jsonb_typeof(u.raw_user_meta_data->'genres') = 'array';

-- Where photos are kept. Anyone can see one. People can only add to and remove from their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('avatars', 'avatars', true, 1048576, array['image/jpeg'])
  on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists rm_avatars_add on storage.objects;
drop policy if exists rm_avatars_see on storage.objects;
drop policy if exists rm_avatars_remove on storage.objects;
create policy rm_avatars_add on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.passed_two_step()));
create policy rm_avatars_see on storage.objects for select to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.passed_two_step()));
create policy rm_avatars_remove on storage.objects for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.passed_two_step()));

commit;
notify pgrst, 'reload schema';

-- ready should say true.
select 'profiles' as "update", (select count(*) from pg_policies where schemaname = 'storage' and policyname like 'rm\_avatars\_%') = 3 and exists (select 1 from storage.buckets where id = 'avatars') as "ready";
