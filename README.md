# md-pad

A Markdown pad, in the spirit of HedgeDoc, running on the Cloudflare free plan: one Worker,
its static assets, and one D1 database. Reading a note is open to anyone with its link, so
notes stay shareable with no account. Listing, searching and every change (create, edit,
delete) require a single **edit key** (the `EDIT_TOKEN` secret), so the pad is yours to write
and the world's to read.

## Features

- Note list with search (title and content)
- Markdown editor with live preview (GitHub-flavoured Markdown, sanitized with DOMPurify)
- Autosave, with a conflict prompt when someone else saved the same note meanwhile
- Raw view and `.md` download per note
- Delete from the list or from the open note

It is not real-time collaborative: the last save wins, after a prompt.

## Layout

- `src/notes.ts`: pure note logic (ids, title, input validation), tested in `test/`
- `src/index.ts`: the Worker, JSON API under `/api/notes`
- `public/`: the page (no build step; `marked` and `DOMPurify` are copied in by `bun run vendor`)
- `migrations/`: D1 schema

## Run it

```bash
bun install
bun run migrate:local
bun run dev
```

Put your local edit key in `.dev.vars` (gitignored) so the dev server lets you write:

```
EDIT_TOKEN="dev-edit-token"
```

Enter that key in the app with the 🔒 button. Without a key you get the read-only view.

## Deploy on your own account

Create the database, put its id in `wrangler.jsonc`, set the edit-key secret, then migrate
and deploy:

```bash
bunx wrangler d1 create md-pad
bunx wrangler secret put EDIT_TOKEN   # pick a long random string
bun run migrate:remote
bun run deploy
```

`EDIT_TOKEN` is a Worker secret — never commit it. Until it is set, the pad is read-only
(it fails closed: no secret means no one can list or write).

## Limits to know

- Reads are public and unauthenticated: anyone with a note's link can read it and its `.md`.
  Don't store anything you wouldn't put behind a shareable link.
- Writing, listing and search need the edit key; it is a single shared secret, not per-user
  accounts.
- No rate limiting on reads. Notes are capped at 500 KB.
