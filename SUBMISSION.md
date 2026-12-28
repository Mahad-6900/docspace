# Submission — DocSpace

## Project name

**DocSpace** — a lightweight collaborative document workspace.

## Project overview

DocSpace lets a small team create, edit, organize, import and share rich-text documents. It is a
complete Next.js application: real authentication with database-backed sessions, Tiptap editing with
persistent JSON documents and reliable autosave, `.txt`/`.md` file import that keeps Markdown
formatting, and document sharing with owner, editor and viewer permissions enforced on the server.
The dashboard provides My Documents, Shared with me, Recent, debounced search, skeleton loading,
empty states and a responsive sidebar. The interface uses a warm neutral palette, white document
surfaces, charcoal text and a single clay accent.

## Technology stack

- Next.js 15 (App Router), React 19, TypeScript (strict)
- Tailwind CSS 3.4, shadcn-style Radix UI components, lucide-react, sonner
- Tiptap 2 rich-text editor (ProseMirror JSON storage)
- PostgreSQL, Prisma ORM 6 (schema, migration, seed)
- Zod validation, bcryptjs password hashing, httpOnly cookie sessions (hashed tokens in the database)
- Vitest integration tests; optional Playwright browser check

## Implemented features

- **Authentication** — email + password (bcrypt), three seeded demo users, one-click demo sign-in,
  secure httpOnly session cookie, session revocation, protected pages and API routes.
- **Dashboard** — sidebar (My Documents, Shared with me, Recent), search, document cards with owner,
  last modified and permission badges, create/import/rename/delete (with confirmation), empty
  states, skeleton loading, toasts, account menu with sign out, mobile drawer.
- **Editor** — editable title, Tiptap rich-text body, toolbar (bold, italic, underline, H1–H3,
  paragraph, bullet list, numbered list, align left/center/right, undo, redo, clear formatting),
  word and character count, autosave with `Unsaved changes` / `Saving…` / `Saved · time` /
  `Failed to save` + Retry, last-saved indicator, Back to dashboard.
- **Autosave reliability** — 800 ms debounce, one request in flight, queued newer edits sent next,
  failed patch kept for retry without overwriting newer edits, unload warning, save when tab hidden.
- **Import** — `.txt` and `.md` up to 1 MB, client + server validation (extension, MIME type, size,
  empty, UTF-8), Markdown headings/lists/emphasis/code/links/blockquotes/horizontal rules kept as
  editable formatting, success and error toasts, imported document opens in the editor.
- **Sharing** — share dialog with copy link, invite by email as Editor or Viewer, current
  collaborators with permission indicators, change permission, remove access; "Shared with me" list;
  viewer gets a read-only editor and read-only share dialog; strangers get an access-denied page;
  all rules enforced on the server (403/401 responses).
- **Polish** — accessible labels and states, keyboard shortcuts, confirmation dialogs, helpful error
  messages, friendly error and not-found pages.

## Partial or incomplete features

- Real-time multi-user co-editing / presence — not implemented (saves are serialised per tab).
- `.docx` import — not implemented (optional in the brief).
- Document version history and export to Markdown — not implemented (optional enhancements).
- Search covers document titles only.
- Public sign-up and password reset — not implemented; demo accounts are seeded.

None of the required features is partial.

## Test results

| Check | Command | Result |
| --- | --- | --- |
| TypeScript (strict) | `npx tsc --noEmit` | passed |
| Integration tests (Vitest + real PostgreSQL) | `npm test` | 25 / 25 passed (4 files) |
| Production build | `npm run build` | passed |
| Database migration | `prisma/migrations/20261228145558_init` applied to local PostgreSQL 18 | applied |
| Seed | `npm run db:seed` | 3 users, 5 documents, 3 shares |
| Browser end-to-end check (Chromium, production build) | `npm run test:e2e` | 38 / 38 checks passed, no unexpected console errors |

The test files are `tests/documents.test.ts`, `tests/sharing.test.ts`, `tests/auth.test.ts` and
`tests/import.test.ts`. The browser check is `scripts/e2e-check.cjs`; its screenshots are in `shots/`.

## Demo credentials

All accounts use the password **`docspace123`**.

| Name | Email | Seeded access |
| --- | --- | --- |
| Alex Morgan | `alex@docspace.demo` | Owns three documents; Editor on Sara's *Launch brief — Aurora* |
| Sara Chen | `sara@docspace.demo` | Owns two documents; Viewer on Alex's *Team handbook* |
| Jordan Lee | `jordan@docspace.demo` | Viewer on Alex's *Product roadmap — Q1* |

## Local setup instructions

```bash
npm install
cp .env.example .env
npm run db:start          # terminal 1: embedded PostgreSQL 18 on port 5433
npm run db:deploy         # terminal 2: apply migrations
npm run db:seed           # demo users, documents, shares
npm run dev               # http://localhost:3000
```

With your own PostgreSQL, set `DATABASE_URL` in `.env` and skip `db:start`. See `README.md` for all
commands (tests, production build, optional browser check, deployment).

## Live deployment URL

**Not deployed.** No Vercel account or hosted PostgreSQL credentials were available in this
environment, so deployment was not attempted. Remaining steps are in `README.md` → "Deployment".

Placeholder: `https://<your-docspace>.vercel.app` (replace after you deploy and verify).

## Repository URL

Placeholder: `https://github.com/<your-account>/docspace` (replace after you push).

## Walkthrough video URL

Placeholder: `https://<video-link>` — record a 3–5 minute walkthrough (script outline in
`WALKTHROUGH.txt`) and replace this line.
