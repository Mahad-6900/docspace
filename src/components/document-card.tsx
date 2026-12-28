'use client';

import Link from 'next/link';
import { MoreHorizontal, Pencil, Trash2, Users, Eye, PenLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { DocumentSummary } from '@/lib/services/documents';
import { relativeTime } from '@/lib/format';

interface DocumentCardProps {
  document: DocumentSummary;
  currentUserId: string;
  showOwner: boolean;
  onRename: (document: DocumentSummary) => void;
  onDelete: (document: DocumentSummary) => void;
}

export function DocumentCard({ document: doc, currentUserId, showOwner, onRename, onDelete }: DocumentCardProps) {
  const canEdit = doc.role === 'OWNER' || doc.role === 'EDITOR';
  const canManage = doc.role === 'OWNER';
  const isOwner = doc.ownerId === currentUserId;

  return (
    <article className="group relative flex flex-col rounded-xl border border-border bg-card p-5 shadow-card transition-shadow hover:shadow-paper focus-within:shadow-paper">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-foreground">
            <Link
              href={`/documents/${doc.id}`}
              className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none"
            >
              {doc.title}
            </Link>
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            {showOwner ? <span className="truncate">by {isOwner ? 'you' : doc.ownerName}</span> : null}
            {showOwner ? <span aria-hidden="true">·</span> : null}
            <span>Edited {relativeTime(doc.updatedAt)}</span>
          </div>
        </div>

        <div className="relative z-10 -mr-1 -mt-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Actions for ${doc.title}`}
                className="text-muted-foreground opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 data-[state=open]:opacity-100"
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link href={`/documents/${doc.id}`}>
                  <PenLine /> {canEdit ? 'Open editor' : 'Open document'}
                </Link>
              </DropdownMenuItem>
              {canEdit ? (
                <DropdownMenuItem onSelect={() => onRename(doc)}>
                  <Pencil /> Rename
                </DropdownMenuItem>
              ) : null}
              {canManage ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => onDelete(doc)}
                    className="text-destructive focus:bg-destructive/10 focus:text-destructive [&_svg]:text-destructive"
                  >
                    <Trash2 /> Delete
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <p className="mt-3 line-clamp-2 min-h-[2.6rem] flex-1 font-serif text-[13.5px] leading-relaxed text-muted-foreground">
        {doc.excerpt || 'This document is empty. Open it to start writing.'}
      </p>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground">
        {doc.role === 'OWNER' ? (
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5" />
            {doc.collaboratorCount === 0
              ? 'Private'
              : `${doc.collaboratorCount} collaborator${doc.collaboratorCount === 1 ? '' : 's'}`}
          </span>
        ) : (
          <span
            className={
              doc.role === 'EDITOR'
                ? 'inline-flex items-center gap-1.5 rounded-full bg-accent px-2 py-0.5 font-medium text-accent-foreground'
                : 'inline-flex items-center gap-1.5 rounded-full bg-secondary px-2 py-0.5 font-medium text-secondary-foreground'
            }
          >
            {doc.role === 'EDITOR' ? <PenLine className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            {doc.role === 'EDITOR' ? 'Can edit' : 'View only'}
          </span>
        )}
        <span className="truncate" title={`Created ${new Date(doc.createdAt).toLocaleDateString()}`}>
          {doc.role === 'OWNER' ? '' : 'Shared with you'}
        </span>
      </div>
    </article>
  );
}
