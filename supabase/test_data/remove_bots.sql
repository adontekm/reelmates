-- Takes out every bot and everything they made. Real accounts and what they made stay, except things attached to
-- a bot: a bot's groups and outings go, even if real people joined them. This can't be undone.
begin;
create temp table bots on commit drop as select id from auth.users where email like '%@bots.invalid';
create temp table bot_groups on commit drop as select id from public.groups where admin_id in (select id from bots);
create temp table bot_outings on commit drop as select id from public.outings where creator_id in (select id from bots) or group_id in (select id from bot_groups);
delete from public.group_messages where user_id in (select id from bots) or group_id in (select id from bot_groups);
delete from public.outing_attendees where user_id in (select id from bots) or outing_id in (select id from bot_outings);
delete from public.outings where id in (select id from bot_outings);
delete from public.group_members where user_id in (select id from bots) or group_id in (select id from bot_groups);
delete from public.groups where id in (select id from bot_groups);
delete from public.likes where user_id in (select id from bots) or review_id in (select id from public.reviews where author_id in (select id from bots));
delete from public.reviews where author_id in (select id from bots);
delete from public.follows where follower_id in (select id from bots) or following_id in (select id from bots);
delete from public.profiles where id in (select id from bots);
delete from auth.users where id in (select id from bots);
commit;

-- bots_left should say 0.
select (select count(*) from auth.users where email like '%@bots.invalid') as bots_left, (select count(*) from public.profiles) as accounts;
