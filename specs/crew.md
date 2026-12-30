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

## Version 2: the bigger project form

Status: **approved by Adonte on 2026-12-29 with the changes below, built, and applied to the real site.** Not tried yet with a real phone video or two real people.

**Why:** Adonte tried the first form and found it too basic. Real casting and crew posts describe each role, not just name it.

**Adonte's changes:** script pages open only for people who got a yes, with a short piece of the script on each acting role instead. People send an audition video inside the app, so nobody gives out an email. Age range is for actors; anyone can choose to share their own age. No meals, travel or credit boxes, since people sort that out in the chat.

**The form, in three short steps.** Parts marked * are required.

1. **The project:** title*, what it is* (1,000 characters), type*, genre, time frame* (from and to, a rough one like "Spring 2027", or not set yet), number of shoot days, weekdays, weekends or nights, city*, can be done remotely.
2. **Who you need*:** one card per role, up to 15.
   - Every role: how many people, what you're looking for (500), experience, its own pay.
   - Acting: character name, lead, supporting or background, playing age, gender, skills, a few lines of the script (800, anyone can read them), ask for a video.
   - Crew: bring your own gear, or gear provided. No age limit, since US rules on job posts generally don't allow one.
3. **Pay and extras:** paid, unpaid or paid later*, an amount, apply by a date, up to 3 PDFs of 10 MB for the crew.

**The project page** (`/crew/[id]`) shows every detail. The card on Crew stays short and opens it.
- **I'm in:** pick a role, then a note, a link, your age and a video, all optional except the role.
- **Videos:** one per person per project, MP4, MOV or WebM, up to 50 MB (the most the free Supabase plan allows, roughly a minute from a phone). Only the sender and the poster can watch. A no, taking it back, or cancelling the project deletes it.
- The poster watches videos and answers on the page, edits the project, and marks a role filled.
- **Under 18:** a parent or guardian has to send it, and says so.

**Safety**
- PDFs and videos are private and open through a link that stops working after an hour.
- PDFs, videos and notes can be reported. The main account can open one only if it was reported, and it can't be deleted while a report is open.
- The slur filter covers every new text box. It can't read inside a PDF or a video.
- New files are refused once they add up to about 700 MB, so they can't use up the plan's 1 GB.

**Still out:** payments, ratings of people, private messages, resume uploads.

## Later

- Recording a video inside the app, which would also keep it small.
