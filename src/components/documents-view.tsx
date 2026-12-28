'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  FilePlus2,
  FileText,
  FolderOpen,
  Loader2,
  Plus,
  SearchX,
  Upload,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DocumentCard } from '@/components/document-card';
import {
  createDocumentAction,
  deleteDocumentAction,
  importDocumentAction,
  renameDocumentAction,
} from '@/app/actions/documents';
import type { DocumentSummary } from '@/lib/services/documents';
import { MAX_IMPORT_BYTES } from '@/lib/import/limits';

export type DashboardView = 'owned' | 'shared' | 'recent';

const COPY: Record<DashboardView, { title: string; subtitle: string }> = {
  owned: {
    title: 'My Documents',
    subtitle: 'Documents you own. Open one to edit, or start something new.',
  },
  shared: {
    title: 'Shared with me',
    subtitle: 'Documents that other people have shared with you.',
  },
  recent: {
    title: 'Recent documents',
    subtitle: 'Everything you can open, sorted by the last change.',
  },
};

interface DocumentsViewProps {
  view: DashboardView;
  documents: DocumentSummary[];
  query: string;
  currentUser: { id: string; name: string; email: string };
}

export function DocumentsView({ view, documents, query, currentUser }: DocumentsViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());
  const [renamed, setRenamed] = useState<Record<string, string>>({});

  const [renameTarget, setRenameTarget] = useState<DocumentSummary | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [renamePending, setRenamePending] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<DocumentSummary | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  const copy = COPY[view];
  const visible = documents
    .filter((doc) => !removedIds.has(doc.id))
    .map((doc) => (renamed[doc.id] ? { ...doc, title: renamed[doc.id] as string } : doc));

  async function handleCreate() {
    if (creating) return;
    setCreating(true);
    const result = await createDocumentAction();
    if (!result.ok) {
      setCreating(false);
      toast.error(result.error.message);
      return;
    }
    toast.success('New document created');
    router.push(`/documents/${result.data.id}`);
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    // Fast client-side checks for immediate feedback. The server validates again.
    if (!/\.(txt|md)$/i.test(file.name)) {
      toast.error('Unsupported file type. Import a .txt or .md file.');
      return;
    }
    if (file.size === 0) {
      toast.error('This file is empty. Choose a file with some content.');
      return;
    }
    if (file.size > MAX_IMPORT_BYTES) {
      toast.error('This file is larger than 1 MB. Choose a smaller file.');
      return;
    }

    setImporting(true);
    const formData = new FormData();
    formData.set('file', file);
    const result = await importDocumentAction(formData);
    setImporting(false);

    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }
    toast.success(`Imported “${result.data.title}”`);
    router.push(`/documents/${result.data.id}`);
  }

  function openRename(doc: DocumentSummary) {
    setRenameTarget(doc);
    setRenameValue(doc.title);
    setRenameError(null);
  }

  async function submitRename(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!renameTarget || renamePending) return;
    setRenamePending(true);
    setRenameError(null);
    const result = await renameDocumentAction({ documentId: renameTarget.id, title: renameValue });
    setRenamePending(false);
    if (!result.ok) {
      setRenameError(result.error.fieldErrors?.title?.[0] ?? result.error.message);
      return;
    }
    setRenamed((current) => ({ ...current, [renameTarget.id]: result.data.title }));
    setRenameTarget(null);
    toast.success('Document renamed');
    router.refresh();
  }

  function openDelete(doc: DocumentSummary) {
    setDeleteTarget(doc);
    setDeleteError(null);
  }

  async function confirmDelete() {
    if (!deleteTarget || deletePending) return;
    setDeletePending(true);
    setDeleteError(null);
    const result = await deleteDocumentAction(deleteTarget.id);
    setDeletePending(false);
    if (!result.ok) {
      setDeleteError(result.error.message);
      return;
    }
    setRemovedIds((current) => new Set(current).add(deleteTarget.id));
    setDeleteTarget(null);
    toast.success('Document deleted');
    router.refresh();
  }

  function clearSearch() {
    router.replace(pathname, { scroll: false });
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[1.65rem] font-semibold tracking-[-0.025em] text-foreground">
            {copy.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,text/plain,text/markdown"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => void handleFileChange(event)}
          />
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
            title="Import a .txt or .md file (max 1 MB)"
          >
            {importing ? <Loader2 className="animate-spin" /> : <Upload />}
            {importing ? 'Importing…' : 'Import file'}
          </Button>
          <Button onClick={() => void handleCreate()} disabled={creating}>
            {creating ? <Loader2 className="animate-spin" /> : <Plus />}
            New document
          </Button>
        </div>
      </div>

      {query ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-4 py-2.5 text-sm shadow-card">
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">{visible.length}</span>{' '}
            {visible.length === 1 ? 'result' : 'results'} for{' '}
            <span className="font-medium text-foreground">“{query}”</span>
            {view === 'owned' ? ' in My Documents' : view === 'shared' ? ' in Shared with me' : ''}
          </p>
          <button
            type="button"
            onClick={clearSearch}
            className="text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            Clear search
          </button>
        </div>
      ) : null}

      {visible.length === 0 ? (
        <EmptyState
          view={view}
          query={query}
          onClearSearch={clearSearch}
          onCreate={() => void handleCreate()}
          onImport={() => fileInputRef.current?.click()}
          creating={creating}
          importing={importing}
        />
      ) : (
        <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((doc) => (
            <DocumentCard
              key={doc.id}
              document={doc}
              currentUserId={currentUser.id}
              showOwner={view !== 'owned'}
              onRename={openRename}
              onDelete={openDelete}
            />
          ))}
        </div>
      )}

      <p className="mt-8 flex items-center gap-2 text-xs text-muted-foreground">
        <Upload className="h-3.5 w-3.5" />
        Import supports .txt and .md files up to 1 MB. Markdown headings, lists and emphasis are kept.
      </p>

      {/* Rename dialog */}
      <Dialog open={renameTarget !== null} onOpenChange={(open) => !open && setRenameTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename document</DialogTitle>
            <DialogDescription>Give this document a clear, short title.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitRename} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="rename-title" className="text-sm font-medium text-foreground">
                Title
              </label>
              <Input
                id="rename-title"
                value={renameValue}
                onChange={(event) => setRenameValue(event.target.value)}
                maxLength={120}
                autoFocus
                aria-invalid={Boolean(renameError)}
                aria-describedby={renameError ? 'rename-error' : undefined}
              />
              {renameError ? (
                <p id="rename-error" role="alert" className="text-sm text-destructive">
                  {renameError}
                </p>
              ) : null}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setRenameTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={renamePending}>
                {renamePending ? <Loader2 className="animate-spin" /> : null}
                Save name
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete dialog */}
      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{deleteTarget?.title}”?</DialogTitle>
            <DialogDescription>
              This permanently deletes the document and removes access for all collaborators. This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {deleteError ? (
            <p role="alert" className="text-sm text-destructive">
              {deleteError}
            </p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void confirmDelete()} disabled={deletePending}>
              {deletePending ? <Loader2 className="animate-spin" /> : null}
              Delete document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EmptyState({
  view,
  query,
  onClearSearch,
  onCreate,
  onImport,
  creating,
  importing,
}: {
  view: DashboardView;
  query: string;
  onClearSearch: () => void;
  onCreate: () => void;
  onImport: () => void;
  creating: boolean;
  importing: boolean;
}) {
  if (query) {
    return (
      <div className="mt-8 flex flex-col items-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-14 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-muted-foreground">
          <SearchX className="h-5 w-5" />
        </span>
        <h2 className="mt-4 text-base font-semibold text-foreground">No documents match “{query}”</h2>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Search looks at document titles. Try a shorter word, or clear the search to see everything.
        </p>
        <Button variant="outline" className="mt-5" onClick={onClearSearch}>
          Clear search
        </Button>
      </div>
    );
  }

  if (view === 'shared') {
    return (
      <div className="mt-8 flex flex-col items-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-14 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-muted-foreground">
          <Users className="h-5 w-5" />
        </span>
        <h2 className="mt-4 text-base font-semibold text-foreground">Nothing shared with you yet</h2>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          When a teammate shares a document with your email address, it appears here. You will get
          Editor or Viewer access.
        </p>
      </div>
    );
  }

  if (view === 'recent') {
    return (
      <div className="mt-8 flex flex-col items-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-14 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-muted-foreground">
          <FolderOpen className="h-5 w-5" />
        </span>
        <h2 className="mt-4 text-base font-semibold text-foreground">No documents yet</h2>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Create your first document or import a file. Recent shows every document you own or can
          open.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button onClick={onCreate} disabled={creating}>
            {creating ? <Loader2 className="animate-spin" /> : <Plus />}
            New document
          </Button>
          <Button variant="outline" onClick={onImport} disabled={importing}>
            <Upload /> Import file
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-8 flex flex-col items-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-14 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-muted-foreground">
        <FileText className="h-5 w-5" />
      </span>
      <h2 className="mt-4 text-base font-semibold text-foreground">Start your first document</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Create a blank document and write, or import a .txt or .md file to keep your existing notes.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button onClick={onCreate} disabled={creating}>
          {creating ? <Loader2 className="animate-spin" /> : <FilePlus2 />}
          New document
        </Button>
        <Button variant="outline" onClick={onImport} disabled={importing}>
          {importing ? <Loader2 className="animate-spin" /> : <Upload />}
          Import file
        </Button>
      </div>
    </div>
  );
}
