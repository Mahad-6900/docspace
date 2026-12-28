'use client';

import type { Editor } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Pilcrow,
  Redo2,
  RemoveFormatting,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ToolbarButtonProps {
  label: string;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

function ToolbarButton({ label, shortcut, active, disabled, onClick, children }: ToolbarButtonProps) {
  const title = shortcut ? `${label} (${shortcut})` : label;
  return (
    <button
      type="button"
      title={title}
      aria-label={label}
      aria-pressed={active ?? undefined}
      disabled={disabled}
      // Keep focus in the editor so shortcuts and selection stay put.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={cn(
        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-foreground/80 transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-35',
        active && 'bg-accent text-accent-foreground hover:bg-accent hover:text-accent-foreground',
      )}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden="true" />;
}

export function EditorToolbar({ editor, disabled }: { editor: Editor | null; disabled?: boolean }) {
  if (!editor) {
    return (
      <div className="border-b border-border bg-card">
        <div className="mx-auto flex h-11 max-w-5xl items-center gap-1 px-3 sm:px-6" aria-hidden="true">
          {Array.from({ length: 9 }).map((_, index) => (
            <span key={index} className="h-7 w-7 animate-pulse rounded-md bg-secondary" />
          ))}
        </div>
      </div>
    );
  }

  const isDisabled = Boolean(disabled) || !editor.isEditable;
  const chain = () => editor.chain().focus();

  return (
    <div className="border-b border-border bg-card/95 backdrop-blur">
      <div
        role="toolbar"
        aria-label="Formatting"
        aria-controls="document-editor"
        className="mx-auto flex h-11 max-w-5xl items-center gap-0.5 overflow-x-auto px-3 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden"
      >
        <ToolbarButton
          label="Undo"
          shortcut="Ctrl+Z"
          disabled={isDisabled || !editor.can().undo()}
          onClick={() => chain().undo().run()}
        >
          <Undo2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Redo"
          shortcut="Ctrl+Shift+Z"
          disabled={isDisabled || !editor.can().redo()}
          onClick={() => chain().redo().run()}
        >
          <Redo2 className="h-4 w-4" />
        </ToolbarButton>

        <Divider />

        <ToolbarButton
          label="Paragraph"
          shortcut="Ctrl+Alt+0"
          active={editor.isActive('paragraph')}
          disabled={isDisabled}
          onClick={() => chain().setParagraph().run()}
        >
          <Pilcrow className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Heading 1"
          shortcut="Ctrl+Alt+1"
          active={editor.isActive('heading', { level: 1 })}
          disabled={isDisabled}
          onClick={() => chain().toggleHeading({ level: 1 }).run()}
        >
          <Heading1 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Heading 2"
          shortcut="Ctrl+Alt+2"
          active={editor.isActive('heading', { level: 2 })}
          disabled={isDisabled}
          onClick={() => chain().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Heading 3"
          shortcut="Ctrl+Alt+3"
          active={editor.isActive('heading', { level: 3 })}
          disabled={isDisabled}
          onClick={() => chain().toggleHeading({ level: 3 }).run()}
        >
          <Heading3 className="h-4 w-4" />
        </ToolbarButton>

        <Divider />

        <ToolbarButton
          label="Bold"
          shortcut="Ctrl+B"
          active={editor.isActive('bold')}
          disabled={isDisabled}
          onClick={() => chain().toggleBold().run()}
        >
          <Bold className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Italic"
          shortcut="Ctrl+I"
          active={editor.isActive('italic')}
          disabled={isDisabled}
          onClick={() => chain().toggleItalic().run()}
        >
          <Italic className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Underline"
          shortcut="Ctrl+U"
          active={editor.isActive('underline')}
          disabled={isDisabled}
          onClick={() => chain().toggleUnderline().run()}
        >
          <UnderlineIcon className="h-4 w-4" />
        </ToolbarButton>

        <Divider />

        <ToolbarButton
          label="Bullet list"
          shortcut="Ctrl+Shift+8"
          active={editor.isActive('bulletList')}
          disabled={isDisabled}
          onClick={() => chain().toggleBulletList().run()}
        >
          <List className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Numbered list"
          shortcut="Ctrl+Shift+7"
          active={editor.isActive('orderedList')}
          disabled={isDisabled}
          onClick={() => chain().toggleOrderedList().run()}
        >
          <ListOrdered className="h-4 w-4" />
        </ToolbarButton>

        <Divider />

        <ToolbarButton
          label="Align left"
          active={editor.isActive({ textAlign: 'left' })}
          disabled={isDisabled}
          onClick={() => chain().setTextAlign('left').run()}
        >
          <AlignLeft className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Align center"
          active={editor.isActive({ textAlign: 'center' })}
          disabled={isDisabled}
          onClick={() => chain().setTextAlign('center').run()}
        >
          <AlignCenter className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Align right"
          active={editor.isActive({ textAlign: 'right' })}
          disabled={isDisabled}
          onClick={() => chain().setTextAlign('right').run()}
        >
          <AlignRight className="h-4 w-4" />
        </ToolbarButton>

        <Divider />

        <ToolbarButton
          label="Clear formatting"
          disabled={isDisabled}
          onClick={() => chain().unsetAllMarks().clearNodes().run()}
        >
          <RemoveFormatting className="h-4 w-4" />
        </ToolbarButton>
      </div>
    </div>
  );
}
