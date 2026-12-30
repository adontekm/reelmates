-- Crew, version 2: a time frame, details for each role, script pages only the crew can open, and audition videos only
-- the poster can watch. Removes the old "roles" and "paid" columns, whose contents move to the new ones. Safe to run more than once.
begin;

alter table public.projects add column if not exists kind text not null default 'Other' check (kind in ('Short film', 'Feature', 'Series', 'Music video', 'Documentary', 'Commercial', 'Student film', 'Web video', 'Other'));
alter table public.projects add column if not exists genre text check (char_length(genre) <= 30);
alter table public.projects add column if not exists ends_on date;
alter table public.projects add column if not exists rough text check (char_length(btrim(rough)) between 1 and 40); -- "Spring 2027", when there are no dates yet.
alter table public.projects add column if not exists last_day date; -- When it drops off the page.
alter table public.projects add column if not exists shoot_days int check (shoot_days between 1 and 365);
alter table public.projects add column if not exists days text[] not null default '{}' check (days <@ array['Weekdays', 'Weekends', 'Nights']);
alter table public.projects add column if not exists remote boolean not null default false;
alter table public.projects add column if not exists pay text not null default 'unpaid' check (pay in ('paid', 'unpaid', 'later'));
alter table public.projects add column if not exists pay_note text check (char_length(pay_note) <= 60);
alter table public.projects add column if not exists apply_by date;
alter table public.projects alter column happens_on drop not null;
alter table public.projects drop constraint if exists projects_about_check;
alter table public.projects add constraint projects_about_check check (char_length(btrim(about)) between 1 and 1000);
alter table public.projects drop constraint if exists projects_frame;
alter table public.projects add constraint projects_frame check ((happens_on is null) <> (rough is null) and (ends_on is null or ends_on >= happens_on));
update public.projects set last_day = coalesce(ends_on, happens_on) where last_day is null;
alter table public.projects alter column last_day set not null;
drop index if exists public.projects_on;
create index if not exists projects_last on public.projects (last_day) where cancelled_at is null;

create table if not exists public.project_roles (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  spot int not null default 0, -- The order they're listed in.
  role text not null check (role in ('Actor','Animator','Cinematographer','Composer','Costume','Director','Editor','Gaffer','Makeup','Producer','Production design','Sound','VFX','Writer')),
  people int not null default 1 check (people between 1 and 50),
  about text check (char_length(about) <= 500),
  experience text check (experience in ('Some', 'A lot')),
  pay text check (char_length(pay) <= 60),
  gear text check (gear in ('own', 'provided')),
  name text check (char_length(name) <= 60),
  part text check (part in ('Lead', 'Supporting', 'Background')),
  age_from int check (age_from between 0 and 100), age_to int check (age_to between 0 and 100),
  gender text check (gender in ('Woman', 'Man', 'Non-binary')),
  skills text check (char_length(skills) <= 120),
  sides text check (char_length(sides) <= 800), -- A few lines to read. Anyone can see them.
  video boolean not null default false,
  filled boolean not null default false,
  check (age_to >= age_from),
  -- Only acting roles describe a person. A crew post can't ask for an age or gender.
  check (case when role = 'Actor' then gear is null else name is null and part is null and age_from is null and age_to is null and gender is null and skills is null and sides is null and not video end));
create index if not exists project_roles_of on public.project_roles (project_id);
create table if not exists public.project_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  path text not null unique,
  created_at timestamptz not null default now());
create index if not exists project_files_of on public.project_files (project_id);

alter table public.project_people add column if not exists id uuid not null default gen_random_uuid() unique; -- So it can be reported.
alter table public.project_people add column if not exists role_id uuid references public.project_roles(id) on delete set null;
alter table public.project_people add column if not exists note text check (char_length(note) <= 500);
alter table public.project_people add column if not exists link text check (link ~ '^https://[^\s<>"]+$' and char_length(link) <= 200);
alter table public.project_people add column if not exists age int check (age between 18 and 110);
alter table public.project_people add column if not exists for_child boolean not null default false;
alter table public.project_people add column if not exists video text;
create index if not exists project_people_role on public.project_people (role_id);

-- Moves anything posted with the first version over.
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'projects' and column_name = 'roles') then
    update public.projects set pay = case when paid then 'paid' else 'unpaid' end;
    insert into public.project_roles (project_id, spot, role) select p.id, r.n, r.role from public.projects p, unnest(p.roles) with ordinality r(role, n) where not exists (select 1 from public.project_roles x where x.project_id = p.id);
    update public.project_people x set role_id = r.id from public.project_roles r where r.project_id = x.project_id and r.role = x.role and x.role_id is null;
    alter table public.projects drop column roles, drop column paid;
  end if;
end $$;

alter table public.project_roles enable row level security;
alter table public.project_files enable row level security;
revoke all on public.project_roles, public.project_files from anon, authenticated;
grant select on public.project_roles to anon, authenticated;
grant select on public.project_files to authenticated;
drop policy if exists rm_project_roles_read on public.project_roles;
create policy rm_project_roles_read on public.project_roles for select to public using (exists (select 1 from public.projects p where p.id = project_id));
drop policy if exists rm_project_files_read on public.project_files;
create policy rm_project_files_read on public.project_files for select to authenticated using ((select public.passed_two_step()) and (public.my_project(project_id) or public.on_project(project_id)));

-- Posting goes through save_project now, so a project and its roles are always saved together.
drop policy if exists rm_projects_insert on public.projects;
revoke insert on public.projects from authenticated;
revoke insert (creator_id, title, about, city, happens_on) on public.projects from authenticated;
drop trigger if exists rm_check_project on public.projects;
drop function if exists public.check_project();

drop trigger if exists rm_words on public.projects;
create trigger rm_words before insert or update of title, about, city, genre, rough, pay_note on public.projects for each row execute function public.check_words('title', 'about', 'city', 'genre', 'rough', 'pay_note');
drop trigger if exists rm_words on public.project_roles;
create trigger rm_words before insert or update of name, about, pay, skills, sides on public.project_roles for each row execute function public.check_words('name', 'about', 'pay', 'skills', 'sides');
drop trigger if exists rm_words on public.project_people;
create trigger rm_words before insert or update of note, link on public.project_people for each row execute function public.check_words('note', 'link');
drop trigger if exists rm_words on public.project_files;
create trigger rm_words before insert on public.project_files for each row execute function public.check_words('name');

create or replace function public.can_post() returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.passed_two_step() then raise exception 'Log in first'; end if;
  if public.suspended() then raise exception 'Your account is suspended. You can look around, but you can’t post or join anything.'; end if;
end $$;

-- Posts a project, or saves changes to one when `pid` is given. Roles keep their id, so people who are in stay on theirs.
create or replace function public.save_project(pid uuid, p jsonb, needs jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare old public.projects; me uuid := auth.uid(); n jsonb; i int := 0; kept uuid[] := '{}'; rid uuid; actor boolean;
  starts date := nullif(p->>'happens_on', '')::date; ends date := nullif(p->>'ends_on', '')::date; loose text := nullif(btrim(p->>'rough'), ''); last date;
begin
  perform public.can_post();
  if pid is not null then
    select * into old from public.projects where id = pid and creator_id = me for update;
    if not found then raise exception 'Only the person who posted it can change it.'; end if;
    if old.cancelled_at is not null then raise exception 'That project was cancelled.'; end if;
  else
    perform 1 from public.profiles where id = me for update;
    if (select count(*) from public.projects where creator_id = me and cancelled_at is null and last_day >= current_date) >= 5 then raise exception 'You have five projects up already. Cancel one to post another.'; end if;
  end if;
  if (starts is null) = (loose is null) then raise exception 'Say when it happens.'; end if;
  if starts is null then ends := null; end if;
  if ends < starts then raise exception 'The last day has to come after the first.'; end if;
  -- A project with no dates stays up for six months after it was last saved.
  last := coalesce(ends, starts, current_date + 180);
  -- A day of slack, since the database keeps London time.
  if last < current_date - 1 or (starts < current_date - 1 and starts is distinct from old.happens_on) then raise exception 'Pick a date that hasn’t passed.'; end if;
  if last > current_date + 1100 then raise exception 'Pick dates in the next three years.'; end if;
  if jsonb_typeof(needs) is distinct from 'array' or jsonb_array_length(needs) not between 1 and 15 then raise exception 'Add between 1 and 15 roles.'; end if;

  if pid is null then
    insert into public.projects (creator_id, title, about, city, happens_on, rough, last_day) values (me, btrim(p->>'title'), btrim(p->>'about'), btrim(p->>'city'), starts, loose, last) returning id into pid;
  end if;
  update public.projects set title = btrim(p->>'title'), about = btrim(p->>'about'), city = btrim(p->>'city'), happens_on = starts, ends_on = ends, rough = loose, last_day = last,
    kind = p->>'kind', genre = nullif(btrim(p->>'genre'), ''), shoot_days = nullif(p->>'shoot_days', '')::int,
    days = array(select jsonb_array_elements_text(coalesce(nullif(p->'days', 'null'), '[]'))), remote = coalesce((p->>'remote')::boolean, false),
    pay = p->>'pay', pay_note = case when p->>'pay' <> 'unpaid' then nullif(btrim(p->>'pay_note'), '') end, apply_by = nullif(p->>'apply_by', '')::date where id = pid;

  for n in select * from jsonb_array_elements(needs) loop
    i := i + 1; rid := null; actor := n->>'role' = 'Actor';
    select id into rid from public.project_roles where project_id = pid and id::text = n->>'id' and not id = any (kept);
    if rid is null then insert into public.project_roles (project_id, role) values (pid, n->>'role') returning id into rid; end if;
    kept := kept || rid;
    update public.project_roles set spot = i, role = n->>'role', people = coalesce(nullif(n->>'people', '')::int, 1), about = nullif(btrim(n->>'about'), ''),
      experience = nullif(n->>'experience', ''), pay = nullif(btrim(n->>'pay'), ''), filled = coalesce((n->>'filled')::boolean, false),
      gear = case when not actor then nullif(n->>'gear', '') end, name = case when actor then nullif(btrim(n->>'name'), '') end, part = case when actor then nullif(n->>'part', '') end,
      age_from = case when actor then nullif(n->>'age_from', '')::int end, age_to = case when actor then nullif(n->>'age_to', '')::int end,
      gender = case when actor then nullif(n->>'gender', '') end, skills = case when actor then nullif(btrim(n->>'skills'), '') end,
      sides = case when actor then nullif(btrim(n->>'sides'), '') end, video = actor and coalesce((n->>'video')::boolean, false) where id = rid;
  end loop;
  delete from public.project_roles where project_id = pid and not id = any (kept);
  update public.groups set name = left(btrim(p->>'title'), 60) where for_project = pid;
  return pid;
end $$;
create or replace function public.fill_role(rid uuid, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.can_post();
  update public.project_roles set filled = yes where id = rid and public.my_project(project_id);
  if not found then raise exception 'Only the person who posted it can change it.'; end if;
end $$;

drop function if exists public.im_in(uuid, text);
create or replace function public.im_in(rid uuid, note text default null, link text default null, age int default null, for_child boolean default false) returns void language plpgsql security definer set search_path = '' as $$
declare p public.projects; r public.project_roles;
begin
  perform public.can_post();
  select * into r from public.project_roles where id = rid;
  if r.id is null then raise exception 'They took that role down. Pick another one.'; end if;
  select * into p from public.projects where id = r.project_id;
  if p.creator_id in (select public.blocked_people()) then raise exception 'That project is gone.'; end if;
  if p.creator_id = auth.uid() then raise exception 'This one’s yours.'; end if;
  if p.cancelled_at is not null then raise exception 'That project was cancelled.'; end if;
  if p.last_day < current_date - 1 then raise exception 'That project already happened.'; end if;
  if p.apply_by < current_date - 1 then raise exception 'They stopped taking people for this one.'; end if;
  if r.filled then raise exception 'That role is filled.'; end if;
  if im_in.age < 18 then raise exception 'You have to be 18. A parent or guardian can send this for someone younger.'; end if;
  if r.age_to < 18 and not coalesce(im_in.for_child, false) then raise exception 'This role is for someone under 18, so a parent or guardian has to send it.'; end if;
  insert into public.project_people (project_id, user_id, role, role_id, note, link, age, for_child)
    values (p.id, auth.uid(), r.role, r.id, nullif(btrim(im_in.note), ''), nullif(btrim(im_in.link), ''), case when im_in.for_child then null else im_in.age end, coalesce(im_in.for_child, false))
    on conflict (project_id, user_id) do update set role = excluded.role, role_id = excluded.role_id, note = excluded.note, link = excluded.link, age = excluded.age, for_child = excluded.for_child
    where public.project_people.answer = 'waiting';
end $$;

-- Files ---------------------------------------------------------------------------
-- Both folders are private. A file is named <who sent it>/<project>_<time>.<type>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('scripts', 'scripts', false, 10485760, array['application/pdf']), ('auditions', 'auditions', false, 52428800, array['video/mp4', 'video/quicktime', 'video/webm'])
  on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.reported_file(bucket text, file text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.reports where image = bucket || '/' || file) $$;
create or replace function public.can_open_file(bucket text, file text) returns boolean language sql stable security definer set search_path = '' as $$
  select case bucket
    when 'scripts' then exists (select 1 from public.project_files f join public.projects p on p.id = f.project_id where f.path = file and (p.creator_id = (select auth.uid()) or public.on_project(p.id)))
    when 'auditions' then exists (select 1 from public.project_people x join public.projects p on p.id = x.project_id where x.video = file and p.creator_id = (select auth.uid()) and x.user_id not in (select public.blocked_people()))
    else false end or (public.is_app_admin() and public.reported_file(bucket, file)) $$;
-- Scripts come from whoever posted the project, videos from someone waiting for an answer. Stops before the plan's space runs out.
create or replace function public.can_add_file(bucket text, file text) returns boolean language sql stable security definer set search_path = '' as $$
  select split_part(file, '/', 1) = (select auth.uid())::text and not public.suspended()
    and (select coalesce(sum((o.metadata->>'size')::bigint), 0) from storage.objects o where o.bucket_id in ('scripts', 'auditions')) < 700000000
    and (select count(*) from storage.objects o where o.bucket_id = bucket and o.name like (select auth.uid())::text || '/' || split_part(split_part(file, '/', 2), '_', 1) || '\_%') < 4
    and case bucket
      when 'scripts' then exists (select 1 from public.projects p where p.id::text = split_part(split_part(file, '/', 2), '_', 1) and p.creator_id = (select auth.uid()) and p.cancelled_at is null)
      when 'auditions' then exists (select 1 from public.project_people x where x.project_id::text = split_part(split_part(file, '/', 2), '_', 1) and x.user_id = (select auth.uid()) and x.answer = 'waiting')
      else false end $$;
drop policy if exists rm_crew_files_add on storage.objects;
drop policy if exists rm_crew_files_see on storage.objects;
drop policy if exists rm_crew_files_remove on storage.objects;
create policy rm_crew_files_add on storage.objects for insert to authenticated with check (bucket_id in ('scripts', 'auditions') and (select public.passed_two_step()) and public.can_add_file(bucket_id, name));
create policy rm_crew_files_see on storage.objects for select to authenticated using (bucket_id in ('scripts', 'auditions') and (select public.passed_two_step()) and ((storage.foldername(name))[1] = (select auth.uid())::text or public.can_open_file(bucket_id, name)));
-- Nobody but the main account can delete something that was reported.
create policy rm_crew_files_remove on storage.objects for delete to authenticated using (bucket_id in ('scripts', 'auditions') and (select public.passed_two_step()) and case when public.reported_file(bucket_id, name) then (select public.is_app_admin())
  else (storage.foldername(name))[1] = (select auth.uid())::text or (bucket_id = 'auditions' and public.can_open_file(bucket_id, name)) end);

-- Puts an uploaded video on your "I'm in". Null takes it off.
create or replace function public.set_video(pid uuid, file text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.can_post();
  if file is not null and (file not like auth.uid()::text || '/' || pid::text || '\_%' or not exists (select 1 from storage.objects where bucket_id = 'auditions' and name = file)) then raise exception 'That video didn’t upload. Try again.'; end if;
  update public.project_people set video = file where project_id = pid and user_id = auth.uid() and answer = 'waiting';
  if not found then raise exception 'They already answered.'; end if;
end $$;
create or replace function public.add_script(pid uuid, file text, title text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.can_post();
  perform 1 from public.projects where id = pid and creator_id = auth.uid() and cancelled_at is null for update;
  if not found then raise exception 'Only the person who posted it can add script pages.'; end if;
  if file is null or file not like auth.uid()::text || '/' || pid::text || '\_%' or not exists (select 1 from storage.objects where bucket_id = 'scripts' and name = file) then raise exception 'That PDF didn’t upload. Try again.'; end if;
  if (select count(*) from public.project_files where project_id = pid) >= 3 then raise exception 'Three PDFs is the most. Take one off first.'; end if;
  insert into public.project_files (project_id, name, path) values (pid, left(btrim(title), 80), file);
end $$;
create or replace function public.drop_script(fid uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.passed_two_step() then raise exception 'Log in first'; end if;
  delete from public.project_files where id = fid and public.my_project(project_id);
end $$;

-- Reports --------------------------------------------------------------------------
alter table public.reports drop constraint if exists reports_kind_check;
alter table public.reports add constraint reports_kind_check check (kind in ('review', 'note', 'profile', 'message', 'outing', 'group', 'project', 'audition', 'script'));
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
    select p.creator_id, concat_ws(E'\n', p.about, p.city, p.genre, p.rough, p.pay_note, (select string_agg(concat_ws(', ', r.role, r.name, r.about, r.skills, r.pay, r.sides), E'\n' order by r.spot) from public.project_roles r where r.project_id = p.id)), p.title into about, said, place from public.projects p where p.id = target;
  elsif what = 'audition' then
    select x.user_id, concat_ws(E'\n', x.note, x.link), p.title, 'auditions/' || x.video into about, said, place, image from public.project_people x join public.projects p on p.id = x.project_id where x.id = target and p.creator_id = auth.uid();
  elsif what = 'script' then
    select p.creator_id, f.name, p.title, 'scripts/' || f.path into about, said, place, image from public.project_files f join public.projects p on p.id = f.project_id where f.id = target and public.on_project(p.id);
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
  elsif what = 'audition' then update public.project_people set note = null, link = null, video = null where id = target;
  elsif what = 'script' then delete from public.project_files where id = target;
  else raise exception 'Unknown report'; end if;
end $$;

revoke execute on function public.can_post(), public.report_copy(text, uuid), public.take_down(text, uuid) from public, anon, authenticated;
revoke execute on function public.save_project(uuid, jsonb, jsonb), public.fill_role(uuid, boolean), public.im_in(uuid, text, text, int, boolean), public.set_video(uuid, text), public.add_script(uuid, text, text), public.drop_script(uuid), public.reported_file(text, text), public.can_open_file(text, text), public.can_add_file(text, text) from public, anon;
grant execute on function public.save_project(uuid, jsonb, jsonb), public.fill_role(uuid, boolean), public.im_in(uuid, text, text, int, boolean), public.set_video(uuid, text), public.add_script(uuid, text, text), public.drop_script(uuid), public.reported_file(text, text), public.can_open_file(text, text), public.can_add_file(text, text) to authenticated;
commit;
notify pgrst, 'reload schema';

-- ready should say true.
select 'crew roles and videos' as "update", to_regclass('public.project_roles') is not null and (select count(*) from storage.buckets where id in ('scripts', 'auditions') and not public) = 2 as "ready";
