# ReelMates notes

Update this file whenever a big decision is made (product, stack, schema, scope, name, deploy). Add it to the decision log with the date, and correct any section it changes.

## Decision log

- 2026-12-23: Keep project notes in this file.
- 2026-12-23: Keep the code in a private GitHub repo, with `movieapp/` as its root. The repo is `adontekm/reelmates`.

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
| Dark-mode first, posters prominent, feels like a social app | [Suggested] |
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

1. **Spoiler blur** [Unsure if done]. On 2026-11-16 the feed showed only a warning label. Planned behavior:
   - Blur the review text and poster on spoiler posts, with a "Spoiler, tap to reveal" overlay.
   - A tap reveals that post only, and it resets after navigating away.
   - Feed UI change only, no database change.
2. **ReelMate Match Score**, not built. Factors, weights, minimum shared movies, and where it appears are all undecided. The product doc suggests shared ratings and genre preferences.
3. **Deploy to Vercel** [Unsure]. No record of it being done.
4. **Moderation queue**, not built. It was in the spec, but no decision was found on whether the demo needs it.
5. **Later ideas from the product doc:** shared watchlist, trending within your circle.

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

1. Is the first demo for film industry people, or for friends rating movies?
2. Is the name ReelMates or Takes?
3. What should count in the Match Score, and how much?
4. Does the demo need moderation?
