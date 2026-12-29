# Handoff: where Samerow is right now

Updated before every push. Replace what's out of date instead of adding to the bottom. History is in `git log`, decisions are in `NOTES.md`, and plans for features are in `specs/`.

Last updated: 2026-12-29. Branch: `redesign/poster-wall` (`main` is still the original version).

## Next

1. Adonte approves the plan in [specs/crew.md](specs/crew.md).
2. Build it in that order: report and block, slur filter, Crew, catchphrase.

No new movie features until Crew works.

## Waiting on Adonte

- Approve the Crew plan, including database updates to the live "Movie App" project.
- Should the Reports page be able to suspend an account? Recommended: yes.

## Set up after a pull

- Run `npm install`.
- `.env.local` is not on GitHub. Names: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `TMDB_API_KEY`, and `SERPAPI_KEY` (optional, for showtimes).
- Delete `.next` only while the dev server is stopped.
- All computers share one live Supabase project, "Movie App". A migration already applied from one computer must not be run again from another.

## Database

Every file in `supabase/migrations/` up to `20261229130000_review_memes.sql` is recorded as applied. Never run `supabase/reset_everything.sql` or `supabase/test_data/start_over_with_bots.sql`; they wipe data. The database holds Adonte's account plus 24 test bots.

## Built

- Five tabs: Home, Search, Crew (placeholder), Groups, You. Movie night is in the top bar.
- Home with friends' notes, ticket stubs, reviews and suggested films.
- Profiles ("crew pass"), private pages, follow requests, yearly ticket tiers, monthly titles.
- Review wall with memes, spoiler blur, viewing formats.
- Groups with chat, owners and co-owners, invites, weekly movie vote. Outings with their own chat.
- Account settings, 2-step sign-in, password reset.
- Trivia, points, ranks and leaderboard are hidden; the code is kept.

## Not confirmed

- Live chat between two real people.
- Showtimes with a real `SERPAPI_KEY`.
- Password reset and email change with real emails.

## Before real people join

- Report and block everywhere (part of the Crew plan).
- Deleting a review; editing an outing.
- Next.js security update. On 2026-12-29 `npm install` reported 21 vulnerabilities (2 critical, 9 high), not yet reviewed. Don't run `npm audit fix --force` blindly.
- Privacy and terms pages.
- A new TMDB key.
- Run `supabase/test_data/remove_bots.sql`.
- Limit Claude's Supabase access to read-only.
- A domain and email service, then the designs in `supabase/email_templates/`.

## Watch out for

- An outing's chat is a row in `groups` with `for_outing` set. Leave it out anywhere that lists groups.
- Short class names in `app/globals.css` clash easily. Search for a name before using it.
- After changing `app/globals.css`, check the running app shows it; restart the dev server if not.
- Computer size only. Phone work is on hold.

## Where things are

- `lib/server/`: movie data, Movie night, theaters, showtimes (server only).
- `lib/db.js`: Supabase calls. `lib/brand.js`: the visible name.
- `components/`: `Chat.js`, `MoviePanel.js`, `ui.js` (shared pieces).
- `scripts/build-films.mjs`: refreshes Movie night's film list, about monthly.
