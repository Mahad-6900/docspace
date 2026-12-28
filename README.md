# DocSpace

DocSpace is a lightweight collaborative document workspace for small professional teams. It is a
complete, working application: create, edit, organize, import and share rich-text documents with
real authentication, server-enforced permissions and PostgreSQL persistence.

Built for the Ajaia Full Stack Product Engineer technical assessment.

![DocSpace dashboard](shots/02-dashboard.png)

## Features

- **Rich-text editor (Tiptap)** — bold, italic, underline, H1/H2/H3, paragraph, bullet and numbered
  lists, text alignment, undo/redo and clear formatting. Content is stored as Tiptap (ProseMirror) JSON.
- **Reliable autosave** — 800 ms debounce, one request in flight at a time, queued edits are sent in
  order, failures are kept in the queue for retry. The header shows `Unsaved changes`, `Saving…`,
  `Saved · 3:41 PM` or `Failed to save` with a Retry button. Word and character counts update live.
- **Document management** — create, open, rename (dashboard and editor), edit, delete with
  confirmation, search by title, sorted by most recently modified.
- **File import** — `.txt` and `.md` files up to 1 MB, validated on client and server (extension,
  MIME type, size, UTF-8, empty files). Markdown headings, lists, bold, italic, inline code, links,
  blockquotes, code blocks and horizontal rules become editable formatting.
- **Authentication** — email + password with bcrypt hashes, database-backed sessions with opaque
  httpOnly cookies (only a SHA-256 hash of the token is stored). Three seeded demo users and
  one-click demo sign-in.
- **Sharing** — owner, editor and viewer roles. Owners invite registered users by email, change
  permissions and remove access from a share dialog. Every read and write is authorised on the
  server; viewers get read-only UI **and** 403 responses from the API; strangers see an access-denied page.
- **Dashboard** — sidebar navigation (My Documents, Shared with me, Recent), debounced search,
  document cards with owner, last-modified time, collaborator count and permission badges, empty
  states, skeleton loading states, toasts and responsive mobile drawer.
- **Polish** — accessible controls (labels, `aria-pressed`, `aria-live` save status, keyboard
  shortcuts, focus rings), confirmation dialogs, meaningful error messages, friendly error page.

## Technology stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router), React 19, TypeScript (strict) |
| Styling | Tailwind CSS 3.4, shadcn-style components on Radix UI primitives, lucide-react icons, sonner toasts |
| Editor | Tiptap 2 (StarterKit, Underline, TextAlign, Link, Placeholder) |
| Database | PostgreSQL + Prisma ORM 6 |
| Auth | Email/password (bcryptjs), DB-backed sessions, httpOnly cookie |
| Validation | Zod |
| Tests | Vitest (integration tests against a real PostgreSQL database) + optional Playwright browser check |
| Local database | `embedded-postgres` (a real PostgreSQL 18 server, no system install needed) |

## Project structure

```
prisma/
  schema.prisma            User, Document, DocumentShare, Session
  migrations/              SQL migration history
  seed.ts                  demo users, documents and shares
scripts/
  db.mjs                   start/stop local embedded PostgreSQL
  e2e-check.cjs            optional browser end-to-end check (Playwright)
src/
  app/
    login/                 sign-in page (demo accounts + email/password)
    (app)/dashboard/       My Documents, Shared with me, Recent (authenticated layout)
    documents/[id]/        document editor page
    api/documents/[id]/    PATCH autosave, DELETE (REST, session-authenticated)
    actions/               server actions: auth, documents, sharing
  components/              UI primitives, app shell, dashboard list, share dialog, editor, toolbar
  lib/
    services/              document and sharing business logic with access control
    import/                file validation + Markdown/text → Tiptap conversion
    auth.ts / auth-core.ts session handling
    validation.ts          Zod schemas
tests/                     Vitest integration tests
docs/ARCHITECTURE.md       architecture, schema, security, decisions, tradeoffs
```

## Prerequisites

- Node.js 20 or newer (developed on Node 24) and npm
- No local PostgreSQL install is required for development: the repo ships an embedded PostgreSQL
  server for local use. Any PostgreSQL 14+ works through `DATABASE_URL` (for example Supabase or Neon).

## Environment variables

Copy `.env.example` to `.env`:

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string. Local default: `postgresql://postgres:postgres@localhost:5433/docspace?schema=public` |
| `TEST_DATABASE_URL` | no | Overrides the database used by `npm test` (default: embedded PostgreSQL on port 5434) |
| `BASE_URL` | no | Target URL for the optional browser check (default `http://127.0.0.1:3004`) |

No other secrets are needed. Session tokens are random and stored hashed in the database. `.env` is
git-ignored; never commit real credentials.

## Database setup (local)

Two options:

**A. Embedded PostgreSQL (recommended for this repo, no install)**

```bash
npm install
cp .env.example .env
npm run db:start        # starts PostgreSQL 18 on port 5433, keeps running in this terminal
# in a second terminal:
npm run db:deploy       # applies migrations from prisma/migrations
npm run db:seed         # creates demo users, documents and shares
npm run dev             # http://localhost:3000
```

`db:start` stores data in `.pgdata/` (git-ignored). Press `Ctrl+C` to stop it, or run `npm run db:stop`.

**B. Your own PostgreSQL (local or hosted)**

Set `DATABASE_URL` in `.env`, then:

```bash
npx prisma migrate deploy   # or: npm run db:deploy
npm run db:seed
npm run dev
```

### Migration and seed commands

| Command | Purpose |
| --- | --- |
| `npm run db:deploy` | Apply committed migrations (`prisma migrate deploy`) — use in production |
| `npm run db:migrate` | Create/apply a migration in development (`prisma migrate dev`) |
| `npm run db:seed` | Seed demo data (idempotent: fixed IDs, upserts) |
| `npm run db:reset` | Drop, re-migrate and re-seed the local database |

## Demo user credentials

All demo accounts use the password **`docspace123`**. On the sign-in page, each account also has a
one-click button that calls the same server-side authentication and creates a real session.

| Name | Email | Seeded access |
| --- | --- | --- |
| Alex Morgan | `alex@docspace.demo` | Owns *Welcome to DocSpace*, *Product roadmap — Q1*, *Team handbook*; Editor on Sara's *Launch brief — Aurora* |
| Sara Chen | `sara@docspace.demo` | Owns *Launch brief — Aurora*, *Weekly meeting notes*; Viewer on *Team handbook* |
| Jordan Lee | `jordan@docspace.demo` | Owns nothing; Viewer on *Product roadmap — Q1* |

To try sharing: sign in as Alex, open *Welcome to DocSpace*, click **Share**, invite
`sara@docspace.demo` as **Viewer** (or Editor), then sign in as Sara and open **Shared with me**.

## Local development

```bash
npm run dev        # http://localhost:3000 (Next.js dev server; honours PORT env var)
npm run typecheck  # tsc --noEmit (strict)
```

## Production build

```bash
npm run build      # prisma generate && next build
npm run start      # next start (set PORT to change the port; default 3000)
```

## Tests

```bash
npm test           # Vitest: 25 integration tests, 4 files
```

`npm test` starts a throw-away PostgreSQL server (`embedded-postgres`, port 5434), applies the real
Prisma migrations and runs the tests against it. Test files include:

- `tests/documents.test.ts` — creation, defaults, validation, update + persistence, search/ordering,
  ownership checks, delete cascade, forbidden access.
- `tests/sharing.test.ts` — share by email, duplicate/self/unknown user handling, non-owner cannot
  share, viewer cannot edit/delete/re-share on the server, permission change, access removal,
  collaborator list.
- `tests/auth.test.ts` — bcrypt hashing, authentication, opaque session tokens stored hashed,
  expiry, revocation.
- `tests/import.test.ts` — Markdown and plain text conversion, unsafe link protocols dropped,
  extension/MIME/size/encoding validation, imported documents are persisted and editable.

### Optional browser end-to-end check

`scripts/e2e-check.cjs` drives a real Chromium browser through the complete product flow (login,
search, create, format, autosave, refresh persistence, `.md`/`.txt`/invalid import, sharing, viewer
read-only, editor rights, stranger access denied, API 401/403, rename, delete, mobile layout,
console errors).

```bash
npx playwright install chromium          # one-time browser download
npx next dev -H 0.0.0.0 -p 3004         # or: PORT=3004 npm run start (after npm run build)
BASE_URL=http://127.0.0.1:3004 npm run test:e2e
```

Run it on a freshly seeded database (`npm run db:seed`); it adds documents and shares. Screenshots
are written to `shots/`.

## Supported import formats

| Format | Extensions | Accepted MIME types | Limit |
| --- | --- | --- | --- |
| Plain text | `.txt` | `text/plain`, empty, `application/octet-stream` | 1 MB |
| Markdown | `.md` | `text/markdown`, `text/x-markdown`, `text/plain`, empty, `application/octet-stream` | 1 MB |

Files must be UTF-8 and non-empty. `.docx` is not supported (see `docs/ARCHITECTURE.md` for the
reason). The UI states the formats and the 1 MB limit next to the Import file button and below the list.

## Deployment (Vercel + hosted PostgreSQL)

The project is Vercel-ready but **was not deployed** during this work because no Vercel or database
credentials were available in the environment. Steps to deploy:

1. Create a PostgreSQL database (for example Supabase → Project Settings → Database → connection
   string, or Neon). Use the pooled connection string with `?sslmode=require`.
2. In Vercel → Project → Settings → Environment Variables, add `DATABASE_URL` for Production and
   Preview. Do not commit it.
3. Set the Build Command to `prisma migrate deploy && prisma generate && next build` (or run
   `npx prisma migrate deploy` once from a machine with `DATABASE_URL` set, then use the default
   `npm run build`).
4. Deploy the repository (`vercel --prod` or connect the Git repository).
5. Optional: seed the demo accounts against the hosted database with
   `DATABASE_URL="..." npm run db:seed`.
6. Open the deployment URL, sign in with a demo account and repeat the sharing flow.

Notes:

- `embedded-postgres` and `npm run db:start` are for local development only; production uses
  `DATABASE_URL`.
- `prisma generate` runs in `postinstall` and in `build`, which Vercel needs for the Prisma client.
- No `localhost`-only values are hard-coded; the share dialog builds the link from
  `window.location.origin`.
- Any unexpected server error is logged server-side and returns a generic message to the client.

## Known limitations

- Real-time multi-user co-editing is not implemented. Saves are serialised per tab; a second tab
  saving later wins (last write from a complete, serialised request).
- Search looks at document titles only.
- `.docx` import, version history and Markdown export are not implemented.
- Demo accounts are seeded; there is no public sign-up page.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for design details and
[SUBMISSION.md](SUBMISSION.md) for the assessment summary.
