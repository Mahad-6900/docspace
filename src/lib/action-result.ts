import { AppError, type ErrorCode } from '@/lib/errors';

export interface ActionError {
  code: ErrorCode;
  message: string;
  fieldErrors?: Record<string, string[]>;
}

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: ActionError };

export function actionOk<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

/** Convert any thrown value into a safe, user-facing action error. */
export function actionError(error: unknown): { ok: false; error: ActionError } {
  if (error instanceof AppError) {
    return {
      ok: false,
      error: { code: error.code, message: error.message, fieldErrors: error.fieldErrors },
    };
  }
  // Log the real cause on the server; never send internals to the browser.
  console.error('[docspace] unexpected error', error);
  return {
    ok: false,
    error: {
      code: 'INTERNAL',
      message: 'Something went wrong on our side. Please try again in a moment.',
    },
  };
}
