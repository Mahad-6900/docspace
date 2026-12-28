# DocSpace Architecture

## 1. Overview

DocSpace is a single Next.js 15 application (App Router) with three layers:

1. **UI (React client components)** — dashboard, share dialog and the Tiptap editor. They never
   decide access; they only reflect what the server returns.
2. **Server boundary** — React Server Components for page data, server actions for mutations
   (create, rename, delete, import, share, auth) and one REST route handler for the autosave
   endpoint (`PATCH /api/documents/[id]`, `DELETE`).
3. **Domain services (`src/lib/services`)** — plain async functions that take the authenticated
   `userId` as their first argument, validate input with Zod, enforce access rules and call Prisma.
   Server actions, route handlers and tests all call the same functions, so authorisation is tested
   exactly where it is enforced.

```
Browser ──► Next.js server ──► server action / route handler ──► requireUser() / getCurrentUser()
                                                                    │ (session cookie → Session → User)
                                                                    ▼
                                                     services/*.ts (Zod + access checks)
                                                                    ▼
                                                              Prisma ──► PostgreSQL
```

## 2. Frontend structure

| Route | File | Notes |
| --- | --- | --- |
| `/` | `src/app/page.tsx` | redirects to `/dashboard` or `/login` |
| `/login` | `src/app/login/page.tsx` | server component shell + `LoginForm` client form |
| `/dashboard` | `src/app/(app)/dashboard/page.tsx` | My Documents (owned) |
| `/dashboard/shared` | `src/app/(app)/dashboard/shared/page.tsx` | Shared with me |
| `/dashboard/recent` | `src/app/(app)/dashboard/recent/page.tsx` | owned + shared, newest first |
| `/documents/[id]` | `src/app/documents/[id]/page.tsx` | editor page, access checked on the server |

- `(app)/layout.tsx` resolves the user from the cookie and redirects signed-out visitors to `/login`;
  it renders `AppShell` (sidebar, search, account menu, mobile drawer).
- Dashboard pages read `?q=` from `searchParams` and query the database on the server. The search
  box in the top bar debounces (250 ms) and updates the URL, which re-runs the server query.
  `loading.tsx` files render a skeleton while the server query runs.
- The editor page is intentionally outside `(app)` so it gets a dedicated, distraction-free layout.
- UI primitives in `src/components/ui` follow shadcn/ui conventions (Radix Dialog, DropdownMenu,
  cva Button, Tailwind tokens in `globals.css`).

### Visual design

Warm neutral paper background (`hsl(40 24% 96%)`), white document surfaces, charcoal ink, a single
clay accent (`hsl(18 62% 42%)`), 1px warm borders, two restrained shadows, Inter for UI and Source
Serif 4 for document body text (loaded with `next/font`, self-hosted at build). No gradients, no
decorative animation beyond 120–160 ms fades on dialogs and toasts.

## 3. Database schema

PostgreSQL, defined in `prisma/schema.prisma`, migration `prisma/migrations/20261228145558_init`.

| Model | Columns | Constraints / indexes |
| --- | --- | --- |
| `User` | `id` (cuid), `name`, `email` (unique), `passwordHash`, `createdAt` | |
| `Document` | `id` (cuid), `title`, `content` (`jsonb`), `ownerId`, `createdAt`, `updatedAt` | FK `ownerId → User.id` `ON DELETE CASCADE`; index `(ownerId, updatedAt)`, `(updatedAt)` |
| `DocumentShare` | `id`, `documentId`, `userId`, `permission` (`EDITOR` \| `VIEWER`), `createdAt` | FKs to `Document` and `User`, both `ON DELETE CASCADE`; `UNIQUE (documentId, userId)`; index `(userId)` |
| `Session` | `id`, `tokenHash` (unique), `userId`, `expiresAt`, `createdAt` | FK `userId → User.id` `ON DELETE CASCADE`; indexes `(userId)`, `(expiresAt)` |

Design notes:

- **Owner is implicit** (`Document.ownerId`), not a row in `DocumentShare`. The share table only
  lists collaborators, which makes the unique constraint simple and prevents an owner from being
  demoted or removed.
- `content` is Tiptap ProseMirror JSON (`{ "type": "doc", "content": [...] }`). JSONB keeps the
  document structure lossless and avoids HTML sanitising.
- Deleting a document cascades to its shares; deleting a user cascades to documents, shares and sessions.
- No raw SQL is used; all queries go through Prisma's parameterised client.

## 4. Authentication and sessions

- Passwords are hashed with bcrypt (cost 10, `bcryptjs`). Login compares with bcrypt even when the
  email does not exist, so response time does not reveal registered accounts.
- On successful login, `createSession(userId)` generates 32 random bytes (base64url) as the session
  token, stores **only its SHA-256 hash** with a 30-day expiry, and sets it as the `docspace_session`
  cookie (`httpOnly`, `sameSite=lax`, `secure` in production, `path=/`).
- `getCurrentUser()` (memoised per request) reads the cookie, looks up the hashed token and returns
  `{ id, name, email }` or `null`. Expired sessions are deleted on use. `requireUser()` throws a 401
  domain error.
- The client never sends a user ID. Every service call uses the ID resolved from the session.
- Signing out revokes the session row and deletes the cookie.
- Demo one-click sign-in (`demoLoginAction`) accepts only the three seeded demo emails and runs the
  same authenticate + session path.
- Page protection: the `(app)` layout redirects unauthenticated users; the editor page redirects to
  `/login?next=…`; API routes return `401`. The `next` parameter is restricted to internal paths.
- `demoLoginAction` / `loginAction` return a typed result object instead of throwing, so the client
  shows clean error messages.

## 5. Document persistence and autosave

The editor (`src/components/editor/document-editor.tsx`) keeps local state for the title and the
Tiptap instance. Every change calls `scheduleSave(patch)`:

1. `pendingRef` accumulates the changed fields (`title`, `content`).
2. Status becomes `Unsaved changes` and an 800 ms timer starts (reset on each new change).
3. When the timer fires, or on Retry / Back / tab hidden, `drain()` runs:
   - Requests are **strictly serialised** through `drainingRef`; only one `fetch` is in flight.
   - It takes the whole pending patch, clears it and sends `PATCH /api/documents/[id]`.
   - Edits that arrive while the request is in flight collect in `pendingRef` and are sent in the
     next loop iteration after the first request completes. A slow request can therefore never
     overwrite newer content.
   - On success the response `updatedAt` updates `lastSavedAt`; status becomes `Saved` only when
     nothing is pending.
   - On failure (network error, timeout after 20 s, non-2xx) the failed patch is merged **under**
     any newer pending edits (`{ ...patch, ...pendingRef.current }`), status becomes
     `Failed to save`, and Retry or the next edit flushes everything again.
4. Navigation guard: `beforeunload` warns while work is unsaved; `visibilitychange` flushes when the
   tab is hidden; the Back button awaits `drain()` (with one retry) before leaving; unmounting the
   editor triggers a final `drain()`.

Server side, `PATCH /api/documents/[id]` checks the session, rejects bodies over 2 MB, validates
the body with Zod (`title` 1–120 chars, `content` must be a Tiptap `doc`), checks edit access
(owner or editor) and updates the row. The response is `{ ok: true, data: { id, title, updatedAt } }`
or `{ ok: false, error: { code, message, fieldErrors? } }`.

## 6. Sharing and permission model

Roles: `OWNER` (from `Document.ownerId`), `EDITOR` and `VIEWER` (from `DocumentShare.permission`).

| Action | Owner | Editor | Viewer | Stranger | Signed out |
| --- | --- | --- | --- | --- | --- |
| View document + collaborator list | yes | yes | yes | 403 | redirect / 401 |
| Edit title / content (UI + API) | yes | yes | 403 | 403 | 401 |
| Delete document | yes | 403 | 403 | 403 | 401 |
| Invite, change permission, remove access | yes | 403 | 403 | 403 | 401 |
| See under "Shared with me" | n/a | yes | yes | no | n/a |

- `getDocumentAccess(userId, documentId)` is the single gate: missing document → `NOT_FOUND`;
  owner → `OWNER`; share row → its permission; otherwise `FORBIDDEN` with a generic message that
  does not leak the document title.
- `requireEditAccess` rejects viewers with "You have view-only access to this document.";
  `requireOwnerAccess` rejects everyone except the owner.
- Duplicate shares are prevented by the unique constraint; a `P2002` error is mapped to a clean
  `CONFLICT` message ("That person already has access to this document."). Sharing with yourself or
  an unregistered email returns a clear `BAD_REQUEST` / `NOT_FOUND`.
- The UI reflects the role (no toolbar, `contenteditable=false`, read-only title and read-only
  share dialog for viewers) but the server enforces everything independently — verified by tests and
  by browser checks that call the API as a viewer, a stranger and a signed-out user.
- "Copy link" copies `/documents/<id>`. The link is not a bearer token: opening it still requires a
  signed-in session and a share row, otherwise the access-denied page shows.

## 7. File import

`src/lib/import/index.ts` (`parseImportFile`) validates: extension (`.txt`, `.md`), MIME type
compatible with the extension, non-empty, ≤ 1 MB, valid UTF-8, non-blank text. It returns a title
from the file name and a Tiptap document.

`src/lib/import/markdown.ts` converts:
- **Markdown** → `marked.lexer` tokens → Tiptap nodes: headings (levels 1–3), paragraphs, bullet
  and ordered lists (nested lists supported), blockquotes, code blocks, horizontal rules, bold,
  italic, strikethrough, inline code, links (only `http`, `https`, `mailto`; other protocols are
  dropped), line breaks. GFM tables are flattened to text paragraphs; raw HTML is stripped to text.
- **Plain text** → blank lines split paragraphs; single newlines become `<br>` (`hardBreak`).

The same validator runs on the server inside the `importDocumentAction` server action, so the quick
client-side check is only for fast feedback. Rejected files create nothing.

## 8. Error handling

`AppError(code, message, status, fieldErrors)` is the only error type services throw. Server actions
convert it to `{ ok: false, error: { code, message, fieldErrors } }`; the route handler maps it to the
matching HTTP status. Anything else is logged with `console.error` on the server and returned as a
generic 500/`INTERNAL` message. Zod failures are converted by `parseInput` into `VALIDATION` errors
with per-field messages. `app/error.tsx` and `app/not-found.tsx` provide friendly recovery pages.

## 9. Important engineering decisions

- **Services shared by actions, routes and tests.** Authorisation is written once and tested against
  a real database, not mocked.
- **Server actions for normal mutations, REST for autosave.** Actions keep forms simple and
  revalidate dashboard paths; the PATCH route gives the editor a small, explicit JSON contract.
- **Opaque DB-backed sessions instead of JWTs** — signing out and expiry are revocable immediately,
  and a database leak exposes only hashes.
- **`marked` lexer → own Tiptap JSON mapping** instead of `@tiptap/html` + a DOM shim on the server:
  no DOM dependency, deterministic output, directly unit-testable. Tiptap itself then edits the
  imported JSON normally.
- **Embedded PostgreSQL for local dev and tests.** The build environment had no PostgreSQL and no
  root access, so `scripts/db.mjs` runs a real PostgreSQL 18 binary via `embedded-postgres` on port
  5433; Vitest global setup starts its own throw-away instance on 5434 and applies real migrations.
  Production uses any hosted PostgreSQL through `DATABASE_URL`.
- **`@tiptap/extension-link` has `openOnClick: false`** so clicks place the caret while editing.
- **Share dialog resets only when it opens** — a late `router.refresh()` must not clear an error
  message or an email the user is typing (this was a real bug found by the browser check).
- **No `server-only` import in `auth.ts`** so the file can also be imported in tests; it is only
  imported by server components and actions.

## 10. Scope and tradeoffs

Included: full CRUD, rich-text editing with persistent JSON, autosave with visible states, `.txt`
and `.md` import, server-enforced sharing with owner/editor/viewer, dashboard with search and
filters, responsive layout, Vitest integration tests, browser end-to-end check, documentation.

Deliberately left out (to protect core quality within the time box):

- **`.docx` import** — reliable parsing needs a sizeable library plus mapping of Word styles; the
  spec marked it optional.
- **Real-time collaboration / presence** — would require a websocket service or CRDT provider;
  out of scope for the core requirement.
- **Version history and Markdown export** — optional enhancements; not started so that core
  features stayed solid.
- **Password reset / sign-up** — demo accounts are seeded; assessment asked for a seeded demo login
  or email/password, both are implemented.
- **Search inside document bodies** — title search is implemented; body search would need
  full-text indexing.
- **Per-collaborator "last opened" ordering** — Recent is ordered by the document's `updatedAt`.

Known constraints: last write wins between different tabs (each tab's own saves are serialised);
Tiptap `CodeBlock` is stored without a language attribute; the layout uses `next/font/google`, which
downloads fonts at build time (works on Vercel and in this environment; an offline build would need
pre-bundled font files).
