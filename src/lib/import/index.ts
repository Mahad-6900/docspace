import { Errors } from '@/lib/errors';
import { textToTiptap, markdownToTiptap } from '@/lib/import/markdown';
import { MAX_IMPORT_BYTES } from '@/lib/import/limits';
import { toTiptapDoc, type TiptapNode } from '@/lib/tiptap';

export { MAX_IMPORT_BYTES };

export const SUPPORTED_IMPORT_EXTENSIONS = ['.txt', '.md'] as const;

const MIME_BY_EXTENSION: Record<string, string[]> = {
  txt: ['text/plain', 'application/octet-stream', ''],
  md: ['text/markdown', 'text/x-markdown', 'text/plain', 'application/octet-stream', ''],
};

export interface ImportFileInput {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
}

export interface ParsedImport {
  title: string;
  content: TiptapNode;
  format: 'txt' | 'md';
  sizeBytes: number;
}

function extensionOf(name: string): string {
  const index = name.lastIndexOf('.');
  return index === -1 ? '' : name.slice(index + 1).toLowerCase();
}

function titleFromName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '').replace(/[\\/]/g, ' ').trim();
  const title = base.length > 0 ? base : 'Imported document';
  return title.slice(0, 120);
}

/**
 * Validate and parse an uploaded .txt or .md file into a Tiptap document.
 * Throws AppError with a user-facing message for any invalid file.
 */
export function parseImportFile(file: ImportFileInput): ParsedImport {
  const name = (file.name ?? '').trim();
  const extension = extensionOf(name);

  if (!(SUPPORTED_IMPORT_EXTENSIONS as readonly string[]).includes(`.${extension}`)) {
    throw Errors.badRequest('Unsupported file type. Import a .txt or .md file.');
  }

  const mimeType = (file.mimeType ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  const allowedMimes = MIME_BY_EXTENSION[extension] ?? [];
  if (!allowedMimes.includes(mimeType)) {
    throw Errors.badRequest('This file type does not match its extension. Import a .txt or .md file.');
  }

  if (!(file.bytes instanceof Uint8Array)) {
    throw Errors.badRequest('No file was received. Please choose a file and try again.');
  }
  if (file.bytes.byteLength === 0) {
    throw Errors.badRequest('This file is empty. Choose a file with some content.');
  }
  if (file.bytes.byteLength > MAX_IMPORT_BYTES) {
    throw Errors.badRequest('This file is larger than 1 MB. Choose a smaller file.');
  }

  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(file.bytes);
  } catch {
    throw Errors.badRequest('This file is not valid UTF-8 text. Save it as UTF-8 and try again.');
  }
  text = text.replace(/^\uFEFF/, '');

  if (text.trim().length === 0) {
    throw Errors.badRequest('This file has no text to import.');
  }

  const content = extension === 'md' ? markdownToTiptap(text) : textToTiptap(text);
  return {
    title: titleFromName(name),
    content: toTiptapDoc(content),
    format: extension === 'md' ? 'md' : 'txt',
    sizeBytes: file.bytes.byteLength,
  };
}
