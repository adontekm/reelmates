-- Saves the username someone picks at signup right away, so nobody else can take it before they confirm their email.
-- Paste into Supabase > SQL Editor > Run. It deletes nothing, and it is safe to run more than once.
begin;

create or replace function public.reserve_username() returns trigger
language plpgsql security definer set search_path = '' as $$
declare wanted text := new.raw_user_meta_data ->> 'username';
begin
  if wanted is null or wanted !~ '^[A-Za-z0-9_.]{3,24}$' then return new; end if;
  if exists (select 1 from public.profiles where lower(username) = lower(wanted) and id <> new.id) then return new; end if;
  insert into public.profiles (id, username) values (new.id, wanted) on conflict (id) do update set username = excluded.username;
  return new;
exception when others then
  -- Never block a signup over this. The app asks for a username again if it is missing.
  raise warning 'reserve_username: %', sqlerrm;
  return new;
end $$;
revoke all on function public.reserve_username() from public, anon, authenticated;

-- The name starts with zz so it runs after any rule that makes a starter profile.
drop trigger if exists zz_reserve_username on auth.users;
create trigger zz_reserve_username after insert on auth.users for each row execute function public.reserve_username();

commit;

-- "ready" should say true. "other_rules" shows any older signup rule in this project.
select exists (select 1 from pg_trigger where tgname = 'zz_reserve_username') as ready,
  (select string_agg(t.tgname || ': ' || p.prosrc, E'\n') from pg_trigger t join pg_proc p on p.oid = t.tgfoid
   where t.tgrelid = 'auth.users'::regclass and not t.tgisinternal and t.tgname <> 'zz_reserve_username') as other_rules;
