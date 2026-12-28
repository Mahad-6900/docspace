import { z } from 'zod';
import { Errors } from '@/lib/errors';

export const PERMISSIONS = ['EDITOR', 'VIEWER'] as const;
export const permissionSchema = z.enum(PERMISSIONS);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Enter an email address.')
  .max(254, 'Email address is too long.')
  .email('Enter a valid email address.');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password is too long.');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password.').max(200),
});

export const titleSchema = z
  .string()
  .trim()
  .min(1, 'Title cannot be empty.')
  .max(120, 'Title must be 120 characters or fewer.');

/**
 * Tiptap stores a ProseMirror document: an object with `type: "doc"` and an
 * optional array of block nodes. We accept that shape and let the editor own
 * the detailed node schema.
 */
export const tiptapDocSchema = z
  .object({
    type: z.literal('doc'),
    content: z.array(z.record(z.string(), z.unknown())).max(20_000).optional(),
  })
  .passthrough();

export const createDocumentSchema = z.object({
  title: titleSchema.optional(),
});

export const updateDocumentSchema = z
  .object({
    title: titleSchema.optional(),
    content: tiptapDocSchema.optional(),
  })
  .refine((value) => value.title !== undefined || value.content !== undefined, {
    message: 'Nothing to update.',
  });

export const documentIdSchema = z.string().trim().min(1).max(64);

export const shareDocumentSchema = z.object({
  documentId: documentIdSchema,
  email: emailSchema,
  permission: permissionSchema,
});

export const updateShareSchema = z.object({
  documentId: documentIdSchema,
  userId: documentIdSchema,
  permission: permissionSchema,
});

export const removeShareSchema = z.object({
  documentId: documentIdSchema,
  userId: documentIdSchema,
});

export const searchQuerySchema = z.string().trim().max(100).optional().default('');

export type Permission = z.infer<typeof permissionSchema>;

/**
 * Validate input with Zod and convert a failure into a domain VALIDATION error
 * with per-field messages, instead of leaking a raw ZodError.
 */
export function parseInput<S extends z.ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data as z.infer<S>;
  const flat = result.error.flatten();
  const fieldErrors: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(flat.fieldErrors)) {
    if (messages && messages.length > 0) fieldErrors[key] = messages;
  }
  if (flat.formErrors.length > 0) fieldErrors._form = flat.formErrors;
  throw Errors.validation(fieldErrors);
}
