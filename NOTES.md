# ReelMates notes

Update this file whenever a big decision is made (product, stack, schema, scope, name, deploy). Add it to the decision log with the date, and correct any section it changes.

## Decision log

- 2026-12-23: Keep project notes in this file.
- 2026-12-23: Keep the code in a private GitHub repo, with `movieapp/` as its root. The repo is `adontekm/reelmates`.
- 2026-12-26: Replace the retro theme with the "Poster Wall" design, with light and dark modes. The clickable mockup is `mockups/look2.html`. Not built into the app yet.
- 2026-12-26: Keep two movie lists. Outings can only be planned for movies in theaters now; any released movie can be rated. TMDB's now-playing list includes re-releases, so it can't be used as is.
- 2026-12-26: One review per movie per person.
- 2026-12-26: Add a For You page: an Instagram Explore-style grid built from ratings, with no video.
- 2026-12-26: Groups get their own section. Each group is open or private and has a name, type and genres. Members can chat and send movies to the group.
- 2026-12-26: ReelMates is for dedicated moviegoers. Earning their trust is a top priority, so no fake reviews or member counts at launch.
- 2026-12-26: Add a Back in theaters section for re-releases. These can be planned and rated.
- 2026-12-26: Add Movie night: people choose where, mood and length, or put their own picks in a hat, and it picks a movie at random.
- 2026-12-26: Added to the mockup to earn fans' trust: how you saw it (IMAX, 70mm and so on), rewatches, spoiler blur in reviews and chat, director, cinematographer and composer credits, and four favorites on profiles.
- 2026-12-26: Build the Poster Wall design and all of the above into the real app. Built on the `redesign/poster-wall` branch.
- 2026-12-26: Add a guess-the-movie line game to For You, worth 10 points per right answer. It uses lines members add, then real taglines from TMDB. Points are saved by the browser, so check answers on the server before adding a leaderboard or prizes.
- 2026-12-26: Reviews are written on the movie page. `/review/new` redirects there.
- 2026-12-26: "In theaters" means a US theatrical release in the last 42 days. "Back in theaters" means a re-release in the last 28 days of a film at least 270 days old. These are release dates, not showtimes.
- 2026-12-26: Movie data goes through `/api/movies`, so the TMDB key stays on the server.
- 2026-12-26: Schema change in `supabase/migrations/20261226000000_groups_chat_and_film_features.sql`: 8 new tables, new columns on reviews, profiles, groups and outings, and access rules. Adonte ran it in Supabase on 2026-12-27, and all 16 tables show row-level security on.
- 2026-12-27: The clickable mockup is retired. The real app is the only version to review. The mockup files stay in `mockups/` for reference.
- 2026-12-27: Move away from a template look: poster credit-block lettering (Sofia Sans Extra Condensed) for headings, a real billing block on movie pages, denser listings, and plain page names instead of slogans.
- 2026-12-27: Ask new members for at least three genres, then four favorites. Genres shape For You, the questions and the order of groups. They are stored on the sign-in account, so other members can't read them. Matching people by genre will need a profile column.
- 2026-12-27: The game asks real film questions built from TMDB credits and dates (director, cinematographer, composer, who played whom, which came first, taglines), plus lines members add.
- 2026-12-27: Points show on profiles as ranks (Extra, Usher, Projectionist, Critic, Director, Auteur), with a weekly and all-time leaderboard. It adds up the latest 1,000 right answers in the browser. Before launch, check answers on the server and add points up in the database.
- 2026-12-27: New accounts must confirm their email (Supabase setting). The profile is created on the first sign-in after that, and `/welcome` finishes any account without one. Supabase's built-in email sender is limited, so connect a real email service before launch.
- 2026-12-27: Supabase appears to have an automatic rule, not in this repo, that makes a starter profile for each new account, named after the email. The app treats a profile with no full name as unfinished, replaces it with the name and username from signup, and asks on `/welcome` if there are none.
- 2026-12-27: The top bar shows your picture and username instead of "Profile". Behind it: your profile, Edit profile (`/settings`), leaderboard, light or dark, sign out. Signing out only affects that browser.
- 2026-12-27: Reviews are checked for gibberish, links, endless repeats and the same review pasted on another movie (`lib/realText.js`). The check runs in the browser and leans forgiving. Before launch, repeat it on the server.
- 2026-12-27: Retention idea: plans with other people are what bring someone back, with the game as a daily extra. The loop is find a movie, plan it with a group, go, then rate it and see what the others thought. The home page now asks "How was it?" for two weeks after an outing.
- 2026-12-27: Outings and in-person groups use real theaters from OpenStreetMap (`lib/server/places.js`), found by location or by city, ZIP or theater name. Location is rounded to about half a mile and isn't stored. The free map services limit heavy use, so move to a paid provider before real traffic.
- 2026-12-27: Showtimes link out to Google and the theater's own site. We don't scrape showtimes. Real times inside the app need a paid or approved source.
- 2026-12-27: Outings hold 10 people at most, so everyone can sit together. Planning opens in its own window with one button instead of sitting beside the rating.
- 2026-12-27: Group types are explained as My friends, People near me, Fans of one genre, and Online. The database still stores the old names (`lib/groups.js`).
- 2026-12-27: Movie pages show the average, how ratings split, six reviews, sorting and Show more. For You has a Movies tab and a Reviews tab, and people's tiles are no longer mixed into the posters.
- 2026-12-27: Weekly group pick. Each member gets one vote for the next round. Voting ends Thursday night Eastern, and the winner is the group's movie from Friday. Ties go to the movie that got its votes first. The home page shows groups waiting on your vote or rating. Needs `supabase/migrations/20261227000000_weekly_group_pick.sql`, which Adonte ran on 2026-12-27.
- 2026-12-27: Real showtimes come from Google through SerpApi (free for 250 searches a month, then $25 for 1,000 as of today). They stay off until `SERPAPI_KEY` is in `.env.local`. One search covers a whole theater and is kept 12 hours, and only signed-in people can start one. Without times, the planning window shows links instead. Built from SerpApi's documented format, not yet tried with a real key.
- 2026-12-27: Direction from Adonte: a small set of unique core ideas, promoted hard, with everything else as mini features. Every screen should be easy enough that nobody has to think. Suggested core three, not confirmed yet: going to the movies together (groups, chat, plans), reviews from people who really go, and Match Score.
- 2026-12-27: Groups are now a messages app, built to feel like iMessage: chat list, bubbles, double tap to like, press and hold for options. Everything else about a group opens from its name. The weekly vote moved there, out of the chat and off the home page.
- 2026-12-27: Creating a group asks only for a name and Friends (private) or Open. Types, genres, theater and description are no longer asked. Private groups are found by invite link, not listed.
- 2026-12-27: Settings has profile, email, password, 2-step sign-in (authenticator app) and delete account, plus Forgot your password on login. Uses `supabase/migrations/20261227120000_account_settings.sql`, which Adonte ran on 2026-12-27. It makes the database enforce 2-step sign-in and adds account deletion. Deleting an account passes its shared groups and outings to someone else in them.
- 2026-12-27: Adonte wiped all test data and accounts to start clean, using `supabase/reset_everything.sql`. It can't be undone, so never run it after launch.
- 2026-12-27: Signup asks for username, email and password, and says right away if the username is taken. After the email link comes full name, then genres, then four favorites. `supabase/migrations/20261227180000_reserve_username.sql` holds the username from the moment of signup.
- 2026-12-27: Email links open `/confirm`, which works on any device. The ReelMates email designs are in `supabase/email_templates/` and must be pasted into Supabase. Until then Supabase's own email and link are used.
- 2026-12-27: Supabase's built-in email is for testing only: 2 emails an hour, only to people on the project's Supabase team, and newer free projects can't change the design. Before other people sign up, connect a real sender (Resend suggested: free for 3,000 a month, needs a domain we own).
- 2026-12-27: If a browser is signed in to a deleted account, the app signs it out.
- 2026-12-27: Launch only when the site feels like a nearly finished product, then improve it with updates. Refine and test locally first. The redesign is saved on GitHub in the `redesign/poster-wall` branch; `main` is still the original version.

## Checked so far (2026-12-23)

From a file listing and the earlier build chat. The code has not been re-read, linted or run yet.

- The app is in `movieapp/`, inside `Movie App (Name Pending)` under OneDrive Documents.
- Pages present: home feed, login, signup, new review, profile, search, movie, groups, outings.
- Spoiler blur: the last `ReviewCard.js` written in the build chat shows only a warning label.
- The TMDB key was set up as `NEXT_PUBLIC_TMDB_API_KEY`, which exposes it to the browser. The handoff below says it should be server-side.
- The theme was changed to a retro video store look (gold and dark brown), which the handoff does not mention.

---

# ReelMates handoff

Written 2026-12-23 from project notes and past chats. **The code was not looked at for this handoff.** The latest description of the build is from 2026-11-16, so check everything here against the repo.

How sure each item is:
- **[Stated]** Adonte said it, pasted it, or it is in the saved project notes
- **[Suggested]** Claude advised it, and no confirmation from Adonte was found
- **[Unsure]** conflicting, missing, or possibly out of date

## Start here (for Claude Code)

1. Read this file, then the repo. Don't change code yet.
2. Report what differs from this handoff: features, schema, stack, and whether the spoiler blur exists.
3. Run the app, lint, and any tests. List real bugs under "Known bugs".
4. Settle the open questions with Adonte before building the Match Score.

Never print or commit values from `.env*` files.

## What it is

- A social platform for film: "Letterboxd + Instagram" for film people. [Stated]
- People connect, post projects they're working on, share film content, find collaborators, rate films, see friends' ratings, and meet in person to make films. [Stated]
- Near-term goal: a working demo to show Azam, a professional contact who asked to see AI-assisted work. That meeting is on hold until the demo is ready. [Stated]

## Who it's for

**Decided 2026-12-26: dedicated moviegoers, people who are deep into movies.** The two older descriptions below are kept for history.

- **Film industry people** who currently network through fake Facebook groups and Reddit, which aren't safe or professional. Not a general movie-discovery app. [Stated]
- **Conflict to know about** [Unsure]: the product doc shared on 2026-11-16 describes a different audience, casual viewers and friend groups fighting "streaming decision fatigue". The build prompt from that day also said "social movie discovery app". This handoff follows the film-industry version from the saved notes.
- What's built leans toward rating movies with friends. No record was found of project posts or collaborator search being built. [Unsure]

## Decisions made

| Decision | Status |
|---|---|
| Stack: Next.js (App Router), Tailwind CSS, Supabase (PostgreSQL + auth), `@supabase/ssr`, TMDB API | [Stated] |
| Runs locally for now, with Vercel as the deploy target | [Stated] |
| The earlier AWS serverless design (Lambda, API Gateway, SQS/EventBridge, DynamoDB, ElastiCache) is only a "how I'd scale it" talking point, not the implementation | [Stated] |
| Match Score is the same both ways: score(A, B) = score(B, A) | [Stated] in notes |
| Match Score returns null when two users share no rated movies | [Stated] in notes |
| Design the Match Score before coding it | [Suggested] |
| Do the spoiler blur first, then the Match Score | [Suggested] |
| Keep existing column names; don't refactor to match the spec | [Suggested] |
| Light and dark modes, posters prominent, feels like a social app | [Stated] 2026-12-26 |
| Name | [Unsure] Renamed to "Takes" on 2026-10-25, but called ReelMates in everything since November. Using ReelMates. |

## Features done (as of 2026-11-16)

All [Stated], from a build comparison Adonte pasted. Not tested for this handoff.

- Auth: signup, login, profiles, protected routes
- Movie search and movie detail pages
- Reviews: rating, text, spoiler flag
- Social feed: follows, newest first
- Groups and outings

### Schema details known

- Ratings are 1 to 5 stars. Review text has no length limit.
- Columns: `spoiler`, `author_id`, `content`, `tmdb_id` (integer)
- Full table list, row-level security policies, and migrations: [Unsure], not recorded. Check the repo and Supabase.

## What's left

1. **Spoiler blur**, built 2026-12-26 for review text and chat messages. Posters are not blurred. The original plan was:
   - Blur the review text and poster on spoiler posts, with a "Spoiler, tap to reveal" overlay.
   - A tap reveals that post only, and it resets after navigating away.
   - Feed UI change only, no database change.
2. **ReelMate Match Score**, not built. Factors, weights, minimum shared movies, and where it appears are all undecided. The product doc suggests shared ratings and genre preferences.
3. **Deploy to Vercel** [Unsure]. No record of it being done.
4. **Moderation queue**, not built. It was in the spec, but no decision was found on whether the demo needs it.
5. **Later ideas from the product doc:** shared watchlist, trending within your circle.
6. **Redesign** (decided 2026-12-26), built: Poster Wall look, light and dark modes, theater and rating lists, For You page, Back in theaters, Movie night, viewing formats, credits and four favorites.
7. **Groups** (decided 2026-12-26), built: open or private, join requests, group chat, sending movies, outings for one group, and report, block and remove. Live updates between two people still need a check on the real database.

Adonte said on 2026-12-04 that ReelMates was the biggest thing still untouched, and no later work was found in the chats read.

## Known bugs

**None were recorded, which does not mean there are none.** The spoiler label and missing review length limit are gaps against the spec, not confirmed bugs.

## Where the code lives

- **Not recorded.** [Unsure] It was hosted locally on 2026-11-16, and the machine used for setup in October runs Windows.
- `C:\Projects\takes` was suggested as the project folder in October for an earlier Python/AWS version. No confirmation it was created, and the Next.js app may be elsewhere.
- GitHub repo: [Unsure], none found in the notes. If there isn't one, create a private repo and push before making changes, so the code isn't on only one machine.

To find it, run this in PowerShell and look for a project that lists `@supabase/ssr`:

```powershell
Get-ChildItem $HOME, C:\Projects -Recurse -Filter package.json -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -notmatch 'node_modules' } |
  Select-String '@supabase/ssr' | Select-Object Path
```

## Environment variables

Names only, from the build prompt. The repo may use different ones. [Unsure]

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `TMDB_API_KEY` (keep server-side, with no `NEXT_PUBLIC_` prefix)

An AWS access key was also created in October for the old design. The current stack doesn't list AWS, so if nothing else uses that key, deactivate it.

## Open questions for Adonte

1. ~~Is the first demo for film industry people, or for friends rating movies?~~ Answered 2026-12-26: dedicated moviegoers.
2. Is the name ReelMates or Takes?
3. What should count in the Match Score, and how much?
4. Does the demo need moderation?
