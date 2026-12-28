# DocSpace

DocSpace is a lightweight collaborative document workspace for small professional teams. It allows users to create, edit, organize, import, and share rich-text documents with authentication, server-enforced permissions, and PostgreSQL persistence.

Built for the **Ajaia Full Stack Product Engineer Technical Assessment**.

## Live Application

- **Live URL:** https://docspace-alpha-six.vercel.app/
- **Source Code:** https://github.com/Mahad-6900/docspace
- **Hosting:** Vercel
- **Database:** Neon PostgreSQL

## Demo Login Credentials

The application includes three pre-seeded demo accounts. No registration is required.

| Role | Email | Password |
|---|---|---|
| Owner (Alex) | alex@docspace.demo | docspace123 |
| Editor (Sara) | sara@docspace.demo | docspace123 |
| Viewer (Jordan) | jordan@docspace.demo | docspace123 |

Use these accounts to test document ownership, sharing, and role-based permissions.

## Features

### Document Management
- Create, rename, edit, and reopen documents.
- Organize documents in a clean workspace.
- Documents persist in PostgreSQL across sessions and page refreshes.
- Separate views for owned and shared documents.

### Rich Text Editor
- Bold, italic, and underline formatting.
- Headings and text formatting.
- Bulleted and numbered lists.
- Rich-text editing powered by Tiptap.

### Manual Saving
- Changes are tracked as unsaved until the user explicitly saves.
- A **Save Changes** action persists the latest document content.
- Save status communicates whether changes are saved or pending.
- Refreshing after a successful save preserves the saved content.

### Import
- Import `.txt` and `.md` files into the workspace.
- File size limit: 1 MB.
- Imported content can be edited and saved as a document.

### Sharing and Permissions
- Share documents with other users.
- Assign Viewer or Editor access.
- Owners retain control over their documents.
- Server-side permission checks protect document operations.
- Shared documents appear in the recipient's workspace.

### Authentication and Security
- Seeded demo-user authentication.
- Password hashing with bcrypt.
- Database-backed sessions.
- Server-enforced document access permissions.
- Input validation using Zod.

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | Next.js 15, React 19, TypeScript |
| Styling | Tailwind CSS |
| Rich Text | Tiptap |
| Backend | Next.js Server Actions and REST API |
| Database | PostgreSQL, Prisma ORM |
| Authentication | bcryptjs, database sessions |
| Validation | Zod |
| Testing | Vitest |
| Deployment | Vercel |
| Production Database | Neon PostgreSQL |

## Local Setup

### Prerequisites

- Node.js 20 or later
- npm
- PostgreSQL, or the included local database setup

### 1. Clone the repository

```bash
git clone https://github.com/Mahad-6900/docspace.git
cd docspace
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root and configure:

```env
DATABASE_URL="your_postgresql_connection_string"
```

Use your own local PostgreSQL connection string. Never commit production database credentials.

### 4. Start the local database

```bash
npm run db:start
```

Keep this terminal running if using the included embedded PostgreSQL setup.

### 5. Apply database migrations

Open another terminal in the project directory:

```bash
npm run db:deploy
```

### 6. Seed demo accounts and documents

```bash
npm run db:seed
```

The seed command creates the demo users, sample documents, and sharing records.

### 7. Start the development server

```bash
npm run dev
```

Open:

http://localhost:3000

## Testing

Run the automated test suite:

```bash
npm test
```

The project includes Vitest tests for important application behavior. The production build can also be checked with:

```bash
npm run build
```

## Project Structure

```text
docspace/
├── prisma/
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── app/
│   ├── components/
│   ├── lib/
│   └── ...
├── docs/
│   ├── ARCHITECTURE.md
│   └── AI_WORKFLOW.md
├── shots/
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Documentation

Additional assessment documentation:

- `docs/ARCHITECTURE.md` — architecture, design decisions, and application structure.
- `docs/AI_WORKFLOW.md` — AI tools used, productivity benefits, verification, and changes to AI-generated output.
- `SUBMISSION.md` — assessment deliverables, working features, limitations, and submission details.

## Known Limitations

The following features were intentionally deprioritized for the assessment:

- Real-time simultaneous collaborative editing.
- DOCX import.
- Document version history.
- Markdown export.
- Public user registration.

The current application focuses on reliable document management, rich-text editing, persistence, sharing, and access control.

## Deployment

The production application is deployed on Vercel and uses Neon PostgreSQL.

- **Application:** https://docspace-alpha-six.vercel.app/
- **Repository:** https://github.com/Mahad-6900/docspace

Production database migrations and demo seeding have been completed. Demo login and document import have been checked on the deployed application.

## Assessment Notes

This project was developed for the Ajaia Full Stack Product Engineer technical assessment, with a focus on practical product functionality, maintainable architecture, persistence, permissions, and a usable interface.