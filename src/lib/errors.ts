export type ErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION'
  | 'CONFLICT'
  | 'BAD_REQUEST'
  | 'INTERNAL';

/**
 * Domain error with a stable code and an HTTP status. The message is safe to
 * show to the user. Server actions and route handlers convert it to a response.
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly fieldErrors?: Record<string, string[]>;

  constructor(
    code: ErrorCode,
    message: string,
    status: number,
    fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export const Errors = {
  unauthorized: () => new AppError('UNAUTHORIZED', 'You must be signed in to do that.', 401),
  forbidden: (message = 'You do not have access to this document.') =>
    new AppError('FORBIDDEN', message, 403),
  notFound: (message = 'We could not find that document.') =>
    new AppError('NOT_FOUND', message, 404),
  conflict: (message: string) => new AppError('CONFLICT', message, 409),
  badRequest: (message: string) => new AppError('BAD_REQUEST', message, 400),
  validation: (fieldErrors: Record<string, string[]>, message = 'Please check the highlighted fields.') =>
    new AppError('VALIDATION', message, 422, fieldErrors),
};
