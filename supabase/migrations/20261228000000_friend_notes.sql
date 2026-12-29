-- Friend notes: a short note left with a rating, and reports about them.
-- Paste into Supabase > SQL Editor > Run. It deletes nothing, and it is safe to run more than once.
begin;

alter table public.reviews add column if not exists note text;
alter table public.reviews drop constraint if exists reviews_note_short;
alter table public.reviews add constraint reviews_note_short check (char_length(note) <= 60);

create table if not exists public.note_reports (
  review_id uuid not null references public.reviews(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  note text not null, -- What it said when it was reported, in case it's changed later.
  created_at timestamptz not null default now(), primary key (review_id, reporter_id));
alter table public.note_reports enable row level security;

drop policy if exists rm_note_reports_read on public.note_reports;
drop policy if exists rm_note_reports_insert on public.note_reports;
create policy rm_note_reports_read on public.note_reports for select to authenticated using (reporter_id = (select auth.uid()));
create policy rm_note_reports_insert on public.note_reports for insert to authenticated with check (
  reporter_id = (select auth.uid()) and exists (select 1 from public.reviews r where r.id = review_id and r.note = note_reports.note));
revoke all on public.note_reports from anon, authenticated;
grant select, insert on public.note_reports to authenticated;

-- Same 2-step rule as every other table.
drop policy if exists two_step_insert on public.note_reports;
drop policy if exists two_step_read on public.note_reports;
create policy two_step_insert on public.note_reports as restrictive for insert to authenticated with check ((select public.passed_two_step()));
create policy two_step_read on public.note_reports as restrictive for select to authenticated using ((select public.passed_two_step()));

commit;

select exists (select 1 from information_schema.columns where table_name = 'reviews' and column_name = 'note') as notes_ready,
  to_regclass('public.note_reports') is not null as reports_ready;
