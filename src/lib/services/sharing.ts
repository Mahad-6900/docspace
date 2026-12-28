import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Errors } from '@/lib/errors';
import {
  parseInput,
  removeShareSchema,
  shareDocumentSchema,
  updateShareSchema,
  type Permission,
} from '@/lib/validation';
import { getDocumentAccess, requireOwnerAccess, type Collaborator } from '@/lib/services/documents';

/** Owner + collaborators of a document. Any collaborator may view the list. */
export async function listCollaborators(
  userId: string,
  documentId: string,
): Promise<Collaborator[]> {
  const { document } = await getDocumentAccess(userId, documentId);
  return [
    {
      userId: document.owner.id,
      name: document.owner.name,
      email: document.owner.email,
      permission: 'OWNER',
      createdAt: document.createdAt.toISOString(),
    },
    ...document.shares.map((share) => ({
      userId: share.user.id,
      name: share.user.name,
      email: share.user.email,
      permission: share.permission as Permission,
      createdAt: share.createdAt.toISOString(),
    })),
  ];
}

/** Grant access to a registered user by email. Owner only. */
export async function shareDocument(
  userId: string,
  input: { documentId: string; email: string; permission: Permission },
): Promise<Collaborator> {
  const data = parseInput(shareDocumentSchema, input);
  const { document } = await requireOwnerAccess(userId, data.documentId);

  const target = await prisma.user.findUnique({
    where: { email: data.email },
    select: { id: true, name: true, email: true },
  });
  if (!target) {
    throw Errors.notFound('No DocSpace user is registered with that email address.');
  }
  if (target.id === document.ownerId) {
    throw Errors.badRequest('You already own this document.');
  }

  try {
    const share = await prisma.documentShare.create({
      data: { documentId: document.id, userId: target.id, permission: data.permission },
    });
    return {
      userId: target.id,
      name: target.name,
      email: target.email,
      permission: share.permission as Permission,
      createdAt: share.createdAt.toISOString(),
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw Errors.conflict('That person already has access to this document.');
    }
    throw error;
  }
}

/** Change an existing collaborator's permission. Owner only. */
export async function updateSharePermission(
  userId: string,
  input: { documentId: string; userId: string; permission: Permission },
): Promise<Collaborator> {
  const data = parseInput(updateShareSchema, input);
  await requireOwnerAccess(userId, data.documentId);

  if (data.userId === userId) {
    throw Errors.badRequest('You cannot change your own access.');
  }

  const result = await prisma.documentShare.updateMany({
    where: { documentId: data.documentId, userId: data.userId },
    data: { permission: data.permission },
  });
  if (result.count === 0) {
    throw Errors.notFound('That collaborator no longer has access to this document.');
  }

  const share = await prisma.documentShare.findUnique({
    where: { documentId_userId: { documentId: data.documentId, userId: data.userId } },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  if (!share) throw Errors.notFound('That collaborator no longer has access to this document.');
  return {
    userId: share.user.id,
    name: share.user.name,
    email: share.user.email,
    permission: share.permission as Permission,
    createdAt: share.createdAt.toISOString(),
  };
}

/** Remove a collaborator. Owner only. */
export async function removeShare(
  userId: string,
  input: { documentId: string; userId: string },
): Promise<void> {
  const data = parseInput(removeShareSchema, input);
  await requireOwnerAccess(userId, data.documentId);

  const result = await prisma.documentShare.deleteMany({
    where: { documentId: data.documentId, userId: data.userId },
  });
  if (result.count === 0) {
    throw Errors.notFound('That collaborator no longer has access to this document.');
  }
}

/** Other registered users, shown as suggestions in the share dialog. */
export async function listOtherUsers(
  userId: string,
): Promise<Array<{ id: string; name: string; email: string }>> {
  return prisma.user.findMany({
    where: { id: { not: userId } },
    select: { id: true, name: true, email: true },
    orderBy: { name: 'asc' },
    take: 50,
  });
}
