export interface TiptapNode {
  type?: string;
  text?: string;
  content?: TiptapNode[];
  attrs?: Record<string, unknown>;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
}

export const EMPTY_DOC: TiptapNode = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
};

export function emptyDoc(): TiptapNode {
  return { type: 'doc', content: [{ type: 'paragraph' }] };
}

/** Coerce stored JSON into a valid Tiptap document shape. */
export function toTiptapDoc(value: unknown): TiptapNode {
  if (
    value &&
    typeof value === 'object' &&
    (value as TiptapNode).type === 'doc' &&
    Array.isArray((value as TiptapNode).content)
  ) {
    return value as TiptapNode;
  }
  return emptyDoc();
}

const TEXT_BLOCKS = new Set([
  'paragraph',
  'heading',
  'codeBlock',
  'listItem',
  'blockquote',
  'tableCell',
  'tableHeader',
]);

/** Plain text of the document. Block nodes are separated by newlines. */
export function extractText(doc: unknown): string {
  const blocks: string[] = [];
  let current = '';

  const flush = () => {
    if (current.trim().length > 0) blocks.push(current);
    current = '';
  };

  const walk = (node: TiptapNode) => {
    if (typeof node.text === 'string') {
      current += node.text;
    }
    if (node.type === 'hardBreak') {
      current += '\n';
    }
    if (node.type && TEXT_BLOCKS.has(node.type)) {
      flush();
      for (const child of node.content ?? []) walk(child);
      flush();
      return;
    }
    for (const child of node.content ?? []) walk(child);
  };

  walk(toTiptapDoc(doc));
  flush();
  return blocks.join('\n\n');
}

/** Short plain-text excerpt for document cards. */
export function excerpt(doc: unknown, maxLength = 140): string {
  const text = extractText(doc).replace(/\s+/g, ' ').trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

export interface DocumentCounts {
  words: number;
  characters: number;
}

/** Word and character counts for the whole document. */
export function countDocument(doc: unknown): DocumentCounts {
  const text = extractText(doc);
  const trimmed = text.trim();
  const words = trimmed.length === 0 ? 0 : trimmed.split(/\s+/u).filter(Boolean).length;
  // Characters without the paragraph-separator newlines, so the count matches what a writer expects.
  const characters = text.replace(/\n/g, '').length;
  return { words, characters };
}
