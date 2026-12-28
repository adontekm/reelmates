-- Account settings: 2-step sign-in is enforced by the database, and people can delete their own account.
-- Paste into Supabase > SQL Editor > Run. It deletes nothing, and it is safe to run more than once.
begin;

-- True if you don't use 2-step sign-in, or you do and have entered your code.
create or replace function public.passed_two_step() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2'
    or not exists (select 1 from auth.mfa_factors where user_id = (select auth.uid()) and status = 'verified') $$;
revoke all on function public.passed_two_step() from public, anon;
grant execute on function public.passed_two_step() to authenticated;

-- Someone with only your password can't change anything, or read what's private.
do $$ declare t text; begin
  foreach t in array array['profiles','reviews','likes','follows','groups','group_members','outings','outing_attendees','watchlist','group_requests','group_messages','group_message_votes','message_reports','user_blocks','movie_quotes','quiz_answers','group_pick_votes'] loop
    execute format('drop policy if exists two_step_insert on public.%I', t);
    execute format('drop policy if exists two_step_update on public.%I', t);
    execute format('drop policy if exists two_step_delete on public.%I', t);
    execute format('create policy two_step_insert on public.%I as restrictive for insert to authenticated with check ((select public.passed_two_step()))', t);
    execute format('create policy two_step_update on public.%I as restrictive for update to authenticated using ((select public.passed_two_step()))', t);
    execute format('create policy two_step_delete on public.%I as restrictive for delete to authenticated using ((select public.passed_two_step()))', t);
  end loop;
  foreach t in array array['watchlist','group_requests','group_messages','group_message_votes','message_reports','user_blocks','group_pick_votes'] loop
    execute format('drop policy if exists two_step_read on public.%I', t);
    execute format('create policy two_step_read on public.%I as restrictive for select to authenticated using ((select public.passed_two_step()))', t);
  end loop;
end $$;

-- Deletes only the account of whoever calls it. Groups and outings that other people are in
-- pass to one of them, so nobody else loses their chat or their plans.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); my_groups uuid[]; my_outings uuid[];
begin
  if me is null then raise exception 'Log in first'; end if;
  if not public.passed_two_step() then raise exception 'Enter your 2-step code first'; end if;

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
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

commit;
notify pgrst, 'reload schema';

-- One row that says true means it worked.
select 'account settings' as "update", count(*) = 58 as "ready" from pg_policies where schemaname = 'public' and policyname like 'two\_step\_%';
