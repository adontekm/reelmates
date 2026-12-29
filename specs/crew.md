# Crew, first version

Status: **plan written, waiting for Adonte's approval.** Nothing built.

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

- No slur filter. Reviews and notes have a browser-only gibberish, link and spam check (`lib/realText.js`).
- Report: chat messages and friend notes only. Block: from chat messages only, one way.
- Unblock is only in a group's info window.
- Reports page: take down or keep notes and messages. No way to suspend a person.

## Build order

1. **Report and block.** Report on reviews (with memes), profiles and project posts, all on the Reports page. Block from profiles, reviews and notes, hiding both people from each other. Blocked list with Unblock in Settings.
2. **Slur filter**, enforced by the database: names, usernames, bios, cities, reviews, notes, chats, group names, project posts. Match whole words, catch swapped numbers and spacing, allow full movie titles. Message: "That has a slur in it. Change it and try again."
3. **Crew**, as above. Past dates drop off. The poster can cancel; editing later.
4. **Catchphrase** on sign-up and a new About page.

Open: should the Reports page be able to suspend an account? Recommended: yes.
