-- ReelMates: chat, private groups, formats, favorites, want-to-see list and the line game.
-- Paste into Supabase > SQL Editor > Run. It only adds things: no table, column or row is deleted.
-- It all succeeds or nothing changes, and it is safe to run twice.
begin;

-- 1. New columns -------------------------------------------------------------
alter table public.reviews  add column if not exists seen_format text
  check (seen_format in ('IMAX','70mm','35mm','Dolby','Regular theater','At home'));
alter table public.reviews  add column if not exists rewatch boolean not null default false;
alter table public.profiles add column if not exists favorites jsonb not null default '[]'::jsonb;
alter table public.groups   add column if not exists is_private boolean not null default false;
alter table public.groups   add column if not exists kind text not null default 'Friends';
alter table public.outings  add column if not exists group_id uuid references public.groups(id) on delete cascade;

-- 2. New tables --------------------------------------------------------------
create table if not exists public.watchlist (
  user_id uuid not null references public.profiles(id) on delete cascade,
  tmdb_id integer not null, movie_title text not null, poster_path text,
  created_at timestamptz not null default now(), primary key (user_id, tmdb_id));

create table if not exists public.group_requests (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (group_id, user_id));

create table if not exists public.group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 1000),
  spoiler boolean not null default false,
  tmdb_id integer, movie_title text, poster_path text,
  outing_id uuid references public.outings(id) on delete set null,
  created_at timestamptz not null default now(),
  check (body <> '' or tmdb_id is not null));
create index if not exists group_messages_by_group on public.group_messages (group_id, created_at desc);

create table if not exists public.group_message_votes (
  message_id uuid not null references public.group_messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (message_id, user_id));

create table if not exists public.message_reports (
  message_id uuid not null references public.group_messages(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (message_id, reporter_id));

create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id));

create table if not exists public.movie_quotes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  line text not null check (char_length(line) between 3 and 160),
  tmdb_id integer not null, movie_title text not null, poster_path text,
  created_at timestamptz not null default now());

create table if not exists public.quiz_answers (
  user_id uuid not null references public.profiles(id) on delete cascade,
  key text not null check (char_length(key) <= 60),
  correct boolean not null,
  created_at timestamptz not null default now(), primary key (user_id, key));

-- 3. Helper checks used by the access rules ----------------------------------
create or replace function public.is_group_member(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members where group_id = gid and user_id = (select auth.uid())) $$;

create or replace function public.is_group_admin(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.groups where id = gid and admin_id = (select auth.uid())) $$;

create or replace function public.is_group_open(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.groups where id = gid and not is_private) $$;

create or replace function public.can_see_outing(oid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.outings o where o.id = oid and (o.group_id is null
    or o.creator_id = (select auth.uid()) or public.is_group_member(o.group_id))) $$;

create or replace function public.approve_group_request(gid uuid, uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_group_admin(gid) then raise exception 'Only the group admin can do this'; end if;
  delete from public.group_requests where group_id = gid and user_id = uid;
  if not found then raise exception 'That request is gone'; end if;
  if not exists (select 1 from public.group_members where group_id = gid and user_id = uid) then
    insert into public.group_members (group_id, user_id) values (gid, uid);
  end if;
end $$;
revoke all on function public.approve_group_request(uuid, uuid) from public, anon;
grant execute on function public.approve_group_request(uuid, uuid) to authenticated;
grant execute on function public.is_group_member(uuid), public.is_group_admin(uuid), public.is_group_open(uuid), public.can_see_outing(uuid) to anon, authenticated;

-- 4. Access rules ------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.reviews enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.outings enable row level security;
alter table public.outing_attendees enable row level security;
alter table public.watchlist enable row level security;
alter table public.group_requests enable row level security;
alter table public.group_messages enable row level security;
alter table public.group_message_votes enable row level security;
alter table public.message_reports enable row level security;
alter table public.user_blocks enable row level security;
alter table public.movie_quotes enable row level security;
alter table public.quiz_answers enable row level security;

do $$ declare p record; begin
  for p in select policyname, tablename from pg_policies where schemaname = 'public' and policyname like 'rm\_%' loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- Existing tables: keep what the app does today, and add "edit your own".
create policy rm_profiles_read   on public.profiles for select using (true);
create policy rm_profiles_insert on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy rm_profiles_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy rm_reviews_read    on public.reviews for select using (true);
create policy rm_reviews_insert  on public.reviews for insert to authenticated with check (author_id = (select auth.uid()));
create policy rm_reviews_update  on public.reviews for update to authenticated using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy rm_reviews_delete  on public.reviews for delete to authenticated using (author_id = (select auth.uid()));
create policy rm_groups_read     on public.groups for select to authenticated using (true);
create policy rm_groups_insert   on public.groups for insert to authenticated with check (admin_id = (select auth.uid()));
create policy rm_members_read    on public.group_members for select to authenticated using (true);
create policy rm_members_insert  on public.group_members for insert to authenticated with check (user_id = (select auth.uid()));
create policy rm_members_delete  on public.group_members for delete to authenticated using (user_id = (select auth.uid()) or public.is_group_admin(group_id));
create policy rm_outings_read    on public.outings for select to authenticated using (true);
create policy rm_outings_insert  on public.outings for insert to authenticated with check (creator_id = (select auth.uid()));
create policy rm_going_read      on public.outing_attendees for select to authenticated using (true);
create policy rm_going_insert    on public.outing_attendees for insert to authenticated with check (user_id = (select auth.uid()));
create policy rm_going_delete    on public.outing_attendees for delete to authenticated using (user_id = (select auth.uid()));

-- "Restrictive" rules win over any older, looser rule, so private groups stay private.
create policy rm_x_members_read   on public.group_members as restrictive for select using (public.is_group_open(group_id) or public.is_group_member(group_id) or public.is_group_admin(group_id) or user_id = (select auth.uid()));
create policy rm_x_members_insert on public.group_members as restrictive for insert with check (user_id = (select auth.uid()) and (public.is_group_open(group_id) or public.is_group_admin(group_id)));
create policy rm_x_members_update on public.group_members as restrictive for update using (false);
create policy rm_x_outings_read   on public.outings as restrictive for select using (group_id is null or creator_id = (select auth.uid()) or public.is_group_member(group_id));
create policy rm_x_outings_insert on public.outings as restrictive for insert with check (creator_id = (select auth.uid()) and (group_id is null or public.is_group_member(group_id)));
create policy rm_x_going_read     on public.outing_attendees as restrictive for select using (public.can_see_outing(outing_id));
create policy rm_x_going_insert   on public.outing_attendees as restrictive for insert with check (user_id = (select auth.uid()) and public.can_see_outing(outing_id));

-- New tables.
create policy rm_watch_own       on public.watchlist for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy rm_requests_read   on public.group_requests for select to authenticated using (user_id = (select auth.uid()) or public.is_group_admin(group_id));
create policy rm_requests_insert on public.group_requests for insert to authenticated with check (user_id = (select auth.uid()) and not public.is_group_member(group_id));
create policy rm_requests_delete on public.group_requests for delete to authenticated using (user_id = (select auth.uid()) or public.is_group_admin(group_id));
create policy rm_messages_read   on public.group_messages for select to authenticated using (public.is_group_member(group_id));
create policy rm_messages_insert on public.group_messages for insert to authenticated with check (user_id = (select auth.uid()) and public.is_group_member(group_id) and (outing_id is null or public.can_see_outing(outing_id)));
create policy rm_messages_delete on public.group_messages for delete to authenticated using (public.is_group_member(group_id) and (user_id = (select auth.uid()) or public.is_group_admin(group_id)));
create policy rm_votes_read      on public.group_message_votes for select to authenticated using (exists (select 1 from public.group_messages m where m.id = message_id));
create policy rm_votes_insert    on public.group_message_votes for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.group_messages m where m.id = message_id));
create policy rm_votes_delete    on public.group_message_votes for delete to authenticated using (user_id = (select auth.uid()));
create policy rm_reports_read    on public.message_reports for select to authenticated using (reporter_id = (select auth.uid()) or exists (select 1 from public.group_messages m where m.id = message_id and public.is_group_admin(m.group_id)));
create policy rm_reports_insert  on public.message_reports for insert to authenticated with check (reporter_id = (select auth.uid()) and exists (select 1 from public.group_messages m where m.id = message_id));
create policy rm_blocks_own      on public.user_blocks for all to authenticated using (blocker_id = (select auth.uid())) with check (blocker_id = (select auth.uid()));
create policy rm_quotes_read     on public.movie_quotes for select to authenticated using (true);
create policy rm_quotes_insert   on public.movie_quotes for insert to authenticated with check (author_id = (select auth.uid()));
create policy rm_quotes_delete   on public.movie_quotes for delete to authenticated using (author_id = (select auth.uid()));
create policy rm_quiz_read       on public.quiz_answers for select to authenticated using (true);
create policy rm_quiz_insert     on public.quiz_answers for insert to authenticated with check (user_id = (select auth.uid()));

grant select, insert, delete on public.watchlist, public.group_requests, public.group_messages, public.group_message_votes, public.user_blocks, public.movie_quotes to authenticated;
grant select, insert on public.message_reports, public.quiz_answers to authenticated;

-- 5. Live chat updates -------------------------------------------------------
do $$ declare t text; begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['group_messages', 'group_message_votes'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

commit;
notify pgrst, 'reload schema';

-- Every row should say true. If one says false, that table is unprotected.
select tablename as "table", rowsecurity as "protected" from pg_tables where schemaname = 'public' order by 2, 1;
