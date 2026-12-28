# AI Workflow

This document describes how AI tools were used while building DocSpace. It is written as an honest
record of this build, with clear markers where the developer must add their own input before
submitting the assessment.

> How to use this file: keep the factual sections as they are. Replace every
> **[DEVELOPER INPUT NEEDED]** block with your own words. Do not claim tools, prompts or checks you
> did not use.

## 1. AI tools used

| Tool | Role in this build | Notes |
| --- | --- | --- |
| Freebuff coding agent (Buffy) | Wrote the application code, Prisma schema and migration, seed, tests, browser check script and documentation; ran builds, tests and browser checks; debugged failures found by those checks | Used for the whole implementation in this workspace |
| **[DEVELOPER INPUT NEEDED]** | List any other AI tools you personally used (for example an editor assistant for review, a chat for schema review) | Only list tools you actually used |

## 2. Where AI accelerated development

- **Scaffolding and configuration** — Next.js App Router setup, Tailwind theme tokens, TypeScript
  strict config, Vitest config with an embedded PostgreSQL global setup.
- **Domain code** — Prisma schema, Zod schemas, document and sharing services with access checks,
  server actions, the autosave route handler.
- **Editor** — Tiptap configuration, formatting toolbar, save-status logic with serialised requests,
  debounce, retry, unload guard and failure merge.
- **Import** — `marked` lexer to Tiptap JSON converter for Markdown and plain text.
- **UI** — shadcn-style primitives, dashboard, share dialog, login page, empty and loading states,
  responsive drawer.
- **Verification** — 25 integration tests and a 38-check Playwright script that exercised the real
  production build.
- **Documentation** — this file and the other docs.

## 3. AI suggestions that were modified or rejected

These are real decisions made during this session:

| Suggestion / first attempt | What happened | Final decision |
| --- | --- | --- |
| Use the system PostgreSQL for local development | The environment had no PostgreSQL and no root access | Wrote `scripts/db.mjs` with `embedded-postgres` (real PostgreSQL 18, no root needed); production still uses `DATABASE_URL` |
| Convert Markdown with `@tiptap/html` + a DOM shim | Needs a DOM on the server and is harder to test | Rejected; wrote a deterministic `marked` lexer → Tiptap JSON converter with unit tests |
| Implement `.docx` import too | Marked optional and needs heavy parsing for reliable results | Rejected to protect core quality; documented as not supported |
| Copy-link input: `onFocus` selects the link text, monospace class | A real browser check showed the headless Chromium renderer crashing when the share dialog opened with this input | Changed to select-on-click and the normal font; the crash disappeared and the dialog works in the production build |
| Share dialog effect depended on the `collaborators` prop | Browser check showed a late `router.refresh()` wiping the "already has access" error message | Effect now resets only when the dialog opens |
| `router.push` + `router.refresh` after login/logout | Caused a double navigation race in the browser check | Replaced with `router.replace` to the dynamic target page |
| Hard-coded local validation in services (`schema.parse`) | Tests caught raw `ZodError` leaking instead of a domain error | Added `parseInput` that converts Zod failures to `AppError('VALIDATION', fieldErrors)` |
| `scripts/db.mjs` trusted the PID file | After the cloud runner restarted, a zombie PID made the script report "already running" | Added zombie detection and stale socket-lock cleanup |
| **[DEVELOPER INPUT NEEDED]** | Add any AI suggestions you personally changed or rejected | |

## 4. How correctness was verified

Every claim below was observed in this environment:

- `npx tsc --noEmit` — passes with TypeScript strict mode.
- `npm test` — 25 Vitest integration tests pass against a real throw-away PostgreSQL database with
  the committed migrations applied. They cover document creation, update and persistence, sharing
  authorisation, stranger denial, viewer read-only enforcement, duplicate/unknown shares, session
  hashing and revocation, and import validation/conversion.
- `npm run build` — production build succeeds.
- `scripts/e2e-check.cjs` in Chromium against the **production build** (`next start`):
  38 of 38 checks pass, including login (wrong password error and demo sign-in), search, create,
  formatting, autosave status, persistence after refresh, Markdown and TXT import, invalid import
  rejection, share/duplicate/unknown/remove, Shared with me, viewer read-only UI, server 403 for
  viewer and stranger edits, 403 for unauthorised delete, 401 for signed-out API calls, login
  redirect for signed-out document visits, rename, delete with confirmation, mobile drawer, mobile
  editor overflow and no unexpected console errors.
- Screenshots in `shots/` were reviewed for layout quality at desktop and mobile widths.
- Issues found and fixed with these checks are listed in section 3.

Not verified here: deployment on Vercel, behaviour with a hosted Supabase/Neon database, and real
multi-device usage. See `SUBMISSION.md`.

## 5. Developer sign-off

- I reviewed the generated code and can explain every part of it: **[DEVELOPER INPUT NEEDED — confirm after your review]**
- I ran the commands above myself: **[DEVELOPER INPUT NEEDED — note date and results]**
- Statements in `SUBMISSION.md` about tests, build and deployment match what I observed: **[DEVELOPER INPUT NEEDED]**
- Any additional AI usage not listed in section 1: **[DEVELOPER INPUT NEEDED — "none" if none]**
