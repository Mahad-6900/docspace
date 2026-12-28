import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/prisma';
import {
  createDocument,
  getDocumentDetail,
  listSharedDocuments,
  updateDocument,
} from '@/lib/services/documents';
import {
  listCollaborators,
  listOtherUsers,
  removeShare,
  shareDocument,
  updateSharePermission,
} from '@/lib/services/sharing';
import { createTestUser, expectAppError, resetDatabase } from './helpers';

const content = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Edited by a collaborator' }] }],
};

describe('document sharing and permissions', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('grants editor access by email and shows the document under Shared With Me', async () => {
    const alex = await createTestUser('Alex');
    const sara = await createTestUser('Sara');
    const doc = await createDocument(alex.id, { title: 'Launch brief' });

    const collaborator = await shareDocument(alex.id, {
      documentId: doc.id,
      email: sara.email.toUpperCase(), // emails are normalised
      permission: 'EDITOR',
    });
    expect(collaborator).toMatchObject({ userId: sara.id, permission: 'EDITOR' });

    const shared = await listSharedDocuments(sara.id);
    expect(shared).toHaveLength(1);
    expect(shared[0]).toMatchObject({ id: doc.id, title: 'Launch brief', role: 'EDITOR', ownerName: 'Alex' });

    // Editor can read and edit.
    const detail = await getDocumentDetail(sara.id, doc.id);
    expect(detail.role).toBe('EDITOR');
    const updated = await updateDocument(sara.id, doc.id, { title: 'Launch brief v2', content });
    expect(updated.title).toBe('Launch brief v2');

    await expect(getDocumentDetail(alex.id, doc.id)).resolves.toMatchObject({
      title: 'Launch brief v2',
      role: 'OWNER',
    });
  });

  it('rejects duplicate shares, self-shares and unknown users', async () => {
    const alex = await createTestUser('Alex');
    const sara = await createTestUser('Sara');
    const doc = await createDocument(alex.id, { title: 'Handbook' });

    await shareDocument(alex.id, { documentId: doc.id, email: sara.email, permission: 'VIEWER' });

    const duplicate = await expectAppError(
      shareDocument(alex.id, { documentId: doc.id, email: sara.email, permission: 'EDITOR' }),
      'CONFLICT',
    );
    expect(duplicate.message).toMatch(/already has access/i);
    // The original permission is unchanged.
    expect((await getDocumentDetail(sara.id, doc.id)).role).toBe('VIEWER');

    await expectAppError(
      shareDocument(alex.id, { documentId: doc.id, email: alex.email, permission: 'EDITOR' }),
      'BAD_REQUEST',
    );
    await expectAppError(
      shareDocument(alex.id, { documentId: doc.id, email: 'nobody@docspace.demo', permission: 'EDITOR' }),
      'NOT_FOUND',
    );
  });

  it('prevents a non-owner from sharing or changing permissions', async () => {
    const alex = await createTestUser('Alex');
    const sara = await createTestUser('Sara');
    const jordan = await createTestUser('Jordan');
    const doc = await createDocument(alex.id, { title: 'Owner only' });
    await shareDocument(alex.id, { documentId: doc.id, email: sara.email, permission: 'EDITOR' });

    // Even an editor cannot invite new people or alter access.
    await expectAppError(
      shareDocument(sara.id, { documentId: doc.id, email: jordan.email, permission: 'EDITOR' }),
      'FORBIDDEN',
    );
    await expectAppError(
      updateSharePermission(sara.id, { documentId: doc.id, userId: sara.id, permission: 'VIEWER' }),
      'FORBIDDEN',
    );
    await expectAppError(
      removeShare(sara.id, { documentId: doc.id, userId: sara.id }),
      'FORBIDDEN',
    );
    // A stranger cannot even read the collaborator list.
    await expectAppError(listCollaborators(jordan.id, doc.id), 'FORBIDDEN');
  });

  it('turns a viewer into read-only on the server and denies strangers', async () => {
    const alex = await createTestUser('Alex');
    const viewer = await createTestUser('Viewer');
    const stranger = await createTestUser('Stranger');
    const doc = await createDocument(alex.id, { title: 'Read me' });
    await shareDocument(alex.id, { documentId: doc.id, email: viewer.email, permission: 'VIEWER' });

    const detail = await getDocumentDetail(viewer.id, doc.id);
    expect(detail.role).toBe('VIEWER');

    // Viewer cannot edit title or content.
    const editError = await expectAppError(
      updateDocument(viewer.id, doc.id, { content }),
      'FORBIDDEN',
    );
    expect(editError.message).toMatch(/view-only/i);
    await expectAppError(updateDocument(viewer.id, doc.id, { title: 'Changed' }), 'FORBIDDEN');

    // Viewer cannot delete or re-share.
    const { deleteDocument } = await import('@/lib/services/documents');
    await expectAppError(deleteDocument(viewer.id, doc.id), 'FORBIDDEN');
    await expectAppError(
      shareDocument(viewer.id, { documentId: doc.id, email: stranger.email, permission: 'VIEWER' }),
      'FORBIDDEN',
    );

    // Stranger gets no access at all.
    await expectAppError(getDocumentDetail(stranger.id, doc.id), 'FORBIDDEN');
    await expectAppError(updateDocument(stranger.id, doc.id, { content }), 'FORBIDDEN');

    // Nothing changed.
    expect((await getDocumentDetail(alex.id, doc.id)).title).toBe('Read me');
  });

  it('changes permissions and removes access', async () => {
    const alex = await createTestUser('Alex');
    const sara = await createTestUser('Sara');
    const doc = await createDocument(alex.id, { title: 'Team plan' });
    await shareDocument(alex.id, { documentId: doc.id, email: sara.email, permission: 'EDITOR' });

    const demoted = await updateSharePermission(alex.id, {
      documentId: doc.id,
      userId: sara.id,
      permission: 'VIEWER',
    });
    expect(demoted.permission).toBe('VIEWER');
    await expectAppError(updateDocument(sara.id, doc.id, { title: 'Nope' }), 'FORBIDDEN');

    const promoted = await updateSharePermission(alex.id, {
      documentId: doc.id,
      userId: sara.id,
      permission: 'EDITOR',
    });
    expect(promoted.permission).toBe('EDITOR');
    await expect(updateDocument(sara.id, doc.id, { title: 'Yes' })).resolves.toMatchObject({
      title: 'Yes',
    });

    // Updating a user who has no share is a clear 404.
    const jordan = await createTestUser('Jordan');
    await expectAppError(
      updateSharePermission(alex.id, { documentId: doc.id, userId: jordan.id, permission: 'VIEWER' }),
      'NOT_FOUND',
    );

    const collaborators = await listCollaborators(alex.id, doc.id);
    expect(collaborators.map((c) => [c.userId, c.permission])).toEqual([
      [alex.id, 'OWNER'],
      [sara.id, 'EDITOR'],
    ]);

    await removeShare(alex.id, { documentId: doc.id, userId: sara.id });
    await expectAppError(getDocumentDetail(sara.id, doc.id), 'FORBIDDEN');
    expect(await listSharedDocuments(sara.id)).toEqual([]);
    await expectAppError(removeShare(alex.id, { documentId: doc.id, userId: sara.id }), 'NOT_FOUND');
  });

  it('validates share input and lists other users as suggestions', async () => {
    const alex = await createTestUser('Alex');
    const sara = await createTestUser('Sara');
    const doc = await createDocument(alex.id);

    await expectAppError(
      shareDocument(alex.id, { documentId: doc.id, email: 'not-an-email', permission: 'EDITOR' }),
      'VALIDATION',
    );
    await expectAppError(
      shareDocument(alex.id, {
        documentId: doc.id,
        email: sara.email,
        permission: 'ADMIN' as unknown as 'EDITOR',
      }),
      'VALIDATION',
    );

    const others = await listOtherUsers(alex.id);
    expect(others.some((u) => u.id === sara.id)).toBe(true);
    expect(others.some((u) => u.id === alex.id)).toBe(false);
    expect(Object.keys(others[0] ?? {})).not.toContain('passwordHash');
  });
});
