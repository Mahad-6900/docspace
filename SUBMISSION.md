# Submission — DocSpace

## Project Name

**DocSpace** — A lightweight collaborative document workspace for small professional teams.

## Project Overview

DocSpace is a full-stack document workspace that allows teams to create, edit, organize, import, and share rich-text documents.

The application uses Next.js, TypeScript, PostgreSQL, and Prisma ORM. It includes database-backed authentication, persistent rich-text documents, manual saving, file import, and server-enforced document sharing permissions.

## Live Application

**https://docspace-alpha-six.vercel.app/**

## Source Code

**https://github.com/Mahad-6900/docspace**

## Technology Stack

- Next.js 15 (App Router)
- React 19
- TypeScript
- Tailwind CSS
- Tiptap Rich Text Editor
- PostgreSQL
- Prisma ORM
- Zod validation
- bcryptjs password hashing
- Database-backed sessions
- Vitest automated testing
- Vercel deployment
- Neon PostgreSQL production database

## Implemented Features

- Authentication with three pre-seeded demo accounts.
- Create, rename, edit, delete, and reopen documents.
- Rich-text editing with bold, italic, underline, headings, and lists.
- Manual saving through the Save Changes action.
- Unsaved and saved status indicators.
- Persistent documents stored in PostgreSQL.
- Import `.txt` and `.md` files.
- Document sharing with Editor and Viewer permissions.
- Separate My Documents and Shared with me views.
- Server-side authorization and access control.
- Responsive dashboard and editor interface.

## Demo Credentials

All demo accounts use the password: **docspace123**

| Role | Email | Password |
|---|---|---|
| Owner — Alex | alex@docspace.demo | docspace123 |
| Editor — Sara | sara@docspace.demo | docspace123 |
| Viewer — Jordan | jordan@docspace.demo | docspace123 |

No registration is required.

## Testing and Verification

The project includes a Vitest test suite and a production build configuration.

Commands:

```bash
npm test
npx tsc --noEmit
npm run build
```

The production build was successfully completed during development. The live application, demo login, and TXT/MD import were checked after deployment.

## Local Setup Instructions

Requirements:
- Node.js 20 or later
- npm
- PostgreSQL or the included local database setup

```bash
git clone https://github.com/Mahad-6900/docspace.git
cd docspace
npm install
```

Create a `.env` file and configure:

```env
DATABASE_URL="your_postgresql_connection_string"
```

Start the local database:

```bash
npm run db:start
```

In another terminal:

```bash
npm run db:deploy
npm run db:seed
npm run dev
```

Open http://localhost:3000.

See `README.md` for additional setup and testing instructions.

## Architecture and AI Workflow Documentation

Included in the `docs/` folder:

- `ARCHITECTURE.md` — application structure, architecture, and technical decisions.
- `AI_WORKFLOW.md` — AI-assisted development workflow, tools used, verification, and review of generated code.

## Known Limitations

The following features were not implemented:

- Real-time simultaneous collaborative editing and presence.
- DOCX import.
- Document version history.
- Markdown export.
- Public user registration and password reset.

The assessment's core document management, rich-text editing, persistence, import, and sharing requirements were implemented.

## Included Deliverables

- Complete project source code (`docspace.zip`).
- README and local setup instructions.
- Architecture documentation.
- AI workflow documentation.
- Project screenshots.
- Walkthrough video link (provided separately in `WALKTHROUGH.txt`).

## Walkthrough Video

**Video URL:** [Add the actual 3–5 minute walkthrough URL here]

## Deployment Details

- Frontend and application hosting: Vercel.
- Production database: Neon PostgreSQL.
- Production database migration and demo seeding completed.
- Live application: https://docspace-alpha-six.vercel.app/

## Next Improvements

If additional development time were available, the next priorities would be:

1. Real-time collaboration and presence.
2. DOCX document import.
3. Document version history.
4. Additional browser-based end-to-end and edge-case tests.