-- Crew: project posts, "I'm in", and a chat for each project. Needs the report and slur updates first.
-- It deletes nothing, and it is safe to run more than once.
begin;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 60),
  about text not null check (char_length(btrim(about)) between 1 and 240),
  city text not null check (char_length(btrim(city)) between 1 and 60),
  happens_on date not null,
  roles text[] not null check (cardinality(roles) between 1 and 14 and roles <@ array['Actor','Animator','Cinematographer','Composer','Costume','Director','Editor','Gaffer','Makeup','Producer','Production design','Sound','VFX','Writer']),
  paid boolean not null,
  created_at timestamptz not null default now(), cancelled_at timestamptz);
create index if not exists projects_by on public.projects (creator_id);
create index if not exists projects_on on public.projects (happens_on) where cancelled_at is null;
create table if not exists public.project_people (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null, answer text not null default 'waiting' check (answer in ('waiting', 'yes', 'no')),
  created_at timestamptz not null default now(), primary key (project_id, user_id));
create index if not exists project_people_user on public.project_people (user_id);
alter table public.groups add column if not exists for_project uuid unique references public.projects(id) on delete cascade;

alter table public.projects enable row level security;
alter table public.project_people enable row level security;
revoke all on public.projects, public.project_people from anon, authenticated;
grant select on public.projects to anon, authenticated;
grant insert (creator_id, title, about, city, happens_on, roles, paid) on public.projects to authenticated;
grant select on public.project_people to authenticated;

create or replace function public.my_project(pid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projects where id = pid and creator_id = (select auth.uid())) $$;
create or replace function public.on_project(pid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.project_people where project_id = pid and user_id = (select auth.uid()) and answer = 'yes') $$;
drop policy if exists rm_projects_read on public.projects;
create policy rm_projects_read on public.projects for select to public using (creator_id not in (select public.blocked_people()) or public.on_project(id));
drop policy if exists rm_projects_insert on public.projects;
create policy rm_projects_insert on public.projects for insert to authenticated with check ((select public.passed_two_step()) and creator_id = (select auth.uid()));
-- Who said "I'm in" is between them and whoever posted it.
drop policy if exists rm_project_people_read on public.project_people;
create policy rm_project_people_read on public.project_people for select to authenticated using ((select public.passed_two_step()) and (user_id = (select auth.uid()) or public.my_project(project_id)));

create or replace function public.check_project() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  -- A day of slack, since the database keeps London time.
  if new.happens_on < current_date - 1 then raise exception 'Pick a date that hasn’t passed.'; end if;
  if new.happens_on > current_date + 730 then raise exception 'Pick a date in the next two years.'; end if;
  perform 1 from public.profiles where id = new.creator_id for update;
  if (select count(*) from public.projects where creator_id = new.creator_id and cancelled_at is null and happens_on >= current_date) >= 5 then raise exception 'You have five projects up already. Cancel one to post another.'; end if;
  return new;
end $$;
drop trigger if exists rm_check_project on public.projects;
create trigger rm_check_project before insert on public.projects for each row execute function public.check_project();
drop trigger if exists rm_words on public.projects;
create trigger rm_words before insert on public.projects for each row execute function public.check_words('title', 'about', 'city');
drop trigger if exists rm_a_suspended on public.projects;
create trigger rm_a_suspended before insert on public.projects for each row execute function public.check_suspended();
drop trigger if exists rm_a_suspended on public.project_people;
create trigger rm_a_suspended before insert on public.project_people for each row execute function public.check_suspended();

create or replace function public.im_in(pid uuid, as_role text) returns void language plpgsql security definer set search_path = '' as $$
declare p public.projects;
begin
  if auth.uid() is null or not public.passed_two_step() then raise exception 'Log in first'; end if;
  select * into p from public.projects where id = pid;
  if p.id is null or p.creator_id in (select public.blocked_people()) then raise exception 'That project is gone.'; end if;
  if p.creator_id = auth.uid() then raise exception 'This one’s yours.'; end if;
  if p.cancelled_at is not null then raise exception 'That project was cancelled.'; end if;
  if p.happens_on < current_date - 1 then raise exception 'That project already happened.'; end if;
  if as_role is null or not as_role = any (p.roles) then raise exception 'Pick one of the roles they need.'; end if;
  insert into public.project_people (project_id, user_id, role) values (pid, auth.uid(), as_role)
    on conflict (project_id, user_id) do update set role = excluded.role where public.project_people.answer = 'waiting';
end $$;
-- Changing your mind. If you were already on the crew, you leave the chat too. A no can't be taken back and asked again.
create or replace function public.not_in(pid uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.passed_two_step() then raise exception 'Log in first'; end if;
  delete from public.group_members m using public.groups g where g.for_project = pid and m.group_id = g.id and m.user_id = auth.uid() and g.admin_id <> auth.uid();
  delete from public.project_people where project_id = pid and user_id = auth.uid() and answer <> 'no';
end $$;
-- The first yes makes the chat.
create or replace function public.answer_crew(pid uuid, uid uuid, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
declare p public.projects; chat uuid;
begin
  if not public.passed_two_step() then raise exception 'Log in first'; end if;
  select * into p from public.projects where id = pid and creator_id = auth.uid() for update;
  if not found then raise exception 'Only the person who posted it can answer.'; end if;
  if p.cancelled_at is not null then raise exception 'That project was cancelled.'; end if;
  if public.suspended() then raise exception 'Your account is suspended. You can look around, but you can’t post or join anything.'; end if;
  update public.project_people set answer = case when yes then 'yes' else 'no' end where project_id = pid and user_id = uid and answer = 'waiting';
  if not found then raise exception 'They changed their mind, or you already answered.'; end if;
  if not yes then return; end if;
  select id into chat from public.groups where for_project = pid;
  if chat is null then
    insert into public.groups (name, description, location, genre, admin_id, is_private, for_project) values (p.title, '', '', '', p.creator_id, true, pid) returning id into chat;
    insert into public.group_members (group_id, user_id) values (chat, p.creator_id);
  end if;
  insert into public.group_members (group_id, user_id) select chat, uid where not exists (select 1 from public.group_members where group_id = chat and user_id = uid);
end $$;
create or replace function public.cancel_project(pid uuid) returns void language plpgsql security definer set search_path = '' as $$
declare p public.projects;
begin
  if not public.passed_two_step() then raise exception 'Log in first'; end if;
  update public.projects set cancelled_at = now() where id = pid and creator_id = auth.uid() and cancelled_at is null returning * into p;
  if not found then raise exception 'Only the person who posted it can cancel it.'; end if;
  if not public.suspended() then insert into public.group_messages (group_id, user_id, body) select id, auth.uid(), 'I had to cancel ' || p.title || '.' from public.groups where for_project = pid; end if;
end $$;
-- Leaving the chat leaves the crew. Being taken out counts as a no.
create or replace function public.leave_with_project() returns trigger language plpgsql security definer set search_path = '' as $$
declare pid uuid := (select for_project from public.groups where id = old.group_id);
begin
  if pid is null then return null; end if;
  if auth.uid() = old.user_id then delete from public.project_people where project_id = pid and user_id = old.user_id;
  else update public.project_people set answer = 'no' where project_id = pid and user_id = old.user_id; end if;
  return null;
end $$;
drop trigger if exists rm_leave_with_project on public.group_members;
create trigger rm_leave_with_project after delete on public.group_members for each row execute function public.leave_with_project();

-- A project's chat is like an outing's: only the crew sees it, and it can't be renamed, passed on or opened up.
drop policy if exists rm_x_groups_read on public.groups;
create policy rm_x_groups_read on public.groups as restrictive for select to public using ((for_outing is null and for_project is null) or admin_id = (select auth.uid()) or public.is_group_member(id));
drop policy if exists rm_x_groups_insert on public.groups;
create policy rm_x_groups_insert on public.groups as restrictive for insert to public with check (for_outing is null and for_project is null);
drop policy if exists rm_x_requests_insert on public.group_requests;
create policy rm_x_requests_insert on public.group_requests as restrictive for insert to public with check (exists (select 1 from public.groups g where g.id = group_id and g.for_outing is null and g.for_project is null));
drop policy if exists rm_x_groups_delete on public.groups;
create policy rm_x_groups_delete on public.groups as restrictive for delete to public using (for_project is null);
create or replace function public.is_group_owner(gid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.groups where id = gid and admin_id = (select auth.uid()) and for_outing is null and for_project is null) $$;
create or replace function public.pass_on_group() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.groups g set admin_id = n.user_id
    from (select user_id from public.group_members where group_id = old.group_id and user_id <> old.user_id order by co_owner desc, joined_at nulls first, user_id limit 1) n
    where g.id = old.group_id and g.admin_id = old.user_id and g.for_outing is null and g.for_project is null;
  return null;
end $$;
create or replace function public.rename_group(gid uuid, title text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.passed_two_step() or not public.is_group_admin(gid) then raise exception 'Only an owner can change the name.'; end if;
  if char_length(btrim(title)) not between 1 and 40 then raise exception 'Use a name between 1 and 40 letters.'; end if;
  update public.groups set name = btrim(title) where id = gid and for_outing is null and for_project is null;
end $$;
create or replace function public.block_from_group(gid uuid, uid uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.passed_two_step() or uid = auth.uid() or not public.can_remove(gid, uid) or exists (select 1 from public.groups where id = gid and (for_outing is not null or for_project is not null)) then raise exception 'You can’t block them from this group.'; end if;
  insert into public.group_blocks (group_id, user_id, blocked_by) values (gid, uid, auth.uid()) on conflict do nothing;
  delete from public.group_members where group_id = gid and user_id = uid;
  delete from public.group_requests where group_id = gid and user_id = uid;
  delete from public.group_invites where group_id = gid and user_id = uid;
end $$;
create or replace function public.invite_friend(gid uuid, uid uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.passed_two_step() then raise exception 'Log in first'; end if;
  if not public.is_group_member(gid) or exists (select 1 from public.groups where id = gid and (for_outing is not null or for_project is not null)) then raise exception 'You can’t invite people to this chat.'; end if;
  if uid not in (select public.friends()) or uid in (select public.blocked_people()) then
    raise exception 'You can only invite friends. That’s people you follow who follow you back.'; end if;
  if exists (select 1 from public.group_members where group_id = gid and user_id = uid) then raise exception 'They’re already in.'; end if;
  if exists (select 1 from public.group_blocks where group_id = gid and user_id = uid) then raise exception 'They’re blocked from this group.'; end if;
  insert into public.group_invites (group_id, user_id, invited_by) values (gid, uid, auth.uid())
    -- An invite from an owner counts for more, so it replaces a member's.
    on conflict (group_id, user_id) do update set invited_by = excluded.invited_by, created_at = now() where public.is_group_admin(gid);
end $$;

-- A block also takes back an "I'm in" that hasn't been answered.
create or replace function public.cut_ties() returns trigger language plpgsql security definer set search_path = '' as $$
declare a uuid := new.blocker_id; b uuid := new.blocked_id;
begin
  delete from public.follows where (follower_id, following_id) in ((a, b), (b, a));
  delete from public.follow_requests where (follower_id, following_id) in ((a, b), (b, a));
  delete from public.group_invites where (user_id, invited_by) in ((a, b), (b, a));
  delete from public.project_people x using public.projects p where p.id = x.project_id and x.answer = 'waiting' and (x.user_id, p.creator_id) in ((a, b), (b, a));
  return null;
end $$;

-- Reporting a project.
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
  elsif what = 'project' then
    select p.creator_id, p.about || E'\n' || p.city, p.title into about, said, place from public.projects p where p.id = target;
  end if;
end $$;
create or replace function public.take_down(what text, target uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if what = 'review' then update public.reviews set content = '', meme = null where id = target;
  elsif what = 'note' then update public.reviews set note = null where id = target;
  elsif what = 'profile' then update public.profiles set full_name = username, bio = null, links = '{}', avatar_url = null where id = target;
  elsif what = 'message' then delete from public.group_messages where id = target;
  elsif what = 'outing' then update public.outings set cancelled_at = now() where id = target and cancelled_at is null;
  elsif what = 'group' then update public.groups set name = 'Group', description = '' where id = target;
  elsif what = 'project' then update public.projects set cancelled_at = now() where id = target and cancelled_at is null;
  else raise exception 'Unknown report'; end if;
end $$;

-- Deleting your account takes your projects and their chats with it. The rest is as before.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); my_groups uuid[]; my_outings uuid[]; crews uuid[];
begin
  if me is null then raise exception 'Log in first'; end if;
  if not public.passed_two_step() then raise exception 'Enter your 2-step code first'; end if;

  crews := array(select g.id from public.groups g join public.projects p on p.id = g.for_project where p.creator_id = me);
  delete from public.group_messages where group_id = any (crews);
  delete from public.group_members where group_id = any (crews);
  delete from public.groups where id = any (crews);
  delete from public.projects where creator_id = me;

  update public.groups g set admin_id = (select m.user_id from public.group_members m where m.group_id = g.id and m.user_id <> me limit 1)
    where g.admin_id = me and exists (select 1 from public.group_members m where m.group_id = g.id and m.user_id <> me);
  update public.outings o set creator_id = (select a.user_id from public.outing_attendees a where a.outing_id = o.id and a.user_id <> me limit 1)
    where o.creator_id = me and exists (select 1 from public.outing_attendees a where a.outing_id = o.id and a.user_id <> me);
  my_groups := array(select id from public.groups where admin_id = me);
  my_outings := array(select id from public.outings where creator_id = me or group_id = any (my_groups));

  delete from public.group_messages where user_id = me or group_id = any (my_groups);
  delete from public.outing_attendees where user_id = me or outing_id = any (my_outings);
  delete from public.outings where id = any (my_outings);
  delete from public.group_members where user_id = me or group_id = any (my_groups);
  delete from public.groups where id = any (my_groups);
  delete from public.likes where user_id = me or review_id in (select id from public.reviews where author_id = me);
  delete from public.reviews where author_id = me;
  delete from public.follows where follower_id = me or following_id = me;
  delete from public.profiles where id = me; -- Also clears points, lists, votes, blocks and reports.
  delete from auth.users where id = me;
end $$;

revoke execute on function public.check_project(), public.leave_with_project(), public.report_copy(text, uuid), public.take_down(text, uuid), public.cut_ties() from public, anon, authenticated;
revoke execute on function public.im_in(uuid, text), public.not_in(uuid), public.answer_crew(uuid, uuid, boolean), public.cancel_project(uuid) from public, anon;
grant execute on function public.im_in(uuid, text), public.not_in(uuid), public.answer_crew(uuid, uuid, boolean), public.cancel_project(uuid) to authenticated;
commit;
notify pgrst, 'reload schema';

-- ready should say true.
select 'crew projects' as "update", to_regclass('public.project_people') is not null and exists (select 1 from information_schema.columns where table_name = 'groups' and column_name = 'for_project') as "ready";
