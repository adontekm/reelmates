# Crew, first version

Status: **built on 2026-12-29 and tested on the practice copy.** Approved by Adonte, suspending included. The three `20261230…` database updates are applied to the real site.

## Why

Without Crew, Samerow is too close to other movie sites. Catchphrase, for the sign-up and About pages: "Most apps tell you who made it. Samerow helps you find who to make it with." Never name IMDb on the site.

## What it does

- One page, two views: **Projects** and **People**. Your city first.
- One main button: **Post a project**.
- A post has a title, one or two sentences, city, date, roles needed, and paid or unpaid.
- Others tap **I'm in** and pick a role.
- The poster sees who's in, opens their crew pass, and says yes or no.
- Everyone who gets a yes is in that project's group chat (reuse the group chat).
- People is a search by film role and city that opens crew passes.
- Keep one main action per screen. A new person should get Crew in five seconds.

Not in this version: private messages, rating people, payments, resumes, file uploads, a job board.

## Language rules

- Swearing is fine.
- Slurs are blocked everywhere people type, including obvious misspellings, without blocking normal words that contain one.
- Real movie titles always show.
- Threats, harassment and hate toward a person are handled by reports.
- A block says why in one plain sentence and lets them edit.

## What the code had on 2026-12-29

- **Slurs:** no filter. Reviews and notes have a gibberish, link and spam check (`lib/realText.js`) that runs only in the browser. Names, bios, group names and chats have no text check.
- **Report:** chat messages and friend notes only. Not reviews, memes, photos, profiles or outings.
- **Block:** only from a chat message, one way. It hides their messages, notes and some reviews, and stops them following you, joining your outings and inviting you to groups. Their reviews still show on movie pages, and their profile still opens.
- **Unblock:** only inside a shared group's info window.
- **Reports page:** take down or keep notes and messages. No way to suspend a person.
- **To reuse:** 14 film roles and cities on profiles, crew passes, group chat, and the hidden-chat pattern outings use.
- 13 of the 25 accounts (24 are test bots) have a role, only 1 in Columbus.

## Build order

1. **Report and block.** One Report and one Block, the same everywhere: reviews (with memes), notes, profiles, outings, project posts and every chat. Everything goes to the Reports page with a copy of what was said. A block hides both people from each other, enforced by the database, except that shared group chats keep both members and hide only the messages. Blocked list with Unblock in Settings.
2. **Slur filter**, enforced by the database: names, usernames, bios, cities, reviews, notes, chats, group names, project posts. Match whole words, catch swapped numbers and spacing. Movie titles have their own fields and are never checked; a title typed in a review or message about that movie is allowed too. The list is stored where the browser can't read it. Message: "That has a slur in it. Change it and try again."
3. **Crew.**
   - Projects: your city first, others under "Other places". Past dates drop off.
   - Post a project: title (60 characters), what it is (240), city, date, roles from the existing list, paid or unpaid. No pay amounts.
   - "I'm in" asks for one of the roles needed. You can take it back.
   - The poster sees who's in on the project itself, opens their pass, and says yes or no. A no is shown quietly as "Not this time".
   - The chat is a `groups` row with `for_project` set, made on the first yes. Leave it out anywhere `for_outing` is left out. It opens from the project.
   - The poster can cancel, which posts in the chat. Editing comes later.
   - People: pick a role and a city, get crew passes. Only people who added a role show up.
4. **Catchphrase** on sign-up (replacing "Rate films, plan nights out and find your movie people.") and a new About page.

## Decided while building

- The Reports page can suspend an account. A suspended person can sign in and read, but not post, message or join.
- No map of people or projects. It would show roughly where people are, and look empty with few of them. Cities do the job.
- Online dot beside names across the site: neon green when on, dull when not. Left off the Crew page. Private pages only show it to followers, it can be turned off in Settings, and nobody sees when someone was last on.
- Whoever runs a group still sees a blocked person in that group, so nobody can block the owner and post unseen. Everyone else stops seeing them.
- At most five open projects per person. A no is final for that project.

## Later

- Editing a project after it's posted.
