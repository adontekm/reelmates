-- Groups get an owner and co-owners, a name you can change, blocking, deleting, and invites for friends.
-- Running it deletes nothing, and it is safe to run more than once.
begin;

-- 1. Owners. groups.admin_id is the owner. Co-owners can do everything except pick owners or delete the group.
alter table public.group_members add column if not exists co_owner boolean not null default false;
create table if not exists public.group_blocks (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  blocked_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (group_id, user_id));
create index if not exists group_blocks_user on public.group_blocks (user_id);
create index if not exists group_blocks_by on public.group_blocks (blocked_by);
alter table public.group_blocks enable row level security;
revoke insert, update on public.group_blocks from anon, authenticated;

create or replace function public.is_group_admin(gid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.groups where id = gid and admin_id = (select auth.uid()))
    or exists (select 1 from public.group_members where group_id = gid and user_id = (select auth.uid()) and co_owner) $$;
create or replace function public.is_group_owner(gid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.groups where id = gid and admin_id = (select auth.uid()) and for_outing is null) $$;
-- The owner can take anyone out. Co-owners can take out people who don't run the group.
create or replace function public.can_remove(gid uuid, uid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.groups where id = gid and admin_id = (select auth.uid())) or (public.is_group_admin(gid)
    and not exists (select 1 from public.groups where id = gid and admin_id = uid)
    and not exists (select 1 from public.group_members where group_id = gid and user_id = uid and co_owner)) $$;

drop policy if exists rm_blocks_read on public.group_blocks;
create policy rm_blocks_read on public.group_blocks for select to authenticated using ((select public.passed_two_step()) and public.is_group_admin(group_id));
drop policy if exists rm_blocks_delete on public.group_blocks;
create policy rm_blocks_delete on public.group_blocks for delete to authenticated using ((select public.passed_two_step()) and public.is_group_admin(group_id));
drop policy if exists rm_x_members_delete on public.group_members;
create policy rm_x_members_delete on public.group_members as restrictive for delete to public using (user_id = (select auth.uid()) or public.can_remove(group_id, user_id));

-- Nobody joins as a co-owner, and blocked people can't join or ask.
create or replace function public.check_member() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.group_blocks where group_id = new.group_id and user_id = new.user_id) then raise exception 'You can’t join this group.'; end if;
  if tg_table_name = 'group_members' then new.co_owner := false; end if;
  return new;
end $$;
drop trigger if exists rm_check_member on public.group_members;
create trigger rm_check_member before insert on public.group_members for each row execute function public.check_member();
drop trigger if exists rm_check_request on public.group_requests;
create trigger rm_check_request before insert on public.group_requests for each row execute function public.check_member();

-- When the owner leaves, a co-owner takes over, or whoever has been there longest.
create or replace function public.pass_on_group() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.groups g set admin_id = n.user_id
    from (select user_id from public.group_members where group_id = old.group_id and user_id <> old.user_id order by co_owner desc, joined_at nulls first, user_id limit 1) n
    where g.id = old.group_id and g.admin_id = old.user_id and g.for_outing is null;
  return null;
end $$;
drop trigger if exists rm_pass_on_group on public.group_members;
create trigger rm_pass_on_group after delete on public.group_members for each row execute function public.pass_on_group();

create or replace function public.rename_group(gid uuid, title text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.passed_two_step() or not public.is_group_admin(gid) then raise exception 'Only an owner can change the name.'; end if;
  if char_length(btrim(title)) not between 1 and 40 then raise exception 'Use a name between 1 and 40 letters.'; end if;
  update public.groups set name = btrim(title) where id = gid and for_outing is null;
end $$;
-- What someone is in the group: 'owner' hands it over and leaves you a co-owner.
create or replace function public.set_group_role(gid uuid, uid uuid, role text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.passed_two_step() or not public.is_group_owner(gid) then raise exception 'Only the owner can do this.'; end if;
  if uid = auth.uid() or not exists (select 1 from public.group_members where group_id = gid and user_id = uid) then raise exception 'They’re not in this group.'; end if;
  if role = 'owner' then
    update public.groups set admin_id = uid where id = gid;
    update public.group_members set co_owner = (user_id = auth.uid()) where group_id = gid and user_id in (uid, auth.uid());
  elsif role in ('co-owner', 'member') then
    update public.group_members set co_owner = (role = 'co-owner') where group_id = gid and user_id = uid;
  else raise exception 'Unknown role'; end if;
end $$;
create or replace function public.block_from_group(gid uuid, uid uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.passed_two_step() or uid = auth.uid() or not public.can_remove(gid, uid) or exists (select 1 from public.groups where id = gid and for_outing is not null) then raise exception 'You can’t block them from this group.'; end if;
  insert into public.group_blocks (group_id, user_id, blocked_by) values (gid, uid, auth.uid()) on conflict do nothing;
  delete from public.group_members where group_id = gid and user_id = uid;
  delete from public.group_requests where group_id = gid and user_id = uid;
  delete from public.group_invites where group_id = gid and user_id = uid;
end $$;
create or replace function public.delete_group(gid uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.passed_two_step() or not public.is_group_owner(gid) then raise exception 'Only the owner can delete the group.'; end if;
  delete from public.group_messages where group_id = gid;
  delete from public.outing_attendees where outing_id in (select id from public.outings where group_id = gid);
  delete from public.outings where group_id = gid;
  delete from public.group_members where group_id = gid;
  delete from public.groups where id = gid;
end $$;

-- 2. Invites. They get to say yes or no.
create table if not exists public.group_invites (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, user_id));
create index if not exists group_invites_to on public.group_invites (user_id);
create index if not exists group_invites_by on public.group_invites (invited_by);
alter table public.group_invites enable row level security;
revoke insert, update on public.group_invites from anon, authenticated; -- Only the functions below write invites.

drop policy if exists rm_invites_read on public.group_invites;
create policy rm_invites_read on public.group_invites for select to authenticated using ((select public.passed_two_step()) and (user_id = (select auth.uid()) or public.is_group_member(group_id)));
drop policy if exists rm_invites_delete on public.group_invites;
create policy rm_invites_delete on public.group_invites for delete to authenticated using ((select public.passed_two_step()) and (invited_by = (select auth.uid()) or public.is_group_admin(group_id)));

-- You have to be in the group, and they have to be your friend (you follow each other).
create or replace function public.invite_friend(gid uuid, uid uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.passed_two_step() then raise exception 'Log in first'; end if;
  if not public.is_group_member(gid) or exists (select 1 from public.groups where id = gid and for_outing is not null) then raise exception 'You can’t invite people to this chat.'; end if;
  if uid not in (select public.friends()) or exists (select 1 from public.user_blocks where (blocker_id = uid and blocked_id = auth.uid()) or (blocker_id = auth.uid() and blocked_id = uid)) then
    raise exception 'You can only invite friends. That’s people you follow who follow you back.'; end if;
  if exists (select 1 from public.group_members where group_id = gid and user_id = uid) then raise exception 'They’re already in.'; end if;
  if exists (select 1 from public.group_blocks where group_id = gid and user_id = uid) then raise exception 'They’re blocked from this group.'; end if;
  insert into public.group_invites (group_id, user_id, invited_by) values (gid, uid, auth.uid())
    -- An invite from an owner counts for more, so it replaces a member's.
    on conflict (group_id, user_id) do update set invited_by = excluded.invited_by, created_at = now() where public.is_group_admin(gid);
end $$;

-- Yes puts you in if the group is open or an owner invited you. Otherwise it asks them to let you in.
create or replace function public.answer_invite(gid uuid, yes boolean) returns text language plpgsql security definer set search_path = '' as $$
declare host uuid; g public.groups;
begin
  if auth.uid() is null or not public.passed_two_step() then raise exception 'Log in first'; end if;
  delete from public.group_invites where group_id = gid and user_id = auth.uid() returning invited_by into host;
  if not found then raise exception 'That invite is gone.'; end if;
  if not yes then return 'no'; end if;
  select * into g from public.groups where id = gid;
  if not g.is_private or g.admin_id = host or exists (select 1 from public.group_members where group_id = gid and user_id = host and co_owner) then
    insert into public.group_members (group_id, user_id) select gid, auth.uid() where not exists (select 1 from public.group_members where group_id = gid and user_id = auth.uid());
    delete from public.group_requests where group_id = gid and user_id = auth.uid();
    return 'in';
  end if;
  insert into public.group_requests (group_id, user_id) select gid, auth.uid() where not exists (select 1 from public.group_requests where group_id = gid and user_id = auth.uid());
  return 'asked';
end $$;

-- Getting in some other way uses up the invite, so it can't let someone back in after they've been removed.
create or replace function public.use_up_invite() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.group_invites where group_id = new.group_id and user_id = new.user_id;
  return null;
end $$;
drop trigger if exists rm_use_up_invite on public.group_members;
create trigger rm_use_up_invite after insert on public.group_members for each row execute function public.use_up_invite();

revoke execute on function public.invite_friend(uuid, uuid), public.answer_invite(uuid, boolean) from public, anon;
grant execute on function public.invite_friend(uuid, uuid), public.answer_invite(uuid, boolean) to authenticated;
revoke execute on function public.rename_group(uuid, text), public.set_group_role(uuid, uuid, text), public.block_from_group(uuid, uuid), public.delete_group(uuid) from public, anon;
grant execute on function public.rename_group(uuid, text), public.set_group_role(uuid, uuid, text), public.block_from_group(uuid, uuid), public.delete_group(uuid) to authenticated;
revoke execute on function public.use_up_invite(), public.check_member(), public.pass_on_group() from public, anon, authenticated;
commit;
notify pgrst, 'reload schema';

-- ready should say true.
select 'group invites and owners' as "update", to_regclass('public.group_invites') is not null and to_regclass('public.group_blocks') is not null as "ready";
