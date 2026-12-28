'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { actionError, actionOk, type ActionResult } from '@/lib/action-result';
import {
  removeShare,
  shareDocument,
  updateSharePermission,
} from '@/lib/services/sharing';
import type { Collaborator } from '@/lib/services/documents';
import type { Permission } from '@/lib/validation';

export async function shareDocumentAction(input: {
  documentId: string;
  email: string;
  permission: Permission;
}): Promise<ActionResult<Collaborator>> {
  try {
    const user = await requireUser();
    const collaborator = await shareDocument(user.id, input);
    revalidatePath(`/documents/${input.documentId}`);
    revalidatePath('/dashboard/shared');
    return actionOk(collaborator);
  } catch (error) {
    return actionError(error);
  }
}

export async function updateShareAction(input: {
  documentId: string;
  userId: string;
  permission: Permission;
}): Promise<ActionResult<Collaborator>> {
  try {
    const user = await requireUser();
    const collaborator = await updateSharePermission(user.id, input);
    revalidatePath(`/documents/${input.documentId}`);
    revalidatePath('/dashboard/shared');
    return actionOk(collaborator);
  } catch (error) {
    return actionError(error);
  }
}

export async function removeShareAction(input: {
  documentId: string;
  userId: string;
}): Promise<ActionResult<{ userId: string }>> {
  try {
    const user = await requireUser();
    await removeShare(user.id, input);
    revalidatePath(`/documents/${input.documentId}`);
    revalidatePath('/dashboard/shared');
    return actionOk({ userId: input.userId });
  } catch (error) {
    return actionError(error);
  }
}
