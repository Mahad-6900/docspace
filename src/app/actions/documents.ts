'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { actionError, actionOk, type ActionResult } from '@/lib/action-result';
import { Errors } from '@/lib/errors';
import {
  createDocument,
  deleteDocument,
  importDocument,
  updateDocument,
  type DocumentSummary,
  type UpdateResult,
} from '@/lib/services/documents';

export async function createDocumentAction(input: {
  title?: string;
} = {}): Promise<ActionResult<DocumentSummary>> {
  try {
    const user = await requireUser();
    const summary = await createDocument(user.id, input);
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/recent');
    return actionOk(summary);
  } catch (error) {
    return actionError(error);
  }
}

export async function renameDocumentAction(input: {
  documentId: string;
  title: string;
}): Promise<ActionResult<UpdateResult>> {
  try {
    const user = await requireUser();
    const result = await updateDocument(user.id, input.documentId, { title: input.title });
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/shared');
    revalidatePath('/dashboard/recent');
    return actionOk(result);
  } catch (error) {
    return actionError(error);
  }
}

export async function deleteDocumentAction(
  documentId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireUser();
    await deleteDocument(user.id, documentId);
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/shared');
    revalidatePath('/dashboard/recent');
    return actionOk({ id: documentId });
  } catch (error) {
    return actionError(error);
  }
}

/** Receives the file picker form data, validates it on the server and creates a document. */
export async function importDocumentAction(formData: FormData): Promise<ActionResult<DocumentSummary>> {
  try {
    const user = await requireUser();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      throw Errors.badRequest('Choose a file to import.');
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const summary = await importDocument(user.id, {
      name: file.name,
      mimeType: file.type,
      bytes,
    });
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/recent');
    return actionOk(summary);
  } catch (error) {
    return actionError(error);
  }
}
