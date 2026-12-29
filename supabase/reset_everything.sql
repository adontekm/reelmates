-- DELETES EVERYTHING: every account, profile, review, group, chat, outing and point. This can't be undone.
-- For testing before launch only. Never run it once real people have joined.
begin;
truncate public.profiles, public.reviews, public.likes, public.follows, public.groups, public.group_members,
  public.outings, public.outing_attendees, public.watchlist, public.group_requests, public.group_messages,
  public.group_message_votes, public.message_reports, public.note_reports, public.user_blocks, public.movie_quotes,
  public.quiz_answers, public.group_pick_votes cascade;
delete from auth.users;
commit;

-- Every number should be 0.
select (select count(*) from auth.users) as accounts, (select count(*) from public.profiles) as profiles,
  (select count(*) from public.reviews) as reviews, (select count(*) from public.groups) as groups;
