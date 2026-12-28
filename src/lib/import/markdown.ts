import { marked, type Token, type Tokens } from 'marked';
import { emptyDoc, type TiptapNode } from '@/lib/tiptap';

interface Mark {
  type: string;
  attrs?: Record<string, unknown>;
}

const ALLOWED_LINK_PROTOCOLS = /^(https?:|mailto:)/i;

function textNode(text: string, marks: Mark[]): TiptapNode | null {
  if (text.length === 0) return null;
  const node: TiptapNode = { type: 'text', text };
  if (marks.length > 0) node.marks = marks;
  return node;
}

function compact(nodes: Array<TiptapNode | null>): TiptapNode[] {
  return nodes.filter((node): node is TiptapNode => node !== null);
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Convert Markdown inline tokens to Tiptap inline nodes with marks. */
function inline(tokens: Token[] | undefined, marks: Mark[] = []): TiptapNode[] {
  const out: Array<TiptapNode | null> = [];

  for (const token of tokens ?? []) {
    switch (token.type) {
      case 'text': {
        const t = token as Tokens.Text;
        if (t.tokens && t.tokens.length > 0) {
          out.push(...inline(t.tokens, marks));
        } else {
          out.push(textNode(t.text, marks));
        }
        break;
      }
      case 'escape': {
        out.push(textNode((token as Tokens.Escape).text, marks));
        break;
      }
      case 'strong': {
        out.push(...inline((token as Tokens.Strong).tokens, [...marks, { type: 'bold' }]));
        break;
      }
      case 'em': {
        out.push(...inline((token as Tokens.Em).tokens, [...marks, { type: 'italic' }]));
        break;
      }
      case 'del': {
        out.push(...inline((token as Tokens.Del).tokens, [...marks, { type: 'strike' }]));
        break;
      }
      case 'codespan': {
        out.push(textNode((token as Tokens.Codespan).text, [...marks, { type: 'code' }]));
        break;
      }
      case 'link': {
        const link = token as Tokens.Link;
        const href = (link.href ?? '').trim();
        const linkMarks: Mark[] = ALLOWED_LINK_PROTOCOLS.test(href)
          ? [...marks, { type: 'link', attrs: { href } }]
          : marks;
        out.push(...inline(link.tokens, linkMarks));
        break;
      }
      case 'br': {
        out.push({ type: 'hardBreak' });
        break;
      }
      case 'image': {
        const image = token as Tokens.Image;
        if (image.text) out.push(textNode(image.text, marks));
        break;
      }
      case 'html': {
        const text = stripHtml((token as Tokens.HTML).text ?? '');
        if (text) out.push(textNode(text, marks));
        break;
      }
      default: {
        const maybe = token as { text?: string; tokens?: Token[] };
        if (maybe.tokens && maybe.tokens.length > 0) {
          out.push(...inline(maybe.tokens, marks));
        } else if (typeof maybe.text === 'string') {
          out.push(textNode(maybe.text, marks));
        }
      }
    }
  }

  return compact(out);
}

function headingLevel(depth: number): 1 | 2 | 3 {
  if (depth <= 1) return 1;
  if (depth === 2) return 2;
  return 3;
}

function listItemContent(item: Tokens.ListItem): TiptapNode[] {
  const content = blocks(item.tokens);
  return content.length > 0 ? content : [{ type: 'paragraph' }];
}

/** Convert Markdown block tokens to Tiptap block nodes. */
function blocks(tokens: Token[]): TiptapNode[] {
  const out: TiptapNode[] = [];

  for (const token of tokens) {
    switch (token.type) {
      case 'space':
        break;
      case 'heading': {
        const heading = token as Tokens.Heading;
        const content = inline(heading.tokens);
        out.push({
          type: 'heading',
          attrs: { level: headingLevel(heading.depth) },
          ...(content.length > 0 ? { content } : {}),
        });
        break;
      }
      case 'paragraph': {
        const content = inline((token as Tokens.Paragraph).tokens);
        out.push(content.length > 0 ? { type: 'paragraph', content } : { type: 'paragraph' });
        break;
      }
      case 'text': {
        // Tight list items expose inline tokens at block level.
        const text = token as Tokens.Text;
        const content = inline(text.tokens ?? [text]);
        if (content.length > 0) out.push({ type: 'paragraph', content });
        break;
      }
      case 'list': {
        const list = token as Tokens.List;
        const items: TiptapNode[] = list.items.map((item) => ({
          type: 'listItem',
          content: listItemContent(item),
        }));
        if (items.length === 0) break;
        if (list.ordered) {
          const start = typeof list.start === 'number' && list.start > 1 ? list.start : 1;
          out.push({ type: 'orderedList', attrs: { start }, content: items });
        } else {
          out.push({ type: 'bulletList', content: items });
        }
        break;
      }
      case 'code': {
        const code = token as Tokens.Code;
        const text = code.text.replace(/\n$/, '');
        out.push(text ? { type: 'codeBlock', content: [{ type: 'text', text }] } : { type: 'codeBlock' });
        break;
      }
      case 'blockquote': {
        const inner = blocks((token as Tokens.Blockquote).tokens);
        out.push({
          type: 'blockquote',
          content: inner.length > 0 ? inner : [{ type: 'paragraph' }],
        });
        break;
      }
      case 'hr': {
        out.push({ type: 'horizontalRule' });
        break;
      }
      case 'html': {
        const text = stripHtml((token as Tokens.HTML).text ?? '');
        if (text) out.push({ type: 'paragraph', content: [{ type: 'text', text }] });
        break;
      }
      case 'table': {
        // Tables are not supported yet: preserve the text content as paragraphs.
        const table = token as Tokens.Table;
        const rows = [table.header, ...table.rows];
        for (const row of rows) {
          const cells = row.map((cell) => stripHtml(cell.text)).filter(Boolean);
          if (cells.length > 0) {
            out.push({ type: 'paragraph', content: [{ type: 'text', text: cells.join(' · ') }] });
          }
        }
        break;
      }
      default: {
        const maybe = token as { tokens?: Token[]; text?: string };
        if (maybe.tokens && maybe.tokens.length > 0) {
          const inner = blocks(maybe.tokens);
          if (inner.length > 0) out.push(...inner);
        } else if (typeof maybe.text === 'string' && maybe.text.trim()) {
          out.push({ type: 'paragraph', content: [{ type: 'text', text: maybe.text.trim() }] });
        }
      }
    }
  }

  return out;
}

/** Convert a Markdown string into a Tiptap document. */
export function markdownToTiptap(markdown: string): TiptapNode {
  const tokens = marked.lexer(markdown, { gfm: true });
  const content = blocks(tokens);
  return content.length > 0 ? { type: 'doc', content } : emptyDoc();
}

/** Convert plain text into a Tiptap document. Blank lines split paragraphs; single newlines become line breaks. */
export function textToTiptap(text: string): TiptapNode {
  const normalized = text.replace(/\r\n?/g, '\n').replace(/\u0000/g, '');
  const chunks = normalized
    .split(/\n{2,}/)
    .map((chunk) => chunk.replace(/^\n+|\n+$/g, ''))
    .filter((chunk) => chunk.trim().length > 0);

  const content: TiptapNode[] = chunks.map((chunk) => {
    const lines = chunk.split('\n');
    const nodes: Array<TiptapNode | null> = [];
    lines.forEach((line, index) => {
      if (index > 0) nodes.push({ type: 'hardBreak' });
      nodes.push(textNode(line, []));
    });
    const inlineNodes = compact(nodes);
    return inlineNodes.length > 0
      ? { type: 'paragraph', content: inlineNodes }
      : { type: 'paragraph' };
  });

  return content.length > 0 ? { type: 'doc', content } : emptyDoc();
}
