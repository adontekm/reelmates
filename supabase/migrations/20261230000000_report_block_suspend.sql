-- Report anything, block someone everywhere, and let the main account suspend people. Also who's online.
-- It deletes nothing, and it is safe to run more than once.
begin;

-- 1. Blocking hides both people from each other -------------------------------
create or replace function public.blocked_people() returns setof uuid language sql stable security definer set search_path = '' as $$
  select blocked_id from public.user_blocks where blocker_id = (select auth.uid())
  union select blocker_id from public.user_blocks where blocked_id = (select auth.uid()) $$;
-- Whoever runs a group still sees everyone in it. Otherwise someone could block the owner and post unseen.
create or replace function public.people_i_run() returns setof uuid language sql stable security definer set search_path = '' as $$
  select m.user_id from public.group_members m where m.group_id in (
    select id from public.groups where admin_id = (select auth.uid())
    union select group_id from public.group_members where user_id = (select auth.uid()) and co_owner) $$;
create index if not exists user_blocks_blocked on public.user_blocks (blocked_id);

create or replace function public.hidden_people() returns setof uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.profiles p where p.is_private and p.id is distinct from (select auth.uid())
    and not exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.following_id = p.id)
  union select public.blocked_people() $$;
create or replace function public.follow_rule(pid uuid) returns text language sql stable security definer set search_path = '' as $$
  select case when pid = (select auth.uid()) or pid in (select public.blocked_people()) then 'no'
    when (select is_private from public.profiles where id = pid) then 'ask' else 'ok' end $$;

drop policy if exists rm_x_profiles_read on public.profiles;
create policy rm_x_profiles_read on public.profiles as restrictive for select to public using (
  id not in (select public.blocked_people()) or id in (select public.people_i_run()));
drop policy if exists rm_x_messages_read on public.group_messages;
create policy rm_x_messages_read on public.group_messages as restrictive for select to public using (
  user_id not in (select public.blocked_people()) or public.is_group_admin(group_id));

create or replace function public.can_see_outing(oid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.outings o where o.id = oid and (o.creator_id = (select auth.uid()) or public.is_going(o.id)
    or (o.creator_id not in (select public.blocked_people()) and ((o.group_id is null and not o.friends_only)
      or public.is_group_member(o.group_id) or (o.friends_only and o.creator_id in (select public.friends())))))) $$;
drop policy if exists rm_x_outings_read on public.outings;
create policy rm_x_outings_read on public.outings as restrictive for select to public using (creator_id = (select auth.uid()) or public.is_going(id)
  or (creator_id not in (select public.blocked_people()) and ((group_id is null and not friends_only)
    or public.is_group_member(group_id) or (friends_only and creator_id in (select public.friends())))));

create or replace function public.check_going() returns trigger language plpgsql security definer set search_path = '' as $$
declare o public.outings; clash text;
begin
  if auth.uid() is null then return new; end if; -- Test data and database work.
  new.confirmed_at := null;
  perform 1 from public.profiles where id = new.user_id for update; -- One join at a time per person.
  select * into o from public.outings where id = new.outing_id for update;
  if o.cancelled_at is not null then raise exception 'This outing was cancelled.'; end if;
  if o.outing_date < now() then raise exception 'This one already started.'; end if;
  if o.creator_id in (select public.blocked_people()) then raise exception 'You can’t join this one.'; end if;
  if (select count(*) from public.outing_attendees where outing_id = o.id) >= coalesce(o.max_attendees, 10) then raise exception 'This one just filled up.'; end if;
  select x.movie_title into clash from public.outing_attendees a join public.outings x on x.id = a.outing_id
    where a.user_id = new.user_id and x.id <> o.id and x.cancelled_at is null and x.outing_date between o.outing_date - interval '3 hours' and o.outing_date + interval '3 hours' limit 1;
  if clash is not null then raise exception 'You’re already going to % around then. Drop that one first.', clash; end if;
  if (select count(*) from public.outing_attendees a join public.outings x on x.id = a.outing_id where a.user_id = new.user_id and x.id <> o.id and x.cancelled_at is null and x.outing_date > now()) >= 5
    then raise exception 'You’re already going to five. Go to one of those, or drop one first.'; end if;
  return new;
end $$;

-- A block also ends following, requests and invites between the two.
create or replace function public.cut_ties() returns trigger language plpgsql security definer set search_path = '' as $$
declare a uuid := new.blocker_id; b uuid := new.blocked_id;
begin
  delete from public.follows where (follower_id, following_id) in ((a, b), (b, a));
  delete from public.follow_requests where (follower_id, following_id) in ((a, b), (b, a));
  delete from public.group_invites where (user_id, invited_by) in ((a, b), (b, a));
  return null;
end $$;
drop trigger if exists rm_cut_ties on public.user_blocks;
create trigger rm_cut_ties after insert on public.user_blocks for each row execute function public.cut_ties();

create or replace function public.block_person(uid uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.passed_two_step() then raise exception 'Log in first'; end if;
  if uid = auth.uid() then raise exception 'You can’t block yourself.'; end if;
  insert into public.user_blocks (blocker_id, blocked_id) values (auth.uid(), uid) on conflict do nothing;
end $$;
-- Your own list, for Settings. You can't see their profile any other way.
create or replace function public.my_blocks() returns table (id uuid, username text, full_name text, avatar_url text) language sql stable security definer set search_path = '' as $$
  select p.id, p.username::text, p.full_name::text, p.avatar_url::text from public.user_blocks b join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = (select auth.uid()) and public.passed_two_step() order by b.created_at desc $$;

-- 2. Suspended people can read but not post ------------------------------------
create table if not exists public.suspensions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now());
alter table public.suspensions enable row level security;
revoke all on public.suspensions from anon, authenticated;
create or replace function public.suspended() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.suspensions where user_id = (select auth.uid())) $$;
-- Only looks at what someone did themselves, not at what the database does because of it.
create or replace function public.check_suspended() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() = 1 and public.suspended() then raise exception 'Your account is suspended. You can look around, but you can’t post or join anything.'; end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['reviews','likes','follows','follow_requests','groups','group_members','group_requests','group_messages','group_message_votes','group_pick_votes','group_invites','outings','outing_attendees','movie_quotes'] loop
    execute format('drop trigger if exists rm_a_suspended on public.%I', t);
    execute format('create trigger rm_a_suspended before insert on public.%I for each row execute function public.check_suspended()', t);
  end loop;
end $$;
drop trigger if exists rm_a_suspended_edit on public.reviews;
create trigger rm_a_suspended_edit before update on public.reviews for each row execute function public.check_suspended();
drop trigger if exists rm_a_suspended_edit on public.groups;
create trigger rm_a_suspended_edit before update of name on public.groups for each row execute function public.check_suspended();
drop trigger if exists rm_a_suspended_edit on public.profiles;
create trigger rm_a_suspended_edit before update of username, full_name, bio, location, links, roles, avatar_url on public.profiles for each row execute function public.check_suspended();
drop policy if exists rm_x_files_add on storage.objects;
create policy rm_x_files_add on storage.objects as restrictive for insert to authenticated with check (bucket_id not in ('avatars', 'memes') or not (select public.suspended()));

-- 3. Reports ---------------------------------------------------------------------
create table if not exists public.reports (
  kind text not null check (kind in ('review', 'note', 'profile', 'message', 'outing', 'group', 'project')),
  target uuid not null,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  about_id uuid references public.profiles(id) on delete cascade,
  why text not null check (why in ('Hate or a slur', 'Threats or harassment', 'Spam or fake', 'Something else')),
  said text not null default '', -- A copy from when it was reported, in case it's changed later.
  place text not null default '', -- The movie, group or project it was on.
  image text, -- The bucket and file name of a picture.
  created_at timestamptz not null default now(), primary key (kind, target, reporter_id));
create index if not exists reports_reporter on public.reports (reporter_id);
create index if not exists reports_about on public.reports (about_id);
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
grant select on public.reports to authenticated;
drop policy if exists rm_reports_own on public.reports;
create policy rm_reports_own on public.reports for select to authenticated using ((select public.passed_two_step()) and reporter_id = (select auth.uid()));
insert into public.reports (kind, target, reporter_id, about_id, why, said, place, created_at)
  select 'note', n.review_id, n.reporter_id, r.author_id, 'Something else', n.note, r.movie_title, n.created_at from public.note_reports n join public.reviews r on r.id = n.review_id on conflict do nothing;
insert into public.reports (kind, target, reporter_id, about_id, why, said, place, created_at)
  select 'message', x.message_id, x.reporter_id, m.user_id, 'Something else', coalesce(nullif(m.body, ''), m.movie_title, ''), g.name, x.created_at
  from public.message_reports x join public.group_messages m on m.id = x.message_id join public.groups g on g.id = m.group_id on conflict do nothing;

-- Finds what was reported, checks they can see it, and keeps a copy. Projects are added by the Crew update.
create or replace function public.report_copy(what text, target uuid, out about uuid, out said text, out place text, out image text) language plpgsql stable security definer set search_path = '' as $$
begin
  if what = 'review' then
    select r.author_id, coalesce(r.content, ''), r.movie_title, 'memes/' || r.meme into about, said, place, image from public.reviews r where r.id = target and r.author_id not in (select public.hidden_people());
  elsif what = 'note' then
    select r.author_id, r.note, r.movie_title into about, said, place from public.reviews r where r.id = target and r.note is not null and r.author_id not in (select public.hidden_people());
  elsif what = 'profile' then
    select p.id, concat_ws(E'\n', p.full_name, p.bio, nullif(array_to_string(p.links, ' '), '')), '', 'avatars/' || p.avatar_url into about, said, place, image from public.profiles p where p.id = target;
  elsif what = 'message' then
    select m.user_id, coalesce(nullif(m.body, ''), m.movie_title, ''), g.name into about, said, place from public.group_messages m join public.groups g on g.id = m.group_id where m.id = target and public.is_group_member(m.group_id);
  elsif what = 'outing' then
    select o.creator_id, concat_ws(', ', o.theater, o.city), o.movie_title into about, said, place from public.outings o where o.id = target and public.can_see_outing(o.id);
  elsif what = 'group' then
    select g.admin_id, concat_ws(E'\n', g.name, nullif(g.description, '')), g.name into about, said, place from public.groups g where g.id = target and (not g.is_private or public.is_group_member(g.id));
  end if;
end $$;
create or replace function public.report(what text, target uuid, why text) returns void language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  if auth.uid() is null or not public.passed_two_step() then raise exception 'Log in first'; end if;
  select * into c from public.report_copy(what, target);
  if c.about is null then raise exception 'That’s already gone.'; end if;
  if c.about = auth.uid() then raise exception 'That one’s yours. You can change or delete it yourself.'; end if;
  insert into public.reports (kind, target, reporter_id, about_id, why, said, place, image)
    values (what, target, auth.uid(), c.about, why, coalesce(c.said, ''), coalesce(c.place, ''), c.image) on conflict do nothing;
  -- Whoever runs the group sees it was reported too.
  if what = 'message' then insert into public.message_reports (message_id, reporter_id) values (target, auth.uid()) on conflict do nothing; end if;
end $$;

drop function if exists public.admin_reports();
create function public.admin_reports()
returns table (kind text, id uuid, said text, place text, image text, about uuid, username text, suspended boolean, why text, reports bigint, last_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_app_admin() then raise exception 'Only the main account can see reports'; end if;
  return query select r.kind, r.target, (array_agg(r.said order by r.created_at desc))[1], (array_agg(r.place order by r.created_at desc))[1], (array_agg(r.image order by r.created_at desc))[1],
      r.about_id, p.username::text, exists (select 1 from public.suspensions s where s.user_id = r.about_id), string_agg(distinct r.why, ', '), count(*), max(r.created_at)
    from public.reports r join public.profiles p on p.id = r.about_id group by r.kind, r.target, r.about_id, p.username order by 11 desc limit 200;
end $$;
-- Takes one thing down. The Crew update adds projects.
create or replace function public.take_down(what text, target uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if what = 'review' then update public.reviews set content = '', meme = null where id = target;
  elsif what = 'note' then update public.reviews set note = null where id = target;
  elsif what = 'profile' then update public.profiles set full_name = username, bio = null, links = '{}', avatar_url = null where id = target;
  elsif what = 'message' then delete from public.group_messages where id = target;
  elsif what = 'outing' then update public.outings set cancelled_at = now() where id = target and cancelled_at is null;
  elsif what = 'group' then update public.groups set name = 'Group', description = '' where id = target;
  else raise exception 'Unknown report'; end if;
end $$;
create or replace function public.admin_settle(what text, target uuid, take_down boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_app_admin() then raise exception 'Only the main account can do this'; end if;
  if take_down then perform public.take_down(what, target); end if;
  delete from public.reports r where r.kind = what and r.target = admin_settle.target;
  if what = 'message' then delete from public.message_reports where message_id = target; end if;
end $$;
create or replace function public.admin_suspend(uid uuid, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_app_admin() then raise exception 'Only the main account can do this'; end if;
  if exists (select 1 from public.app_admins where user_id = uid) then raise exception 'That’s a main account.'; end if;
  if yes then insert into public.suspensions (user_id) values (uid) on conflict do nothing; else delete from public.suspensions where user_id = uid; end if;
end $$;
create or replace function public.admin_suspended() returns table (id uuid, username text, full_name text, since timestamptz) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_app_admin() then raise exception 'Only the main account can do this'; end if;
  return query select p.id, p.username::text, p.full_name::text, s.created_at from public.suspensions s join public.profiles p on p.id = s.user_id order by s.created_at desc;
end $$;
-- Lets the main account delete the picture itself, not just the link to it.
drop policy if exists rm_admin_files_see on storage.objects;
drop policy if exists rm_admin_files_remove on storage.objects;
create policy rm_admin_files_see on storage.objects for select to authenticated using (bucket_id in ('avatars', 'memes') and (select public.is_app_admin()));
create policy rm_admin_files_remove on storage.objects for delete to authenticated using (bucket_id in ('avatars', 'memes') and (select public.is_app_admin()));

-- 4. Who's online ------------------------------------------------------------------
create table if not exists public.presence (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  seen_at timestamptz not null default now(), hidden boolean not null default false);
create index if not exists presence_seen on public.presence (seen_at);
alter table public.presence enable row level security;
revoke all on public.presence from anon, authenticated;
grant select on public.presence to authenticated;
drop policy if exists rm_presence_own on public.presence;
create policy rm_presence_own on public.presence for select to authenticated using (user_id = (select auth.uid()));
-- Says you're here, and answers with who else is. Leaves out people who turned it off, private pages you don't
-- follow, and anyone blocked either way. Nobody can see when someone was last on.
create or replace function public.im_here() returns setof text language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.passed_two_step() then return; end if;
  if not exists (select 1 from public.profiles where id = auth.uid()) then return; end if;
  insert into public.presence (user_id) values (auth.uid()) on conflict (user_id) do update set seen_at = now();
  return query select p.username::text from public.presence s join public.profiles p on p.id = s.user_id
    where s.seen_at > now() - interval '150 seconds' and not s.hidden and s.user_id not in (select public.hidden_people()) order by s.seen_at desc limit 1000;
end $$;
create or replace function public.show_online(yes boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.passed_two_step() then raise exception 'Log in first'; end if;
  insert into public.presence (user_id, hidden) values (auth.uid(), not yes) on conflict (user_id) do update set hidden = excluded.hidden;
end $$;

revoke execute on function public.cut_ties(), public.check_suspended(), public.report_copy(text, uuid), public.take_down(text, uuid) from public, anon, authenticated;
revoke execute on function public.block_person(uuid), public.my_blocks(), public.report(text, uuid, text), public.admin_reports(), public.admin_settle(text, uuid, boolean), public.admin_suspend(uuid, boolean), public.admin_suspended(), public.im_here(), public.show_online(boolean) from public, anon;
grant execute on function public.block_person(uuid), public.my_blocks(), public.report(text, uuid, text), public.admin_reports(), public.admin_settle(text, uuid, boolean), public.admin_suspend(uuid, boolean), public.admin_suspended(), public.im_here(), public.show_online(boolean) to authenticated;
commit;
notify pgrst, 'reload schema';

-- ready should say true.
select 'report, block, suspend' as "update", to_regclass('public.reports') is not null and to_regclass('public.presence') is not null as "ready";
