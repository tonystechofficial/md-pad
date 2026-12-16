# md-pad

A Markdown pad, in the spirit of HedgeDoc, running on the Cloudflare free plan: one Worker,
its static assets, and one D1 database. Reading a note is open to anyone with its link, so
notes stay shareable with no account. The pad is **public by default** — anyone can create,
edit and delete. Set a single **edit key** (the `EDIT_TOKEN` secret) to lock it: then listing
and every change need that key, while reading by link stays open.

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

By default the dev server is open — create and edit with no key. To try the locked mode, put
an edit key in `.dev.vars` (gitignored):

```
EDIT_TOKEN="dev-edit-token"
```

Then enter that key in the app with the 🔒 button.

## Deploy on your own account

Create the database, put its id in `wrangler.jsonc`, then migrate and deploy:

```bash
bunx wrangler d1 create md-pad
bun run migrate:remote
bun run deploy
```

The pad ships **public** — anyone can edit. To lock it to yourself, set the edit key (no
redeploy needed); to reopen it to everyone, remove the key:

```bash
bunx wrangler secret put EDIT_TOKEN      # lock: pick a long random string
bunx wrangler secret delete EDIT_TOKEN   # reopen to everyone
```

`EDIT_TOKEN` is a Worker secret — never commit it.

## Limits to know

- Reads are public and unauthenticated: anyone with a note's link can read it and its `.md`.
  Don't store anything you wouldn't put behind a shareable link.
- When the pad is open (no edit key set), anyone who can reach it can list, edit and delete
  every note — that is the default. Set `EDIT_TOKEN` to lock writing and listing to holders
  of the key.
- The edit key is a single shared secret, not per-user accounts.
- No rate limiting. Notes are capped at 500 KB.
