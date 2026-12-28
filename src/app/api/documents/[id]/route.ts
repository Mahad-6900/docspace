import { NextResponse, type NextRequest } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { AppError, Errors } from '@/lib/errors';
import { deleteDocument, updateDocument } from '@/lib/services/documents';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 2_000_000;

function errorResponse(error: unknown) {
  if (error instanceof AppError) {
    return NextResponse.json(
      { ok: false, error: { code: error.code, message: error.message, fieldErrors: error.fieldErrors } },
      { status: error.status },
    );
  }
  console.error('[docspace] document route error', error);
  return NextResponse.json(
    { ok: false, error: { code: 'INTERNAL', message: 'Something went wrong on our side. Please try again.' } },
    { status: 500 },
  );
}

type Context = { params: Promise<{ id: string }> };

/** Autosave endpoint. The caller is resolved from the session cookie only. */
export async function PATCH(request: NextRequest, context: Context) {
  try {
    const user = await getCurrentUser();
    if (!user) throw Errors.unauthorized();

    const { id } = await context.params;

    const contentLength = Number(request.headers.get('content-length') ?? '0');
    if (contentLength > MAX_BODY_BYTES) {
      throw Errors.badRequest('This document is too large to save.');
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw Errors.badRequest('The request body is not valid JSON.');
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw Errors.badRequest('The request body is not valid.');
    }

    const { title, content } = body as { title?: unknown; content?: unknown };
    const updated = await updateDocument(user.id, id, {
      ...(title !== undefined ? { title } : {}),
      ...(content !== undefined ? { content } : {}),
    });
    return NextResponse.json({ ok: true, data: updated });
  } catch (error) {
    return errorResponse(error);
  }
}

/** Delete endpoint (owner only). The editor and dashboard use server actions; this mirrors them for API users. */
export async function DELETE(_request: NextRequest, context: Context) {
  try {
    const user = await getCurrentUser();
    if (!user) throw Errors.unauthorized();
    const { id } = await context.params;
    await deleteDocument(user.id, id);
    return NextResponse.json({ ok: true, data: { id } });
  } catch (error) {
    return errorResponse(error);
  }
}
