-- Slurs are blocked everywhere people type. Swearing is fine. This file has to spell the words out to block them.
-- It deletes nothing, and it is safe to run more than once.
begin;

-- 'whole' matches the word on its own, 'inside' also matches in the middle of another word, and 'ok' is a normal
-- phrase that is taken out before checking. Nobody can read this table from the website.
create table if not exists public.slur_words (word text primary key, kind text not null default 'whole' check (kind in ('whole', 'inside', 'ok')));
alter table public.slur_words enable row level security;
revoke all on public.slur_words from anon, authenticated;
insert into public.slur_words (word, kind) values
  ('nigger', 'inside'), ('faggot', 'inside'), ('sandnigga', 'inside'), ('jigaboo', 'inside'), ('wetback', 'inside'), ('raghead', 'inside'), ('towelhead', 'inside'), ('mudslime', 'inside'), ('zipperhead', 'inside'), ('shemale', 'inside'),
  ('nigga', 'whole'), ('niggah', 'whole'), ('nigguh', 'whole'), ('niggar', 'whole'), ('niggir', 'whole'), ('nigglet', 'whole'), ('niglet', 'whole'), ('nignog', 'whole'), ('negroid', 'whole'), ('darkie', 'whole'), ('coon', 'whole'), ('golliwog', 'whole'), ('kaffir', 'whole'),
  ('fag', 'whole'), ('faggy', 'whole'), ('faggit', 'whole'), ('fagget', 'whole'), ('fagot', 'whole'), ('dyke', 'whole'), ('poofter', 'whole'), ('tranny', 'whole'), ('trannie', 'whole'),
  ('kike', 'whole'), ('kyke', 'whole'), ('heeb', 'whole'), ('spic', 'whole'), ('spick', 'whole'), ('beaner', 'whole'), ('chink', 'whole'), ('chinky', 'whole'), ('gook', 'whole'), ('jap', 'whole'), ('paki', 'whole'), ('injun', 'whole'), ('squaw', 'whole'),
  ('retard', 'whole'), ('retarded', 'whole'), ('porch monkey', 'whole'), ('camel jockey', 'whole'), ('slant eye', 'whole'), ('sand monkey', 'whole'),
  ('van dyke', 'ok'), ('vandyke', 'ok'), ('maine coon', 'ok'), ('kaffir lime', 'ok'), ('spic and span', 'ok'), ('spick and span', 'ok'), ('chink in the', 'ok'), ('chink in his', 'ok'), ('chink in her', 'ok'), ('chink in their', 'ok'), ('chinks in the', 'ok'), ('chink of light', 'ok'), ('snigger', 'ok')
on conflict (word) do update set kind = excluded.kind;

-- Lets people stretch a letter ("ssslur") without catching normal words: "Jaap" is a name and "Niger" is a country.
create or replace function public.slur_pattern(word text) returns text language sql immutable set search_path = '' as $$
  select string_agg(case when c = ' ' then '[^a-z]*' when n > 1 then c || '{2,}' when last then c || '+' else '(?:' || c || '|' || c || '{3,})' end, '' order by at)
  from (select m[1] as run, left(m[1], 1) as c, length(m[1]) as n, at, at = max(at) over () as last
    from regexp_matches(word, '((.)\2*)', 'g') with ordinality x(m, at)) r $$;

create or replace function public.has_slur(said text, titles text[] default '{}') returns boolean language plpgsql stable security definer set search_path = '' as $$
declare t text; v text; w record; ok text;
begin
  if coalesce(said, '') = '' then return false; end if;
  -- Accents, look-alike letters and invisible characters off.
  t := regexp_replace(normalize(lower(said), NFKD), '[\u0300-\u036f\u200b-\u200f\u2060\ufeff\u00ad]', '', 'g');
  t := translate(t, 'аеорсухіѕ’', 'aeopcyxis''');
  foreach ok in array titles loop if char_length(ok) > 0 then t := replace(t, normalize(lower(ok), NFKD), ' . '); end if; end loop;
  for w in select word from public.slur_words where kind = 'ok' order by length(word) desc loop t := regexp_replace(t, '\m' || w.word, '.', 'g'); end loop;
  -- Three ways of reading it: as typed, with numbers and signs read as letters, and spaced-out letters joined up.
  foreach v in array array[t,
      translate(regexp_replace(regexp_replace(t, '(?<=[a-z0-9])[!|](?=[a-z0-9])', 'i', 'g'), '(?<=[a-z0-9])[*](?=[a-z0-9])', '', 'g'), '4@3€105$7+', 'aaeeiosstt'),
      (select string_agg(regexp_replace(m[1], '[^a-z]', '', 'g'), ' ') from regexp_matches(translate(t, '4@31!05$7', 'aaeiiosst'), '(?<![a-z])((?:[a-z][^a-z\n]{1,3}){2,}[a-z])(?![a-z])', 'g') m)] loop
    continue when v is null;
    for w in select word, kind from public.slur_words where kind <> 'ok' loop
      if v ~ (case when w.kind = 'inside' then public.slur_pattern(w.word) else '(?<![a-z])' || public.slur_pattern(w.word) || '[sz]?(?![a-z])' end) then return true; end if;
    end loop;
  end loop;
  return false;
end $$;

-- Give it the columns to check. A movie's own title is always allowed in what people say about it.
create or replace function public.check_words() returns trigger language plpgsql security definer set search_path = '' as $$
declare col text; titles text[] := '{}'; r jsonb := to_jsonb(new);
begin
  if tg_table_name = 'groups' and r->>'for_outing' is not null then return new; end if; -- Named after its movie.
  if r ? 'movie_title' then titles := array[coalesce(r->>'movie_title', '')]; end if;
  if tg_table_name = 'group_messages' then
    titles := titles || array(select distinct movie_title from public.group_messages where group_id = new.group_id and movie_title is not null)
      || array(select o.movie_title from public.outings o where o.group_id = new.group_id or o.id = (select g.for_outing from public.groups g where g.id = new.group_id));
  end if;
  foreach col in array tg_argv loop
    if tg_op = 'INSERT' or r->>col is distinct from to_jsonb(old)->>col then
      if public.has_slur(r->>col, titles) then raise exception 'That has a slur in it. Change it and try again.'; end if;
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists rm_words on public.profiles;
create trigger rm_words before insert or update of username, full_name, bio, location, links on public.profiles for each row execute function public.check_words('username', 'full_name', 'bio', 'location', 'links');
drop trigger if exists rm_words on public.reviews;
create trigger rm_words before insert or update of content, note on public.reviews for each row execute function public.check_words('content', 'note');
drop trigger if exists rm_words on public.group_messages;
create trigger rm_words before insert or update of body on public.group_messages for each row execute function public.check_words('body');
drop trigger if exists rm_words on public.groups;
create trigger rm_words before insert or update of name, description, location on public.groups for each row execute function public.check_words('name', 'description', 'location');
drop trigger if exists rm_words on public.outings;
create trigger rm_words before insert or update of theater, city on public.outings for each row execute function public.check_words('theater', 'city');
drop trigger if exists rm_words on public.movie_quotes;
create trigger rm_words before insert on public.movie_quotes for each row execute function public.check_words('line');

-- Sign-up asks this about a username before the account exists.
create or replace function public.name_ok(name text) returns boolean language sql stable security definer set search_path = '' as $$ select not public.has_slur(left(name, 60)) $$;
revoke execute on function public.has_slur(text, text[]), public.check_words(), public.slur_pattern(text) from public, anon, authenticated;
grant execute on function public.name_ok(text) to anon, authenticated;
commit;
notify pgrst, 'reload schema';

-- ready should say true.
select 'slur filter' as "update", public.has_slur('w3tback') and not public.has_slur('What the fuck, this movie is ass') as "ready";
