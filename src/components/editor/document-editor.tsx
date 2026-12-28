
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { EditorContent, useEditor, type Content } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import Placeholder from '@tiptap/extension-placeholder';
import Link from '@tiptap/extension-link';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Circle,
  Eye,
  Loader2,
  RefreshCw,
  Share2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EditorToolbar } from '@/components/editor/editor-toolbar';
import { ShareDialog } from '@/components/share-dialog';
import { countDocument } from '@/lib/tiptap';
import { clockTime, fullDateTime, initials, relativeTime } from '@/lib/format';
import type { DocumentDetail } from '@/lib/services/documents';
import { cn, safeTitle } from '@/lib/utils';

const EDITOR_EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    codeBlock: {},
  }),
  Underline,
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  Link.configure({
    openOnClick: false,
    autolink: true,
    protocols: ['http', 'https', 'mailto'],
    HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
  }),
  Placeholder.configure({ placeholder: 'Start writing…' }),
];

type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'error';

interface PendingPatch {
  title?: string;
  content?: unknown;
}

interface DocumentEditorProps {
  user: { id: string; name: string; email: string };
  document: DocumentDetail;
  suggestedUsers: Array<{ id: string; name: string; email: string }>;
}

export function DocumentEditor({
  user,
  document: initialDocument,
  suggestedUsers,
}: DocumentEditorProps) {
  const router = useRouter();
  const docId = initialDocument.id;
  const canEdit = initialDocument.role === 'OWNER' || initialDocument.role === 'EDITOR';

  const [title, setTitle] = useState(safeTitle(initialDocument.title));
  const [counts, setCounts] = useState(() => countDocument(initialDocument.content));
  const [shareOpen, setShareOpen] = useState(false);
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<Date>(
    () => new Date(initialDocument.updatedAt),
  );

  const statusRef = useRef<SaveStatus>('saved');
  const pendingRef = useRef<PendingPatch>({});
  const drainingRef = useRef<Promise<void> | null>(null);
  const requestSeqRef = useRef(0);
  const appliedSeqRef = useRef(0);

  const setSaveStatus = useCallback((next: SaveStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const hasPending = useCallback(
    () =>
      pendingRef.current.title !== undefined ||
      pendingRef.current.content !== undefined,
    [],
  );

  // Sends changes ONLY when the user clicks Save Changes.
  const drain = useCallback((): Promise<void> => {
    if (!canEdit) return Promise.resolve();

    if (drainingRef.current) return drainingRef.current;

    const run = (async () => {
      while (hasPending()) {
        const patch = pendingRef.current;
        pendingRef.current = {};

        const seq = ++requestSeqRef.current;
        setSaveStatus('saving');

        let updatedAt: string | null = null;

        try {
          const response = await fetch(`/api/documents/${docId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patch),
            signal: AbortSignal.timeout(20_000),
          });

          const json = (await response.json().catch(() => null)) as
            | { ok: true; data: { updatedAt: string } }
            | { ok: false; error: { message: string } }
            | null;

          if (response.ok && json?.ok) {
            updatedAt = json.data.updatedAt;
          } else {
            console.warn(
              '[docspace] save failed:',
              json && !json.ok ? json.error.message : response.status,
            );
          }
        } catch (error) {
          console.warn('[docspace] save request failed', error);
        }

        if (updatedAt === null) {
          pendingRef.current = { ...patch, ...pendingRef.current };
          setSaveStatus('error');
          break;
        }

        if (seq > appliedSeqRef.current) {
          appliedSeqRef.current = seq;
          setLastSavedAt(new Date(updatedAt));
        }

        if (!hasPending()) {
          setSaveStatus('saved');
        }
      }
    })();

    drainingRef.current = run;

    void run.finally(() => {
      if (drainingRef.current === run) {
        drainingRef.current = null;
      }
    });

    return run;
  }, [canEdit, docId, hasPending, setSaveStatus]);

  // Queue changes locally. No network request happens here.
  const scheduleSave = useCallback(
    (patch: PendingPatch) => {
      if (!canEdit) return;

      pendingRef.current = {
        ...pendingRef.current,
        ...patch,
      };

      if (statusRef.current !== 'saving') {
        setSaveStatus('unsaved');
      }
    },
    [canEdit, setSaveStatus],
  );

  const editor = useEditor(
    {
      immediatelyRender: false,
      editable: canEdit,
      extensions: EDITOR_EXTENSIONS,
      content: initialDocument.content as Content,
      editorProps: {
        attributes: {
          id: 'document-editor',
          class: 'doc-prose',
          'aria-label': 'Document content',
          spellcheck: 'true',
        },
      },
      onUpdate: ({ editor: instance }) => {
        const json = instance.getJSON();
        setCounts(countDocument(json));
        scheduleSave({ content: json });
      },
    },
    [canEdit, scheduleSave],
  );

  // Warn if the user tries to close the tab with unsaved changes.
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      const current = statusRef.current;

      if (
        hasPending() ||
        current === 'saving' ||
        current === 'unsaved' ||
        current === 'error'
      ) {
        event.preventDefault();
        event.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [hasPending]);

  // Do not silently save when navigating away.
  const goBack = useCallback(() => {
    if (hasPending()) {
      const discard = window.confirm(
        'You have unsaved changes. Leave this document without saving?',
      );

      if (!discard) return;
    }

    router.push('/dashboard');
    router.refresh();
  }, [hasPending, router]);

  function handleTitleChange(value: string) {
    setTitle(value);

    if (value.trim().length > 0) {
      scheduleSave({ title: value });
    }
  }

  function handleTitleBlur() {
    if (title.trim().length === 0) {
      const fallback = 'Untitled document';
      setTitle(fallback);
      scheduleSave({ title: fallback });
    }
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
          <Button
            variant="ghost"
            size="sm"
            onClick={goBack}
            className="-ml-1.5 gap-1.5 px-2"
          >
            <ArrowLeft />
            <span className="hidden sm:inline">Dashboard</span>
          </Button>

          <span className="hidden min-w-0 flex-1 truncate text-sm text-muted-foreground md:block">
            {safeTitle(title)}
          </span>

          <span className="flex-1 md:hidden" />

          {canEdit ? (
            <>
              <SaveIndicator
                status={status}
                lastSavedAt={lastSavedAt}
                onRetry={() => void drain()}
              />

              <Button
                size="sm"
                onClick={() => void drain()}
                disabled={!hasPending() || status === 'saving'}
                className="gap-1.5"
              >
                {status === 'saving' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  'Save Changes'
                )}
              </Button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
              <Eye className="h-3.5 w-3.5" />
              View only
            </span>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => setShareOpen(true)}
          >
            <Share2 />
            Share
          </Button>

          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
            title={`${user.name} · ${user.email}`}
            aria-label={`Signed in as ${user.name}`}
          >
            {initials(user.name)}
          </span>
        </div>
      </header>

      {/* Formatting toolbar */}
      {canEdit ? (
        <div className="sticky top-14 z-20">
          <EditorToolbar editor={editor} />
        </div>
      ) : null}

      {/* Paper */}
      <main className="mx-auto w-full max-w-[860px] px-3 pb-28 pt-5 sm:px-6 sm:pt-8">
        <div className="rounded-xl border border-border/70 bg-card px-5 py-8 shadow-paper sm:px-14 sm:py-12">
          {!canEdit ? (
            <div className="mb-6 flex items-start gap-2.5 rounded-lg border border-border bg-secondary/60 px-3.5 py-2.5 text-sm text-muted-foreground">
              <Eye className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                You have{' '}
                <span className="font-medium text-foreground">view-only</span>{' '}
                access. Ask the owner if you need to make changes.
              </span>
            </div>
          ) : null}

          <input
            type="text"
            value={title}
            onChange={(event) => handleTitleChange(event.target.value)}
            onBlur={handleTitleBlur}
            readOnly={!canEdit}
            maxLength={120}
            placeholder="Untitled document"
            aria-label="Document title"
            className="w-full bg-transparent font-sans text-[1.85rem] font-semibold leading-tight tracking-[-0.025em] text-foreground outline-none placeholder:text-muted-foreground/45 sm:text-[2.25rem]"
          />

          <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span>
              Owned by{' '}
              {initialDocument.ownerId === user.id
                ? 'you'
                : initialDocument.owner.name}
            </span>

            <span aria-hidden="true">·</span>

            <span title={fullDateTime(lastSavedAt)}>
              Last saved{' '}
              {canEdit
                ? relativeTime(lastSavedAt)
                : fullDateTime(initialDocument.updatedAt)}
            </span>
          </div>

          <div className="mt-6 border-t border-border/70 pt-6">
            <EditorContent editor={editor} className="min-h-[55vh]" />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
          <span aria-live="polite">
            {counts.words} {counts.words === 1 ? 'word' : 'words'} ·{' '}
            {counts.characters}{' '}
            {counts.characters === 1 ? 'character' : 'characters'}
          </span>

          <span>
            {canEdit
              ? 'Click Save Changes to save your edits'
              : 'Read-only view'}
          </span>
        </div>
      </main>

      <ShareDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        documentId={docId}
        documentTitle={safeTitle(title)}
        role={initialDocument.role}
        currentUser={user}
        collaborators={initialDocument.collaborators}
        suggestedUsers={suggestedUsers}
      />
    </div>
  );
}

function SaveIndicator({
  status,
  lastSavedAt,
  onRetry,
}: {
  status: SaveStatus;
  lastSavedAt: Date;
  onRetry: () => void;
}) {
  if (status === 'saving') {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Saving…
      </span>
    );
  }

  if (status === 'unsaved') {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
        role="status"
        aria-live="polite"
      >
        <Circle className="h-2.5 w-2.5 fill-current text-amber-500" />
        Unsaved changes
      </span>
    );
  }

  if (status === 'error') {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive"
        role="alert"
      >
        <AlertTriangle className="h-3.5 w-3.5" />

        <span className="hidden sm:inline">Failed to save</span>
        <span className="sm:hidden">Failed</span>

        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1 rounded-md border border-destructive/30 px-1.5 py-0.5 font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <RefreshCw className="h-3 w-3" />
          Retry
        </button>
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground',
      )}
      role="status"
      aria-live="polite"
      title={`Saved at ${fullDateTime(lastSavedAt)}`}
    >
      <Check className="h-3.5 w-3.5 text-emerald-600" />
      Saved
      <span className="hidden text-muted-foreground/80 sm:inline">
        · {clockTime(lastSavedAt)}
      </span>
    </span>
  );
}
