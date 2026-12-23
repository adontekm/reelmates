@AGENTS.md

Read NOTES.md before starting work. Whenever a big decision is made (product, stack, schema, scope, name, deploy), add it to its decision log with the date and update the affected section.

## Where we're at (2026-12-23)

**Stack:** Next.js App Router (JavaScript), Tailwind CSS v4, Supabase (auth, PostgreSQL, row-level security), TMDB API. Runs locally with `npm run dev`; Vercel is the planned deploy target.

**Built:** home feed, login, signup, new review, profile, search, movie, groups and outings pages.

**Tested by Adonte in the browser:** signup, login, profile, posting a review, the feed. Search, movie, groups, outings and the retro theme are not confirmed tested.

**Known gaps:**
- Spoiler reviews show a warning label only, no blur.
- The TMDB key is `NEXT_PUBLIC_TMDB_API_KEY`, so the browser can see it.
- The new review page ignores the `?movie=` link from the movie page.
- Only the home feed, navbar, review card and layout have the retro style.

**Next:** finish the code check in NOTES.md (lint, run the app, list bugs), then the spoiler blur, then design Match Score.

**Git:** `movieapp/` is the repo root. Never commit `.env*` files or print their values.
