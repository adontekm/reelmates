-- Private pages, follow requests, follower lists for friends only, and outings with their own chat.
-- "Friends" means two people who follow each other. It deletes nothing, and it is safe to run more than once.
begin;

-- 1. Friends and private pages ----------------------------------------------
alter table public.profiles add column if not exists is_private boolean not null default false;
create table if not exists public.follow_requests (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id), check (follower_id <> following_id));
create index if not exists follow_requests_to on public.follow_requests (following_id);
create index if not exists follows_to on public.follows (following_id);
alter table public.follow_requests enable row level security;

create or replace function public.friends() returns setof uuid language sql stable security definer set search_path = '' as $$
  select a.following_id from public.follows a join public.follows b on b.follower_id = a.following_id and b.following_id = a.follower_id
  where a.follower_id = (select auth.uid()) $$;
-- Private people whose tickets and reviews you can't see, because you don't follow them.
create or replace function public.hidden_people() returns setof uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.profiles p where p.is_private and p.id is distinct from (select auth.uid())
    and not exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.following_id = p.id) $$;
create or replace function public.follow_counts(pid uuid) returns table (followers bigint, following bigint) language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.follows where following_id = pid), (select count(*) from public.follows where follower_id = pid) $$;
-- What stands between you and following someone: 'ok', 'ask' for a private page, or 'no' if they blocked you.
create or replace function public.follow_rule(pid uuid) returns text language sql stable security definer set search_path = '' as $$
  select case when pid = (select auth.uid()) or exists (select 1 from public.user_blocks where blocker_id = pid and blocked_id = (select auth.uid())) then 'no'
    when (select is_private from public.profiles where id = pid) then 'ask' else 'ok' end $$;

create or replace function public.answer_follow(uid uuid, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.passed_two_step() then raise exception 'Log in first'; end if;
  delete from public.follow_requests where follower_id = uid and following_id = auth.uid();
  if not found then raise exception 'That request is gone'; end if;
  if yes then insert into public.follows (follower_id, following_id) values (uid, auth.uid()) on conflict do nothing; end if;
end $$;
-- Opening a private page lets in everyone who was waiting.
create or replace function public.let_in_waiting() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.follows (follower_id, following_id) select follower_id, following_id from public.follow_requests where following_id = new.id on conflict do nothing;
  delete from public.follow_requests where following_id = new.id;
  return null;
end $$;
drop trigger if exists rm_let_in_waiting on public.profiles;
create trigger rm_let_in_waiting after update of is_private on public.profiles for each row when (old.is_private and not new.is_private) execute function public.let_in_waiting();

drop policy if exists rm_x_reviews_read on public.reviews;
create policy rm_x_reviews_read on public.reviews as restrictive for select to public using (author_id not in (select public.hidden_people()));
drop policy if exists rm_x_follows_read on public.follows;
create policy rm_x_follows_read on public.follows as restrictive for select to public using (
  follower_id = (select auth.uid()) or following_id = (select auth.uid())
  or follower_id in (select public.friends()) or following_id in (select public.friends()));
drop policy if exists rm_x_follows_insert on public.follows;
create policy rm_x_follows_insert on public.follows as restrictive for insert to public with check (public.follow_rule(following_id) = 'ok');
drop policy if exists rm_follows_remove on public.follows;
create policy rm_follows_remove on public.follows for delete to authenticated using (following_id = (select auth.uid()));

drop policy if exists rm_asks_read on public.follow_requests;
drop policy if exists rm_asks_insert on public.follow_requests;
drop policy if exists rm_asks_delete on public.follow_requests;
create policy rm_asks_read on public.follow_requests for select to authenticated using ((select public.passed_two_step()) and (select auth.uid()) in (follower_id, following_id));
create policy rm_asks_insert on public.follow_requests for insert to authenticated with check ((select public.passed_two_step()) and follower_id = (select auth.uid()) and public.follow_rule(following_id) = 'ask');
create policy rm_asks_delete on public.follow_requests for delete to authenticated using ((select public.passed_two_step()) and (select auth.uid()) in (follower_id, following_id));

-- 2. Outings: who can see them, where, and whether they're still on ----------
alter table public.outings add column if not exists friends_only boolean not null default false;
alter table public.outings add column if not exists city text check (char_length(city) <= 60);
alter table public.outings add column if not exists cancelled_at timestamptz;
alter table public.outing_attendees add column if not exists confirmed_at timestamptz;
alter table public.groups add column if not exists for_outing uuid unique references public.outings(id) on delete cascade;

create or replace function public.is_going(oid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.outing_attendees where outing_id = oid and user_id = (select auth.uid())) $$;
create or replace function public.can_see_outing(oid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.outings o where o.id = oid and (o.creator_id = (select auth.uid()) or (o.group_id is null and not o.friends_only)
    or public.is_group_member(o.group_id) or (o.friends_only and o.creator_id in (select public.friends())) or public.is_going(o.id))) $$;
drop policy if exists rm_x_outings_read on public.outings;
create policy rm_x_outings_read on public.outings as restrictive for select to public using (creator_id = (select auth.uid()) or (group_id is null and not friends_only)
  or public.is_group_member(group_id) or (friends_only and creator_id in (select public.friends())) or public.is_going(id));

-- Saying you're going has to mean something: no full, finished or cancelled outings, no two at once, and five at most.
create or replace function public.check_going() returns trigger language plpgsql security definer set search_path = '' as $$
declare o public.outings; clash text;
begin
  if auth.uid() is null then return new; end if; -- Test data and database work.
  new.confirmed_at := null;
  perform 1 from public.profiles where id = new.user_id for update; -- One join at a time per person.
  select * into o from public.outings where id = new.outing_id for update;
  if o.cancelled_at is not null then raise exception 'This outing was cancelled.'; end if;
  if o.outing_date < now() then raise exception 'This one already started.'; end if;
  if exists (select 1 from public.user_blocks where blocker_id = o.creator_id and blocked_id = new.user_id) then raise exception 'You can’t join this one.'; end if;
  if (select count(*) from public.outing_attendees where outing_id = o.id) >= coalesce(o.max_attendees, 10) then raise exception 'This one just filled up.'; end if;
  select x.movie_title into clash from public.outing_attendees a join public.outings x on x.id = a.outing_id
    where a.user_id = new.user_id and x.id <> o.id and x.cancelled_at is null and x.outing_date between o.outing_date - interval '3 hours' and o.outing_date + interval '3 hours' limit 1;
  if clash is not null then raise exception 'You’re already going to % around then. Drop that one first.', clash; end if;
  if (select count(*) from public.outing_attendees a join public.outings x on x.id = a.outing_id where a.user_id = new.user_id and x.id <> o.id and x.cancelled_at is null and x.outing_date > now()) >= 5
    then raise exception 'You’re already going to five. Go to one of those, or drop one first.'; end if;
  return new;
end $$;
drop trigger if exists rm_check_going on public.outing_attendees;
create trigger rm_check_going before insert on public.outing_attendees for each row execute function public.check_going();

create or replace function public.confirm_outing(oid uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.passed_two_step() then raise exception 'Log in first'; end if;
  update public.outing_attendees a set confirmed_at = now() from public.outings o where o.id = oid and a.outing_id = oid and a.user_id = auth.uid()
    and o.cancelled_at is null and o.outing_date between now() - interval '3 hours' and now() + interval '48 hours';
  if not found then raise exception 'You can confirm in the two days before.'; end if;
end $$;

-- 3. Every outing gets a chat. It's a hidden group that only the people going are in. An outing planned inside a
--    group uses that group's chat instead.
create or replace function public.make_outing_chat() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.group_id is null then
    insert into public.groups (name, description, location, genre, admin_id, is_private, for_outing) values (left(new.movie_title, 60), '', '', '', new.creator_id, true, new.id);
  end if;
  return null;
end $$;
drop trigger if exists rm_make_outing_chat on public.outings;
create trigger rm_make_outing_chat after insert on public.outings for each row execute function public.make_outing_chat();

create or replace function public.follow_outing_chat() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.group_members (group_id, user_id) select id, new.user_id from public.groups where for_outing = new.outing_id on conflict do nothing;
  else
    delete from public.group_members m using public.groups g where g.for_outing = old.outing_id and m.group_id = g.id and m.user_id = old.user_id;
  end if;
  return null;
end $$;
drop trigger if exists rm_follow_outing_chat on public.outing_attendees;
create trigger rm_follow_outing_chat after insert or delete on public.outing_attendees for each row execute function public.follow_outing_chat();

-- Leaving the chat, or being taken out by the host, gives up the seat too.
create or replace function public.leave_with_chat() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.outing_attendees a using public.groups g where g.id = old.group_id and g.for_outing = a.outing_id and a.user_id = old.user_id;
  return null;
end $$;
drop trigger if exists rm_leave_with_chat on public.group_members;
create trigger rm_leave_with_chat after delete on public.group_members for each row execute function public.leave_with_chat();

create or replace function public.cancel_outing(oid uuid) returns void language plpgsql security definer set search_path = '' as $$
declare o public.outings; chat uuid;
begin
  if not public.passed_two_step() then raise exception 'Log in first'; end if;
  update public.outings set cancelled_at = now() where id = oid and creator_id = auth.uid() and cancelled_at is null returning * into o;
  if not found then raise exception 'Only the person who planned it can cancel it.'; end if;
  select coalesce(o.group_id, (select id from public.groups where for_outing = oid)) into chat;
  if chat is not null and exists (select 1 from public.group_members where group_id = chat and user_id = auth.uid()) then
    insert into public.group_messages (group_id, user_id, body) values (chat, auth.uid(), 'I had to cancel ' || o.movie_title || '.');
  end if;
end $$;

drop policy if exists rm_x_groups_read on public.groups;
create policy rm_x_groups_read on public.groups as restrictive for select to public using (for_outing is null or admin_id = (select auth.uid()) or public.is_group_member(id));
drop policy if exists rm_x_groups_insert on public.groups;
create policy rm_x_groups_insert on public.groups as restrictive for insert to public with check (for_outing is null);
-- You can't ask to join a chat you can't see.
drop policy if exists rm_x_requests_insert on public.group_requests;
create policy rm_x_requests_insert on public.group_requests as restrictive for insert to public with check (exists (select 1 from public.groups g where g.id = group_id and g.for_outing is null));

-- Outings that already exist get their chat now.
insert into public.groups (name, description, location, genre, admin_id, is_private, for_outing)
  select left(movie_title, 60), '', '', '', creator_id, true, id from public.outings where group_id is null on conflict (for_outing) do nothing;
insert into public.group_members (group_id, user_id)
  select g.id, a.user_id from public.groups g join public.outing_attendees a on a.outing_id = g.for_outing on conflict do nothing;

revoke execute on function public.answer_follow(uuid, boolean), public.confirm_outing(uuid), public.cancel_outing(uuid) from public, anon;
grant execute on function public.answer_follow(uuid, boolean), public.confirm_outing(uuid), public.cancel_outing(uuid) to authenticated;
revoke execute on function public.check_going(), public.make_outing_chat(), public.follow_outing_chat(), public.leave_with_chat(), public.let_in_waiting() from public, anon, authenticated;
commit;
notify pgrst, 'reload schema';

-- ready should say true.
select 'private pages and outing chats' as "update", not exists (select 1 from public.outings o where o.group_id is null and not exists (select 1 from public.groups g where g.for_outing = o.id)) as "ready";
