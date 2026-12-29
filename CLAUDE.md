@AGENTS.md

Read NOTES.md before starting work. Whenever a big decision is made (product, stack, schema, scope, name, deploy), add it to its decision log with the date and update the affected section.

## Where we're at (2026-12-26)

**Stack:** Next.js App Router (JavaScript), Tailwind CSS v4, Supabase (auth, PostgreSQL, row-level security), TMDB API. Runs locally with `npm run dev`; Vercel is the planned deploy target.

**Built:** the Poster Wall design (light and dark) on every page, plus genre picks at signup (`app/welcome`), For You with the film question game (`components/LineGame.js`), ranks and `app/leaderboard`, Movie night, Back in theaters, viewing formats, spoiler blur, credits, four favorites, and groups with an iMessage-style chat (`components/Chat.js`), and account settings. All on the `redesign/poster-wall` branch.

**Database:** `supabase/migrations/20261226000000_groups_chat_and_film_features.sql`, `20261227000000_weekly_group_pick.sql` and `20261227120000_account_settings.sql` were run by Adonte in Supabase on 2026-12-27. So was `20261227180000_reserve_username.sql`, and `20261227190000_drop_old_signup_rule.sql` on 2026-12-28 (usernames are unique in the database). `ready` in `context/AuthContext.js` checks for it, and the app hides what needs it if it is missing.

**Where things are:** `lib/server/tmdb.js` (server-only movie data), `app/api/movies/[kind]` (its API), `lib/server/night.js` and `moods.js` (how Movie night picks, from `films.json`, which `scripts/build-films.mjs` makes), `lib/db.js` (Supabase calls), `lib/server/places.js` and `app/api/places` (theater search), `components/ui.js` (shared pieces), `app/globals.css` (design tokens and styles).

**Known gaps:**
- Live chat between two people is not confirmed on the real database.
- Line game points are saved by the browser, so they can be faked. The review spam check also runs only in the browser.
- Showtimes inside planning need `SERPAPI_KEY` in `.env.local` and haven't been tried with a real key. Without it, planning shows links.
- Theater search uses free map services with strict limits.
- After changing `app/globals.css`, check the running app shows it. The dev server once kept serving old styles until it was restarted.
- Next.js 16.2.4 has known security issues. Update before deploying.

- The leaderboard only counts the latest 1,000 right answers.
- App-like feel (instant pages, install to phone) was asked for on 2026-12-27 and is not built.
- Password reset and email change links haven't been tried with real emails.
- Emails still use Supabase's sender and design. Needs a domain and an email service, then the designs in `supabase/email_templates/`.
- Keep the app to a few core ideas (see NOTES.md, 2026-12-27). Don't add features to the chat.

- Reviews and memes can't be reported yet. Build that before real people join.
- Short class names in `app/globals.css` clash easily (`.n1` once stretched a chat). Search for a name before using it.

**Next:** Follow the 2026-12-28 direction and build order in NOTES.md, one step at a time. Step 1 (new look, tickets, friend notes) is on this branch. Home is endless and For You is folded into it. `supabase/test_data/start_over_with_bots.sql` (friend notes, main account, wipe, bots) was run by Adonte on 2026-12-28, so the real database now has him plus 24 bots. Run `remove_bots.sql` before real people join. Step 2 (the five tabs) is built too. The "joined the group" line is on (`20261228180000_joined_group.sql` was run 2026-12-28). Step 3 (profiles with roles, city, links, photo) is built and its database update is applied. The visible name is Samerow as a trial (`lib/brand.js`). Groups and the profile (crew pass) were redesigned 2026-12-28. Private pages, friends-only follower lists, monthly titles, the review wall, and outing chats with check-in were built 2026-12-28 (`20261229000000_private_pages_and_outing_chats.sql`, applied the same day). Group owners and co-owners, invites, and memes on reviews were added the same day (`20261229120000_group_invites_and_owners.sql` and `20261229130000_review_memes.sql`, both applied). An outing's chat is a row in `groups` with `for_outing` set, so leave those out anywhere that lists groups. Launch city is Columbus. Step 4 is member search by role and city. Claude applies database updates through the Supabase connector (project "Movie App"); ask before deleting anything. Work at computer size only: phone is on hold (2026-12-28).

**Git:** `movieapp/` is the repo root. Never commit `.env*` files or print their values.
