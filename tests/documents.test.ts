import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/prisma';
import {
  createDocument,
  deleteDocument,
  getDocumentDetail,
  listOwnedDocuments,
  listRecentDocuments,
  listSharedDocuments,
  updateDocument,
} from '@/lib/services/documents';
import { shareDocument } from '@/lib/services/sharing';
import { countDocument, extractText } from '@/lib/tiptap';
import { createTestUser, expectAppError, resetDatabase } from './helpers';


const sampleContent = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'Plan' }],
    },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Ship ' },
        { type: 'text', text: 'bold', marks: [{ type: 'bold' }] },
        { type: 'text', text: ' work.' },
      ],
    },
  ],
};

describe('document service', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates a document owned by the caller with empty content', async () => {
    const alex = await createTestUser('Alex');
    const created = await createDocument(alex.id, { title: '  Kickoff notes  ' });

    expect(created.title).toBe('Kickoff notes');
    expect(created.role).toBe('OWNER');
    expect(created.ownerId).toBe(alex.id);
    expect(created.excerpt).toBe('');

    const detail = await getDocumentDetail(alex.id, created.id);
    expect(detail.role).toBe('OWNER');
    expect(detail.content).toMatchObject({ type: 'doc' });
    expect(detail.collaborators).toHaveLength(1);
    expect(detail.collaborators[0]).toMatchObject({ userId: alex.id, permission: 'OWNER' });
  });

  it('uses a default title and rejects an empty or overlong title', async () => {
    const user = await createTestUser();
    const untitled = await createDocument(user.id);
    expect(untitled.title).toBe('Untitled document');

    await expectAppError(createDocument(user.id, { title: '   ' }), 'VALIDATION');
    await expectAppError(createDocument(user.id, { title: 'x'.repeat(121) }), 'VALIDATION');
  });

  it('updates content and title and persists them across reads', async () => {
    const user = await createTestUser();
    const created = await createDocument(user.id, { title: 'Draft' });

    const result = await updateDocument(user.id, created.id, {
      title: 'Final draft',
      content: sampleContent,
    });
    expect(result.title).toBe('Final draft');
    expect(new Date(result.updatedAt).getTime()).toBeGreaterThanOrEqual(new Date(created.updatedAt).getTime());

    // Read through a fresh query, as a page refresh would.
    const detail = await getDocumentDetail(user.id, created.id);
    expect(detail.title).toBe('Final draft');
    expect(detail.content).toEqual(sampleContent);
    expect(extractText(detail.content)).toBe('Plan\n\nShip bold work.');
    expect(countDocument({ type: 'doc', content: sampleContent.content.slice(1) })).toEqual({
      words: 3,
      characters: 15,
    });

    // A partial update keeps the other field.
    await updateDocument(user.id, created.id, { title: 'Renamed only' });
    const again = await getDocumentDetail(user.id, created.id);
    expect(again.title).toBe('Renamed only');
    expect(again.content).toEqual(sampleContent);
  });

  it('rejects invalid content shapes and empty patches on update', async () => {
    const user = await createTestUser();
    const created = await createDocument(user.id);

    await expectAppError(
      updateDocument(user.id, created.id, { content: { type: 'paragraph' } }),
      'VALIDATION',
    );
    await expectAppError(updateDocument(user.id, created.id, {}), 'VALIDATION');
  });

  it('returns NOT_FOUND for a missing document', async () => {
    const user = await createTestUser();
    await expectAppError(getDocumentDetail(user.id, 'does-not-exist'), 'NOT_FOUND');
    await expectAppError(updateDocument(user.id, 'does-not-exist', { title: 'x' }), 'NOT_FOUND');
    await expectAppError(deleteDocument(user.id, 'does-not-exist'), 'NOT_FOUND');
  });

  it('denies access to a document owned by someone else', async () => {
    const owner = await createTestUser('Owner');
    const stranger = await createTestUser('Stranger');
    const created = await createDocument(owner.id, { title: 'Private notes' });

    const readError = await expectAppError(getDocumentDetail(stranger.id, created.id), 'FORBIDDEN');
    expect(readError.message).not.toContain('Private notes');
    await expectAppError(updateDocument(stranger.id, created.id, { title: 'Hijacked' }), 'FORBIDDEN');
    await expectAppError(deleteDocument(stranger.id, created.id), 'FORBIDDEN');

    // The document is unchanged.
    const detail = await getDocumentDetail(owner.id, created.id);
    expect(detail.title).toBe('Private notes');
  });

  it('lets only the owner delete a document and cascades shares', async () => {
    const owner = await createTestUser('Owner');
    const editor = await createTestUser('Editor');
    const created = await createDocument(owner.id, { title: 'Disposable' });
    await shareDocument(owner.id, { documentId: created.id, email: editor.email, permission: 'EDITOR' });

    await expectAppError(deleteDocument(editor.id, created.id), 'FORBIDDEN');

    await deleteDocument(owner.id, created.id);
    expect(await prisma.document.findUnique({ where: { id: created.id } })).toBeNull();
    expect(await prisma.documentShare.count({ where: { documentId: created.id } })).toBe(0);
    await expectAppError(getDocumentDetail(owner.id, created.id), 'NOT_FOUND');
  });

  it('lists owned, shared and recent documents with search and ordering', async () => {
    await resetDatabase();
    const alex = await createTestUser('Alex');
    const sara = await createTestUser('Sara');

    const first = await createDocument(alex.id, { title: 'Budget planning' });
    const second = await createDocument(alex.id, { title: 'Hiring plan' });
    const saraDoc = await createDocument(sara.id, { title: 'Design review' });
    await shareDocument(sara.id, { documentId: saraDoc.id, email: alex.email, permission: 'EDITOR' });

    // Touch one document so it becomes the most recently modified.
    await new Promise((resolve) => setTimeout(resolve, 15));
    await updateDocument(alex.id, first.id, { content: sampleContent });

    const owned = await listOwnedDocuments(alex.id);
    expect(owned.map((d) => d.id)).toEqual([first.id, second.id]);
    expect(owned.every((d) => d.role === 'OWNER')).toBe(true);

    const shared = await listSharedDocuments(alex.id);
    expect(shared.map((d) => d.id)).toEqual([saraDoc.id]);
    expect(shared[0]).toMatchObject({ role: 'EDITOR', ownerName: 'Sara' });

    const recent = await listRecentDocuments(alex.id);
    expect(recent.map((d) => d.id)).toEqual([first.id, saraDoc.id, second.id]);
    expect(recent.find((d) => d.id === saraDoc.id)?.role).toBe('EDITOR');

    // Search is case-insensitive and scoped to each list.
    expect((await listOwnedDocuments(alex.id, 'BUDGET')).map((d) => d.id)).toEqual([first.id]);
    expect(await listOwnedDocuments(alex.id, 'review')).toEqual([]);
    expect((await listSharedDocuments(alex.id, 'review')).map((d) => d.id)).toEqual([saraDoc.id]);
    expect((await listRecentDocuments(alex.id, 'design')).map((d) => d.id)).toEqual([saraDoc.id]);
  });
});
