@AGENTS.md

Read NOTES.md before starting work. Whenever a big decision is made (product, stack, schema, scope, name, deploy), add it to its decision log with the date and update the affected section.

## Where we're at (2026-12-26)

**Stack:** Next.js App Router (JavaScript), Tailwind CSS v4, Supabase (auth, PostgreSQL, row-level security), TMDB API. Runs locally with `npm run dev`; Vercel is the planned deploy target.

**Built:** the Poster Wall design (light and dark) on every page, plus genre picks at signup (`app/welcome`), For You with the film question game (`components/LineGame.js`), ranks and `app/leaderboard`, Movie night, Back in theaters, viewing formats, spoiler blur, credits, four favorites, and groups with an iMessage-style chat (`components/Chat.js`), and account settings. All on the `redesign/poster-wall` branch.

**Database:** `supabase/migrations/20261226000000_groups_chat_and_film_features.sql`, `20261227000000_weekly_group_pick.sql` and `20261227120000_account_settings.sql` were run by Adonte in Supabase on 2026-12-27. `ready` in `context/AuthContext.js` checks for it, and the app hides what needs it if it is missing.

**Where things are:** `lib/server/tmdb.js` (server-only movie data), `app/api/movies/[kind]` (its API), `lib/db.js` (Supabase calls), `lib/server/places.js` and `app/api/places` (theater search), `components/ui.js` (shared pieces), `app/globals.css` (design tokens and styles).

**Known gaps:**
- Live chat between two people is not confirmed on the real database.
- Line game points are saved by the browser, so they can be faked. The review spam check also runs only in the browser.
- Showtimes inside planning need `SERPAPI_KEY` in `.env.local` and haven't been tried with a real key. Without it, planning shows links.
- Theater search uses free map services with strict limits.
- After changing `app/globals.css`, check the running app shows it. The dev server once kept serving old styles until it was restarted.
- Profile photos can't be uploaded yet. The app shows a colored initial.
- Next.js 16.2.4 has known security issues. Update before deploying.

- The leaderboard only counts the latest 1,000 right answers.
- App-like feel (instant pages, install to phone) was asked for on 2026-12-27 and is not built.
- Password reset and email change links haven't been tried with real emails.
- Emails still use Supabase's sender and design. Needs a domain and an email service, then the designs in `supabase/email_templates/`.
- `supabase/migrations/20261227180000_reserve_username.sql` is not confirmed as run.
- Keep the app to a few core ideas (see NOTES.md, 2026-12-27). Don't add features to the chat.

**Next:** Adonte tests it signed in, update Next.js, then design Match Score.

**Git:** `movieapp/` is the repo root. Never commit `.env*` files or print their values.
