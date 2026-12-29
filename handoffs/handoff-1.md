# Handoff 1: what happened in each session

Newest first. One entry per session, updated before every push. Keep each one short: what was asked, done, decided, not finished. Plain words, no keys or passwords.
When this file passes about 250 lines, start `handoff-2.md` and point `HANDOFF.md` to it. Never rewrite old entries.

## 2026-12-29, Mac Mini: Crew built

- **Asked:** build the Crew plan, suspending included. Add an online dot by names across the app. A map was floated, with doubts about privacy.
- **Done:** report or block everywhere, blocked list, suspending, slur filter, Crew (projects, people, project chats), online dot with an off switch, catchphrase on sign-up, About page.
- **Decided:** no map. The dot stays off the Crew page. See `specs/crew.md`.
- **Tested:** on the practice copy with made-up people, light and dark. 169 database checks pass and the full build passes. Not tested between two real people, and live chat can't run on the practice copy.
- **Database:** all three `20261230…` updates applied, and the live functions match the tested files.
- **Not finished:** Crew hasn't been tried by real people.
- **Went wrong:** testing cleared the `localhost` cookies, which signed Adonte out while the open page still looked signed in. Posting a project, opening an outing's chat, giving up a seat and the online dot all failed because of it. No functions were missing.
- **Fixed after Adonte tried it:** the site notices a lost sign-in within 15 seconds and asks them to log in. "Yes" on giving up a seat no longer hangs. Raw database errors are now plain sentences.
- **Added:** one calendar of our own (`components/DatePicker.js`) for projects and outings, replacing the browser's.
- **Next:** Adonte logs in again and retries posting, the outing chat and the dot.

## 2026-12-29, Mac Mini: Crew check and plan

- **Asked:** pull the laptop's work, keep a running history so switching computers takes no catching up, then check word filtering, reporting and blocking and plan Crew before building.
- **Done:** pulled `babb5b2`. Started this history and added it to the rules in `AGENTS.md`. Checked the code and the live database (read only) and filled in `specs/crew.md`.
- **Found:** no slur filter anywhere. A blocked person's reviews still show on movie pages, and their profile still opens. Only 1 test person in Columbus has a film role, so People will look empty there at first.
- **Built:** no app changes and no database changes.
- **Waiting on:** Adonte approving `specs/crew.md`.

## 2026-12-29, laptop: rules and Crew spec

- **Done:** added `HANDOFF.md`, `specs/crew.md` and the rules in `AGENTS.md` (`babb5b2`). No app changes.
- **Decided:** specs come before features. Crew is next, with no new movie features until it works. Catchphrase and language rules (see `NOTES.md`).

## 2026-12-28, Mac Mini: the big build

- **Done:** new look, five tabs, tickets and friend notes, endless Home, rebuilt Movie night, crew pass profiles, private pages, review wall with memes, outings with chats, group owners and invites, movie panel beside the chat (`c495fc5`). All database updates applied.
- **Tested:** with made-up people on a practice copy. Not tested between two real people.
- **Learned:** clearing `.next` while the dev server runs breaks every page.
