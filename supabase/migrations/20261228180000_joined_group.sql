-- Remembers when someone joins a group, so the chat can say so. People already in a group get no line.
-- Paste into Supabase > SQL Editor > Run. It deletes nothing, and it is safe to run more than once.
begin;
alter table public.group_members add column if not exists joined_at timestamptz;

-- The database sets the time itself, so nobody can make one up.
create or replace function public.stamp_joined() returns trigger language plpgsql set search_path = '' as $$
begin new.joined_at := now(); return new; end $$;
drop trigger if exists rm_stamp_joined on public.group_members;
create trigger rm_stamp_joined before insert on public.group_members for each row execute function public.stamp_joined();
commit;
notify pgrst, 'reload schema';

-- ready should say true.
select 'joined the group' as "update", exists (select 1 from pg_trigger where tgname = 'rm_stamp_joined') as "ready";
