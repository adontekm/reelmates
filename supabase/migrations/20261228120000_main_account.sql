-- The main account. It can see everything people report and take it down. Nobody can add themselves:
-- there is no rule that lets the website write to app_admins, so it only changes from the SQL Editor.
-- Paste into Supabase > SQL Editor > Run, after friend_notes. It deletes nothing, and it is safe to run more than once.
begin;

create table if not exists public.app_admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.app_admins enable row level security;
drop policy if exists rm_admins_read on public.app_admins;
create policy rm_admins_read on public.app_admins for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.app_admins from anon, authenticated;
grant select on public.app_admins to authenticated;

create or replace function public.is_app_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.passed_two_step() and exists (select 1 from public.app_admins where user_id = (select auth.uid())) $$;

-- Only reported messages are shown, so private chats stay private otherwise.
create or replace function public.admin_reports()
returns table (kind text, id uuid, said text, movie text, username text, reports bigint, last_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_app_admin() then raise exception 'Only the main account can see reports'; end if;
  return query
    select 'note', r.id, max(n.note), r.movie_title::text, p.username::text, count(*), max(n.created_at)
      from public.note_reports n join public.reviews r on r.id = n.review_id join public.profiles p on p.id = r.author_id
      group by r.id, r.movie_title, p.username
    union all
    select 'message', m.id, m.body, m.movie_title, p.username::text, count(*), max(x.created_at)
      from public.message_reports x join public.group_messages m on m.id = x.message_id join public.profiles p on p.id = m.user_id
      group by m.id, m.body, m.movie_title, p.username
    order by 7 desc;
end $$;

-- take_down true removes what was reported. False keeps it and clears the reports.
create or replace function public.admin_settle(what text, target uuid, take_down boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_app_admin() then raise exception 'Only the main account can do this'; end if;
  if what = 'note' then
    if take_down then update public.reviews set note = null where id = target; end if;
    delete from public.note_reports where review_id = target;
  elsif what = 'message' then
    if take_down then delete from public.group_messages where id = target;
    else delete from public.message_reports where message_id = target; end if;
  else raise exception 'Unknown report'; end if;
end $$;

revoke all on function public.is_app_admin(), public.admin_reports(), public.admin_settle(text, uuid, boolean) from public, anon;
grant execute on function public.is_app_admin(), public.admin_reports(), public.admin_settle(text, uuid, boolean) to authenticated;

commit;
notify pgrst, 'reload schema';
