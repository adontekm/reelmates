# Handoff: where Samerow is right now

Updated before every push. Replace what's out of date instead of adding to the bottom. What happened in each session is in [handoffs/handoff-1.md](handoffs/handoff-1.md) (current history file, newest first), decisions are in `NOTES.md`, and plans for features are in `specs/`.

Last updated: 2026-12-29. Branch: `redesign/poster-wall` (`main` is still the original version).

## Next

1. Adonte tries it: post a project with roles, a PDF and an ask for a video. Then a second person says "I'm in" with a real phone video.

No new movie features until Crew works with real people.

## Waiting on Adonte

- Set a city in Settings, so Crew shows it first.
- Look over the blocked words in `20261230010000_slur_filter.sql`. It blocks both forms of the N-word, and "retard" and "retarded".

## Set up after a pull

- Run `npm install`.
- `.env.local` is not on GitHub. Names: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `TMDB_API_KEY`, and `SERPAPI_KEY` (optional, for showtimes).
- Delete `.next` only while the dev server is stopped.
- All computers share one live Supabase project, "Movie App". A migration already applied from one computer must not be run again from another.

## Database

Every file in `supabase/migrations/` up to `20261231000000_crew_roles_and_videos.sql` is applied (the last four on 2026-12-29). Never run `supabase/reset_everything.sql` or `supabase/test_data/start_over_with_bots.sql`; they wipe data. The database holds Adonte's account plus 24 test bots.

## Built

- Five tabs: Home, Search, Crew, Groups, You. Movie night is in the top bar.
- Home with friends' notes, ticket stubs, reviews and suggested films.
- Profiles ("crew pass"), private pages, follow requests, yearly ticket tiers, monthly titles.
- Review wall with memes, spoiler blur, viewing formats.
- Groups with chat, owners and co-owners, invites, weekly movie vote. Outings with their own chat.
- Crew: project posts with a time frame and details per role, a page per project, "I'm in" with a note, link, age and audition video, script pages only the crew can open, a chat per project, people by role and city.
- Report or block everywhere, suspending, slur filter, online dot, About page.
- Account settings, 2-step sign-in, password reset.
- Trivia, points, ranks and leaderboard are hidden; the code is kept.

## Not confirmed

- Live chat between two real people, and Crew between two real people.
- Showtimes with a real `SERPAPI_KEY`.
- Password reset and email change with real emails.

## Before real people join

- Deleting a review; editing an outing.
- Next.js security update. On 2026-12-29 `npm install` reported 21 vulnerabilities (2 critical, 9 high), not yet reviewed. Don't run `npm audit fix --force` blindly.
- Privacy and terms pages.
- A new TMDB key.
- Run `supabase/test_data/remove_bots.sql`.
- Limit Claude's Supabase access to read-only.
- A domain and email service, then the designs in `supabase/email_templates/`.

## Watch out for

- Audition videos and scripts are in private storage folders. The free Supabase plan holds 1 GB in all and 50 MB a file, so new ones are refused past about 700 MB.
- Projects are saved only through `save_project()`, never a direct insert.
- An outing's chat is a row in `groups` with `for_outing` set, and a project's chat has `for_project` set. Leave both out anywhere that lists groups.
- Short class names in `app/globals.css` clash easily. Search for a name before using it.
- After changing `app/globals.css`, check the running app shows it; restart the dev server if not.
- The site keeps its sign-in in cookies, and every `localhost` address shares them. Don't clear cookies while testing on another port, or it signs Adonte out of the real site.
- `blocked_people()` can be called by anyone signed in, so someone technical could learn the id of a person who blocked them. Worth closing before launch.
- Computer size only. Phone work is on hold.
- Database updates go through the Supabase connector. Try each on practice data first, never on Adonte's real account.

## Where things are

- `lib/server/`: movie data, Movie night, theaters, showtimes (server only).
- `lib/db.js`: Supabase calls. `lib/brand.js`: the visible name.
- `components/`: `DatePicker.js` (use it for every date), `Safety.js` (report or block), `Projects.js` (cards), `PostProject.js` (the form), `ImIn.js` (I'm in and the video player), `Chat.js`, `MoviePanel.js`, `ui.js` (shared pieces).
- `scripts/build-films.mjs`: refreshes Movie night's film list, about monthly.
