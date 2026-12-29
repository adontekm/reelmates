<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Working on this project

These rules are for any coding assistant (Claude Code, Codex or another). Adonte switches between computers, so everything needed to carry on must be in this repo, never only in a chat.

## When you start

1. Check for uncommitted work and unpushed commits, and tell Adonte what you find. Don't overwrite any.
2. `git fetch`, then pull the latest of the branch named in `HANDOFF.md`.
3. Read `HANDOFF.md`, the top entry of the history file it names, then `NOTES.md` (decision log) and the specs it points to.
4. Tell Adonte in a few lines where things stand and what's next. Adonte shouldn't have to explain anything twice.

## Spec first

Before building a feature, write or update `specs/<feature>.md`: why, what it does, what's left out, build order, and status. Get Adonte's approval, then build what it says. If the plan changes, change the spec in the same commit.

## Every push

Commit and push only when Adonte asks. Each time:

1. Update `HANDOFF.md` so it is true now, and write this session's synopsis at the top of the current file in `handoffs/` (asked, done, decided, not finished). When that file passes about 250 lines, start the next number.
2. Add big decisions to the `NOTES.md` log with the date.
3. Update the status in any spec you worked on.
4. Write a commit message with a one-line title and these sections, skipping empty ones: **Added**, **Changed**, **Decided**, **Database** (migrations and whether they were applied), **Not tested**, **Next**. Use the same text if there is a pull request.

## Always

- Never commit `.env*` files or print their values.
- Ask before deleting or wiping data, spending money, or touching another Supabase project.
- Database changes go in `supabase/migrations/`.
- Use plain language and click-by-click steps.
- `movieapp/` is the repo root.
