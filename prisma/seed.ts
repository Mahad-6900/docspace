/**
 * Seed data for DocSpace.
 *
 * Run with `npm run db:seed`. Idempotent: uses fixed IDs and upserts.
 * Demo accounts all use the password "docspace123".
 */
import { PrismaClient, type Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEMO_PASSWORD = 'docspace123';

const doc = (blocks: unknown[]): Prisma.InputJsonValue =>
  ({ type: 'doc', content: blocks }) as Prisma.InputJsonValue;

const p = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const h = (level: 1 | 2 | 3, text: string) => ({
  type: 'heading',
  attrs: { level },
  content: [{ type: 'text', text }],
});
const bullet = (items: string[]) => ({
  type: 'bulletList',
  content: items.map((text) => ({
    type: 'listItem',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  })),
});
const ordered = (items: string[]) => ({
  type: 'orderedList',
  attrs: { start: 1 },
  content: items.map((text) => ({
    type: 'listItem',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  })),
});

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const users = [
    { id: 'user_alex', name: 'Alex Morgan', email: 'alex@docspace.demo' },
    { id: 'user_sara', name: 'Sara Chen', email: 'sara@docspace.demo' },
    { id: 'user_jordan', name: 'Jordan Lee', email: 'jordan@docspace.demo' },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: { name: user.name, passwordHash },
      create: { ...user, passwordHash },
    });
  }

  const documents: Array<{
    id: string;
    title: string;
    ownerId: string;
    content: Prisma.InputJsonValue;
    updatedAt: string;
  }> = [
    {
      id: 'doc_welcome',
      title: 'Welcome to DocSpace',
      ownerId: 'user_alex',
      updatedAt: '2026-12-27T09:30:00.000Z',
      content: doc([
        h(1, 'Welcome to DocSpace'),
        p(
          'DocSpace is a calm place to write, organize and share documents with your team. This guide takes about two minutes to read.',
        ),
        h(2, 'Write without distractions'),
        p(
          'Everything you type saves automatically. The status next to the title shows when a save is in progress and when your changes are safe.',
        ),
        bullet([
          'Use the toolbar for headings, lists and emphasis.',
          'Press Ctrl/Cmd + B for bold, I for italic and U for underline.',
          'Undo and redo work as you expect, even after an autosave.',
        ]),
        h(2, 'Share with your team'),
        p(
          'Open the Share menu to invite another member. Editors can change the document. Viewers can read it but cannot make edits.',
        ),
        ordered([
          'Click Share in the top-right corner.',
          'Enter the email address of a registered member.',
          'Choose Editor or Viewer, then send the invite.',
        ]),
        h(2, 'Bring your notes in'),
        p(
          'Use Import File on the dashboard to import a .txt or .md file. Headings, lists and emphasis in Markdown are kept as editable formatting.',
        ),
        p('Happy writing.'),
      ]),
    },
    {
      id: 'doc_roadmap',
      title: 'Product roadmap — Q1',
      ownerId: 'user_alex',
      updatedAt: '2026-12-26T15:10:00.000Z',
      content: doc([
        h(1, 'Q1 roadmap'),
        p('Our focus for the first quarter is reliability and team collaboration.'),
        h(2, 'Now'),
        bullet(['Stable autosave across tabs', 'Clear sharing permissions', 'Fast search on the dashboard']),
        h(2, 'Next'),
        bullet(['Version history', 'Comments and mentions', 'Export to PDF']),
        h(2, 'Later'),
        bullet(['Real-time presence', 'Team folders', 'Template gallery']),
      ]),
    },
    {
      id: 'doc_handbook',
      title: 'Team handbook',
      ownerId: 'user_alex',
      updatedAt: '2026-12-22T11:00:00.000Z',
      content: doc([
        h(1, 'Team handbook'),
        p('A short reference for how we work together.'),
        h(2, 'Meetings'),
        bullet(['Keep a written agenda in a shared document.', 'Send notes within one day.', 'Decisions go in the document, not in chat.']),
        h(2, 'Writing'),
        bullet(['Write in short sentences.', 'Lead with the decision.', 'Link to sources.']),
      ]),
    },
    {
      id: 'doc_launch',
      title: 'Launch brief — Aurora',
      ownerId: 'user_sara',
      updatedAt: '2026-12-27T13:45:00.000Z',
      content: doc([
        h(1, 'Aurora launch brief'),
        p('Aurora is our new reporting workspace for small teams. This brief aligns the launch team.'),
        h(2, 'Positioning'),
        p('Aurora turns raw numbers into a clear weekly story that anyone on the team can read.'),
        h(2, 'Launch checklist'),
        ordered(['Finalize the announcement post', 'Record the product walkthrough', 'Prepare the help center articles']),
        h(2, 'Open questions'),
        bullet(['Which plan should be the default in the pricing page?', 'Do we need a customer webinar in week one?']),
      ]),
    },
    {
      id: 'doc_notes',
      title: 'Weekly meeting notes',
      ownerId: 'user_sara',
      updatedAt: '2026-12-23T17:20:00.000Z',
      content: doc([
        h(1, 'Weekly notes — Dec 23'),
        p('Attendees: Sara, Alex, Jordan'),
        h(2, 'Updates'),
        bullet(['Import now supports Markdown formatting.', 'Sharing dialog shows the full collaborator list.']),
        h(2, 'Action items'),
        ordered(['Alex: review the onboarding guide', 'Sara: draft the launch email', 'Jordan: test viewer access on mobile']),
      ]),
    },
  ];

  for (const document of documents) {
    await prisma.document.upsert({
      where: { id: document.id },
      update: { title: document.title, content: document.content, ownerId: document.ownerId },
      create: document,
    });
  }

  const shares = [
    { id: 'share_handbook_sara', documentId: 'doc_handbook', userId: 'user_sara', permission: 'VIEWER' as const },
    { id: 'share_launch_alex', documentId: 'doc_launch', userId: 'user_alex', permission: 'EDITOR' as const },
    { id: 'share_roadmap_jordan', documentId: 'doc_roadmap', userId: 'user_jordan', permission: 'VIEWER' as const },
  ];

  for (const share of shares) {
    await prisma.documentShare.upsert({
      where: { documentId_userId: { documentId: share.documentId, userId: share.userId } },
      update: { permission: share.permission },
      create: share,
    });
  }

  console.log(`Seeded ${users.length} users, ${documents.length} documents, ${shares.length} shares.`);
  console.log(`Demo password for all accounts: ${DEMO_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
