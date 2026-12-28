import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Errors } from '@/lib/errors';
import {
  createDocumentSchema,
  documentIdSchema,
  parseInput,
  searchQuerySchema,
  updateDocumentSchema,
  type Permission,
} from '@/lib/validation';
import { emptyDoc, excerpt, toTiptapDoc } from '@/lib/tiptap';
import { parseImportFile } from '@/lib/import';

export type AccessRole = 'OWNER' | Permission;

export interface DocumentSummary {
  id: string;
  title: string;
  excerpt: string;
  ownerId: string;
  ownerName: string;
  role: AccessRole;
  updatedAt: string;
  createdAt: string;
  collaboratorCount: number;
}

export interface Collaborator {
  userId: string;
  name: string;
  email: string;
  permission: AccessRole;
  createdAt: string;
}

export interface DocumentDetail {
  id: string;
  title: string;
  content: unknown;
  ownerId: string;
  owner: { id: string; name: string; email: string };
  role: AccessRole;
  updatedAt: string;
  createdAt: string;
  collaborators: Collaborator[];
}

const MAX_CONTENT_BYTES = 1_000_000;

function assertContentSize(content: unknown) {
  const size = Buffer.byteLength(JSON.stringify(content), 'utf8');
  if (size > MAX_CONTENT_BYTES) {
    throw Errors.badRequest('This document is too large to save. Reduce its size and try again.');
  }
}

/**
 * Resolve the caller's access to a document.
 * - Missing document  -> NOT_FOUND
 * - No ownership/share -> FORBIDDEN (generic message, no existence leak beyond "denied")
 */
export async function getDocumentAccess(userId: string, documentId: string) {
  const id = parseInput(documentIdSchema, documentId);
  const document = await prisma.document.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      shares: {
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: 'asc' },
      },
    },
  });
  if (!document) throw Errors.notFound();

  if (document.ownerId === userId) {
    return { document, role: 'OWNER' as AccessRole };
  }
  const share = document.shares.find((item) => item.userId === userId);
  if (!share) throw Errors.forbidden();
  return { document, role: share.permission as AccessRole };
}

/** Access check for mutations. Viewers are rejected on the server. */
export async function requireEditAccess(userId: string, documentId: string) {
  const access = await getDocumentAccess(userId, documentId);
  if (access.role === 'VIEWER') {
    throw Errors.forbidden('You have view-only access to this document.');
  }
  return access;
}

export async function requireOwnerAccess(userId: string, documentId: string) {
  const access = await getDocumentAccess(userId, documentId);
  if (access.role !== 'OWNER') {
    throw Errors.forbidden('Only the document owner can do that.');
  }
  return access;
}

function toSummary(
  document: {
    id: string;
    title: string;
    content: Prisma.JsonValue;
    ownerId: string;
    owner: { name: string };
    createdAt: Date;
    updatedAt: Date;
    _count: { shares: number };
  },
  role: AccessRole,
): DocumentSummary {
  return {
    id: document.id,
    title: document.title,
    excerpt: excerpt(document.content),
    ownerId: document.ownerId,
    ownerName: document.owner.name,
    role,
    createdAt: document.createdAt.toISOString(),
    updatedAt: document.updatedAt.toISOString(),
    collaboratorCount: document._count.shares,
  };
}

const summaryInclude = {
  owner: { select: { name: true } },
  _count: { select: { shares: true } },
} satisfies Prisma.DocumentInclude;

function titleFilter(query: string): Prisma.DocumentWhereInput {
  const q = parseInput(searchQuerySchema, query);
  return q.length > 0 ? { title: { contains: q, mode: 'insensitive' } } : {};
}

/** Documents the user owns, newest first. */
export async function listOwnedDocuments(userId: string, query = ''): Promise<DocumentSummary[]> {
  const docs = await prisma.document.findMany({
    where: { ownerId: userId, ...titleFilter(query) },
    include: summaryInclude,
    orderBy: { updatedAt: 'desc' },
  });
  return docs.map((doc) => toSummary(doc, 'OWNER'));
}

/** Documents other people shared with the user, newest first. */
export async function listSharedDocuments(userId: string, query = ''): Promise<DocumentSummary[]> {
  const shares = await prisma.documentShare.findMany({
    where: { userId, document: titleFilter(query) },
    include: { document: { include: summaryInclude } },
    orderBy: { document: { updatedAt: 'desc' } },
  });
  return shares.map((share) => toSummary(share.document, share.permission as AccessRole));
}

/** Every document the user can open (owned + shared), newest first. */
export async function listRecentDocuments(
  userId: string,
  query = '',
  limit = 20,
): Promise<DocumentSummary[]> {
  const docs = await prisma.document.findMany({
    where: {
      AND: [
        { OR: [{ ownerId: userId }, { shares: { some: { userId } } }] },
        titleFilter(query),
      ],
    },
    include: { ...summaryInclude, shares: { where: { userId }, select: { permission: true } } },
    orderBy: { updatedAt: 'desc' },
    take: limit,
  });
  return docs.map((doc) => {
    const role: AccessRole =
      doc.ownerId === userId ? 'OWNER' : ((doc.shares[0]?.permission as AccessRole) ?? 'VIEWER');
    return toSummary(doc, role);
  });
}

/** Create a new empty document owned by the user. */
export async function createDocument(
  userId: string,
  input: { title?: string } = {},
): Promise<DocumentSummary> {
  const data = parseInput(createDocumentSchema, input);
  const doc = await prisma.document.create({
    data: {
      title: data.title ?? 'Untitled document',
      content: emptyDoc() as Prisma.InputJsonValue,
      ownerId: userId,
    },
    include: summaryInclude,
  });
  return toSummary(doc, 'OWNER');
}

/** Full document for the editor page. Throws FORBIDDEN for non-collaborators. */
export async function getDocumentDetail(userId: string, documentId: string): Promise<DocumentDetail> {
  const { document, role } = await getDocumentAccess(userId, documentId);
  return {
    id: document.id,
    title: document.title,
    content: toTiptapDoc(document.content),
    ownerId: document.ownerId,
    owner: document.owner,
    role,
    createdAt: document.createdAt.toISOString(),
    updatedAt: document.updatedAt.toISOString(),
    collaborators: [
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
    ],
  };
}

export interface UpdateResult {
  id: string;
  title: string;
  updatedAt: string;
}

/**
 * Update title and/or content. Requires OWNER or EDITOR.
 * Returns the new `updatedAt` so the client can show "Saved" and resolve races.
 */
export async function updateDocument(
  userId: string,
  documentId: string,
  input: { title?: unknown; content?: unknown },
): Promise<UpdateResult> {
  const parsed = parseInput(updateDocumentSchema, input);
  await requireEditAccess(userId, documentId);

  const data: Prisma.DocumentUpdateInput = {};
  if (parsed.title !== undefined) data.title = parsed.title;
  if (parsed.content !== undefined) {
    assertContentSize(parsed.content);
    data.content = parsed.content as Prisma.InputJsonValue;
  }

  const updated = await prisma.document.update({
    where: { id: documentId },
    data,
    select: { id: true, title: true, updatedAt: true },
  });
  return { id: updated.id, title: updated.title, updatedAt: updated.updatedAt.toISOString() };
}

/**
 * Validate a .txt/.md upload, turn it into a Tiptap document and save it as a
 * new document owned by the user.
 */
export async function importDocument(
  userId: string,
  file: { name: string; mimeType: string; bytes: Uint8Array },
): Promise<DocumentSummary> {
  const parsed = parseImportFile(file);
  const doc = await prisma.document.create({
    data: {
      title: parsed.title,
      content: parsed.content as Prisma.InputJsonValue,
      ownerId: userId,
    },
    include: summaryInclude,
  });
  return toSummary(doc, 'OWNER');
}

/** Delete a document. Owner only; shares are removed by cascade. */
export async function deleteDocument(userId: string, documentId: string): Promise<void> {
  await requireOwnerAccess(userId, documentId);
  await prisma.document.delete({ where: { id: documentId } });
}
