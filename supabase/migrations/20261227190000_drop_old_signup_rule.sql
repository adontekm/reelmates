-- Turns off the older signup rule. It used the first part of someone's email as their username, so signing up
-- could fail when another member already had that name. reserve_username() now saves the username they picked.
-- Paste into Supabase > SQL Editor > Run. It deletes no accounts or data, and it is safe to run more than once.
begin;

do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'zz_reserve_username') then
    raise exception 'Run 20261227180000_reserve_username.sql first.';
  end if;
end $$;

drop trigger if exists on_auth_user_created on auth.users;

commit;

-- "fixed" should say true. "names_unique" says whether the database itself refuses two identical usernames.
select not exists (select 1 from pg_trigger where tgname = 'on_auth_user_created' and tgrelid = 'auth.users'::regclass) as fixed,
  exists (select 1 from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
    where i.indrelid = 'public.profiles'::regclass and i.indisunique and i.indnatts = 1 and a.attname = 'username') as names_unique;
