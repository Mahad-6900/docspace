import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { MAX_IMPORT_BYTES, parseImportFile } from '@/lib/import';
import { markdownToTiptap, textToTiptap } from '@/lib/import/markdown';
import { createDocument, getDocumentDetail, importDocument, listOwnedDocuments } from '@/lib/services/documents';
import { createTestUser, expectAppError, resetDatabase } from './helpers';

const encoder = new TextEncoder();
const fileOf = (name: string, mimeType: string, text: string) => ({
  name,
  mimeType,
  bytes: encoder.encode(text),
});

type Node = { type?: string; text?: string; attrs?: Record<string, unknown>; content?: Node[]; marks?: Array<{ type: string; attrs?: Record<string, unknown> }> };

describe('file import', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('converts plain text into paragraphs with line breaks', () => {
    const doc = textToTiptap('First line\nsecond line\r\n\r\nSecond paragraph');
    expect(doc.content).toHaveLength(2);
    expect(doc.content?.[0]).toMatchObject({
      type: 'paragraph',
      content: [
        { type: 'text', text: 'First line' },
        { type: 'hardBreak' },
        { type: 'text', text: 'second line' },
      ],
    });
    expect(doc.content?.[1]?.content?.[0]?.text).toBe('Second paragraph');
  });

  it('keeps basic Markdown formatting', () => {
    const md = [
      '# Title',
      '',
      'A paragraph with **bold**, *italic*, `code` and a [link](https://example.com).',
      '',
      '## Steps',
      '',
      '1. First',
      '2. Second',
      '',
      '- Bullet one',
      '- Bullet two',
      '',
      '> Quoted line',
      '',
      '```',
      'const x = 1;',
      '```',
      '',
      '---',
    ].join('\n');

    const doc = markdownToTiptap(md);
    const blocks = doc.content ?? [];
    expect(blocks.map((b) => b.type)).toEqual([
      'heading',
      'paragraph',
      'heading',
      'orderedList',
      'bulletList',
      'blockquote',
      'codeBlock',
      'horizontalRule',
    ]);
    expect(blocks[0]).toMatchObject({ attrs: { level: 1 }, content: [{ text: 'Title' }] });
    expect(blocks[2]).toMatchObject({ attrs: { level: 2 }, content: [{ text: 'Steps' }] });

    const marks = blocks[1]?.content?.flatMap((n) => n.marks?.map((m) => m.type) ?? []) ?? [];
    expect(marks).toEqual(expect.arrayContaining(['bold', 'italic', 'code', 'link']));
    const link = blocks[1]?.content?.find((n) => n.marks?.some((m) => m.type === 'link'));
    expect(link?.marks?.[0]?.attrs?.href).toBe('https://example.com');

    expect(blocks[3]?.content?.map((item) => item.content?.[0]?.content?.[0]?.text)).toEqual(['First', 'Second']);
    expect(blocks[4]?.content?.map((item) => item.content?.[0]?.content?.[0]?.text)).toEqual(['Bullet one', 'Bullet two']);
    expect(blocks[5]?.content?.[0]).toMatchObject({ type: 'paragraph', content: [{ text: 'Quoted line' }] });
    expect(blocks[6]?.content?.[0]?.text).toBe('const x = 1;');
  });

  it('drops unsafe link protocols and flattens GFM tables to text', () => {
    const doc = markdownToTiptap('[bad](javascript:alert(1)) [good](https://docspace.demo)\n\n| A | B |\n| - | - |\n| 1 | 2 |');
    const blocks = doc.content ?? [];
    const linkNodes = blocks[0]?.content ?? [];
    expect(linkNodes.find((n) => n.text === 'bad')?.marks).toBeUndefined();
    expect(linkNodes.find((n) => n.text === 'good')?.marks?.[0]?.attrs?.href).toBe('https://docspace.demo');
    expect(blocks[1]).toMatchObject({ type: 'paragraph', content: [{ text: 'A · B' }] });
  });

  it('validates extension, MIME type, size, emptiness and encoding', () => {
    const cases: Array<[Parameters<typeof parseImportFile>[0], RegExp]> = [
      [fileOf('notes.pdf', 'application/pdf', 'hello'), /unsupported file type/i],
      [fileOf('noextension', 'text/plain', 'hello'), /unsupported file type/i],
      [fileOf('image.md', 'image/png', '# hi'), /does not match/i],
      [fileOf('empty.txt', 'text/plain', ''), /empty/i],
      [fileOf('blank.md', 'text/markdown', '   \n\n '), /no text/i],
      [{ name: 'huge.txt', mimeType: 'text/plain', bytes: new Uint8Array(MAX_IMPORT_BYTES + 1).fill(65) }, /larger than 1 MB/i],
      [{ name: 'binary.txt', mimeType: 'text/plain', bytes: new Uint8Array([0xff, 0xfe, 0xfd]) }, /valid UTF-8/i],
    ];

    for (const [input, pattern] of cases) {
      try {
        parseImportFile(input);
        throw new Error(`Expected ${input.name} to be rejected`);
      } catch (error) {
        expect(error).toBeInstanceOf(AppError);
        expect((error as AppError).code).toBe('BAD_REQUEST');
        expect((error as AppError).message).toMatch(pattern);
      }
    }
  });

  it('accepts .md files that browsers report as text/plain or octet-stream', () => {
    expect(parseImportFile(fileOf('notes.md', 'text/plain', '# Hi')).format).toBe('md');
    expect(parseImportFile(fileOf('notes.md', 'application/octet-stream', '# Hi')).format).toBe('md');
    expect(parseImportFile(fileOf('todo.txt', 'text/plain', 'Buy milk')).title).toBe('todo');
  });

  it('imports a Markdown file into a new persisted, editable document', async () => {
    const user = await createTestUser('Alex');
    const bytes = encoder.encode('# Imported guide\n\nSome **bold** text.\n\n- one\n- two');

    const summary = await importDocument(user.id, {
      name: 'Imported guide.md',
      mimeType: 'text/markdown',
      bytes,
    });
    expect(summary).toMatchObject({ title: 'Imported guide', role: 'OWNER' });
    expect(summary.excerpt).toContain('Imported guide');

    const detail = await getDocumentDetail(user.id, summary.id);
    const blocks = (detail.content as { content: Node[] }).content;
    expect(blocks[0]).toMatchObject({ type: 'heading', attrs: { level: 1 } });
    expect(blocks[2]).toMatchObject({ type: 'bulletList' });

    // It is a normal document: listed, renameable and editable.
    expect((await listOwnedDocuments(user.id, 'imported')).map((d) => d.id)).toEqual([summary.id]);
    const { updateDocument } = await import('@/lib/services/documents');
    await expect(
      updateDocument(user.id, summary.id, { title: 'Imported guide (edited)' }),
    ).resolves.toMatchObject({ title: 'Imported guide (edited)' });
  });

  it('does not create a document when the file is rejected', async () => {
    const user = await createTestUser('Sara');
    await createDocument(user.id, { title: 'Existing' });
    await expectAppError(
      importDocument(user.id, { name: 'bad.docx', mimeType: 'application/msword', bytes: encoder.encode('x') }),
      'BAD_REQUEST',
    );
    expect(await prisma.document.count({ where: { ownerId: user.id } })).toBe(1);
  });
});
