-- Weekly group pick: each member gets one vote per round. Safe to run more than once.
-- A round is named after the Friday it starts. Voting for it closes Thursday at midnight, Eastern time.
begin;

create or replace function public.next_pick_round() returns date
language sql stable set search_path = '' as $$
  select d + ((11 - extract(isodow from d)::int) % 7 + 1)
  from (select (now() at time zone 'America/New_York')::date as d) today $$;

create table if not exists public.group_pick_votes (
  group_id uuid not null references public.groups(id) on delete cascade,
  round date not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  tmdb_id integer not null,
  movie_title text not null check (char_length(movie_title) between 1 and 300),
  poster_path text check (char_length(poster_path) <= 200),
  created_at timestamptz not null default now(),
  primary key (group_id, round, user_id));

-- Ties go to the movie that got its votes first, so the time has to be ours.
create or replace function public.stamp_pick_vote() returns trigger
language plpgsql set search_path = '' as $$ begin new.created_at := now(); return new; end $$;
drop trigger if exists rm_stamp_pick_vote on public.group_pick_votes;
create trigger rm_stamp_pick_vote before insert or update on public.group_pick_votes
  for each row execute function public.stamp_pick_vote();

alter table public.group_pick_votes enable row level security;
drop policy if exists rm_picks_read on public.group_pick_votes;
drop policy if exists rm_picks_insert on public.group_pick_votes;
drop policy if exists rm_picks_update on public.group_pick_votes;
create policy rm_picks_read on public.group_pick_votes for select to authenticated using (public.is_group_member(group_id));
create policy rm_picks_insert on public.group_pick_votes for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_group_member(group_id) and round = public.next_pick_round());
create policy rm_picks_update on public.group_pick_votes for update to authenticated
  using (user_id = (select auth.uid()) and round = public.next_pick_round())
  with check (user_id = (select auth.uid()) and public.is_group_member(group_id) and round = public.next_pick_round());

revoke all on public.group_pick_votes from anon, authenticated;
grant select, insert, update on public.group_pick_votes to authenticated;
grant execute on function public.next_pick_round() to authenticated;

commit;
notify pgrst, 'reload schema';

-- One row that says true means it worked.
select tablename as "table", rowsecurity as "protected" from pg_tables where schemaname = 'public' and tablename = 'group_pick_votes';
