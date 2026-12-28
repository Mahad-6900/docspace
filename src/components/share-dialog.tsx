'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy, Crown, Eye, Link2, Loader2, PenLine, UserPlus, X } from 'lucide-react';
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
import { removeShareAction, shareDocumentAction, updateShareAction } from '@/app/actions/sharing';
import type { AccessRole, Collaborator } from '@/lib/services/documents';
import type { Permission } from '@/lib/validation';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  documentTitle: string;
  role: AccessRole;
  currentUser: { id: string; name: string; email: string };
  collaborators: Collaborator[];
  suggestedUsers: Array<{ id: string; name: string; email: string }>;
}

function PermissionSwitch({
  value,
  disabled,
  onChange,
}: {
  value: Permission;
  disabled?: boolean;
  onChange: (permission: Permission) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Permission"
      className="inline-flex shrink-0 rounded-md border border-border bg-background p-0.5"
    >
      {(['EDITOR', 'VIEWER'] as const).map((option) => {
        const active = value === option;
        return (
          <button
            key={option}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={() => !active && onChange(option)}
            className={cn(
              'rounded-[5px] px-2 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-50',
              active
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {option === 'EDITOR' ? 'Editor' : 'Viewer'}
          </button>
        );
      })}
    </div>
  );
}

export function ShareDialog({
  open,
  onOpenChange,
  documentId,
  documentTitle,
  role,
  currentUser,
  collaborators: initialCollaborators,
  suggestedUsers,
}: ShareDialogProps) {
  const router = useRouter();
  const isOwner = role === 'OWNER';

  const [collaborators, setCollaborators] = useState<Collaborator[]>(initialCollaborators);
  const [email, setEmail] = useState('');
  const [permission, setPermission] = useState<Permission>('EDITOR');
  const [addError, setAddError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState('');

  // Reset local state only when the dialog opens. A late router refresh must not
  // wipe an email the user is typing or an error message they are reading.
  const latestCollaboratorsRef = useRef(initialCollaborators);
  latestCollaboratorsRef.current = initialCollaborators;
  useEffect(() => {
    if (!open) return;
    setCollaborators(latestCollaboratorsRef.current);
    setAddError(null);
    setEmail('');
    setPermission('EDITOR');
    setLink(`${window.location.origin}/documents/${documentId}`);
  }, [open, documentId]);

  const memberIds = useMemo(() => new Set(collaborators.map((item) => item.userId)), [collaborators]);
  const suggestions = suggestedUsers.filter((user) => !memberIds.has(user.id));

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (adding || !isOwner) return;
    setAddError(null);
    setAdding(true);
    const result = await shareDocumentAction({ documentId, email, permission });
    setAdding(false);
    if (!result.ok) {
      setAddError(result.error.fieldErrors?.email?.[0] ?? result.error.message);
      return;
    }
    setCollaborators((current) => [...current, result.data]);
    setEmail('');
    toast.success(`Shared with ${result.data.name}`);
    router.refresh();
  }

  async function handlePermissionChange(target: Collaborator, next: Permission) {
    if (busyUserId) return;
    setBusyUserId(target.userId);
    const result = await updateShareAction({ documentId, userId: target.userId, permission: next });
    setBusyUserId(null);
    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }
    setCollaborators((current) =>
      current.map((item) => (item.userId === target.userId ? result.data : item)),
    );
    toast.success(
      `${target.name} can ${next === 'EDITOR' ? 'now edit' : 'now only view'} this document`,
    );
    router.refresh();
  }

  async function handleRemove(target: Collaborator) {
    if (busyUserId) return;
    setBusyUserId(target.userId);
    const result = await removeShareAction({ documentId, userId: target.userId });
    setBusyUserId(null);
    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }
    setCollaborators((current) => current.filter((item) => item.userId !== target.userId));
    toast.success(`Removed access for ${target.name}`);
    router.refresh();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success('Link copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy automatically. Select the link and copy it.');
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Share “{documentTitle}”</DialogTitle>
          <DialogDescription>
            {isOwner
              ? 'Invite a registered DocSpace member by email and choose what they can do.'
              : 'People with access to this document. Only the owner can change access.'}
          </DialogDescription>
        </DialogHeader>

        {/* Copy link */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              readOnly
              value={link}
              aria-label="Document link"
              className="bg-background pl-9 text-xs text-muted-foreground"
            />
          </div>
          <Button variant="outline" onClick={() => void copyLink()} aria-label="Copy link">
            {copied ? <Check className="text-emerald-600" /> : <Copy />}
            {copied ? 'Copied' : 'Copy link'}
          </Button>
        </div>
        <p className="-mt-1.5 text-xs text-muted-foreground">
          Only people listed below can open this link. Others see an access-denied message.
        </p>

        {/* Invite form (owner only) */}
        {isOwner ? (
          <form onSubmit={handleAdd} className="rounded-lg border border-border bg-background/60 p-3.5" noValidate>
            <label htmlFor="share-email" className="text-sm font-medium text-foreground">
              Add a person
            </label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <Input
                id="share-email"
                type="email"
                list="share-suggestions"
                placeholder="teammate@docspace.demo"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (addError) setAddError(null);
                }}
                aria-invalid={Boolean(addError)}
                aria-describedby={addError ? 'share-error' : 'share-hint'}
                className="flex-1 bg-card"
                autoComplete="off"
              />
              <datalist id="share-suggestions">
                {suggestions.map((user) => (
                  <option key={user.id} value={user.email}>
                    {user.name}
                  </option>
                ))}
              </datalist>
              <div className="flex gap-2">
                <PermissionSwitch value={permission} onChange={setPermission} />
                <Button type="submit" disabled={adding || email.trim().length === 0}>
                  {adding ? <Loader2 className="animate-spin" /> : <UserPlus />}
                  Invite
                </Button>
              </div>
            </div>
            {addError ? (
              <p id="share-error" role="alert" className="mt-2 text-sm text-destructive">
                {addError}
              </p>
            ) : (
              <p id="share-hint" className="mt-2 text-xs text-muted-foreground">
                Try{' '}
                {suggestions.length > 0 ? (
                  suggestions.slice(0, 3).map((user, index) => (
                    <span key={user.id}>
                      {index > 0 ? ', ' : ''}
                      <button
                        type="button"
                        className="font-medium text-primary underline-offset-2 hover:underline"
                        onClick={() => setEmail(user.email)}
                      >
                        {user.email}
                      </button>
                    </span>
                  ))
                ) : (
                  'another registered member’s email'
                )}
              </p>
            )}
          </form>
        ) : null}

        {/* People with access */}
        <div>
          <h3 className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
            People with access
          </h3>
          <ul className="mt-2 divide-y divide-border/70 rounded-lg border border-border bg-card">
            {collaborators.map((person) => {
              const isSelf = person.userId === currentUser.id;
              const busy = busyUserId === person.userId;
              return (
                <li key={person.userId} className="flex flex-wrap items-center gap-3 px-3.5 py-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                    {initials(person.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {person.name}
                      {isSelf ? <span className="ml-1.5 font-normal text-muted-foreground">(you)</span> : null}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{person.email}</p>
                  </div>

                  {person.permission === 'OWNER' ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">
                      <Crown className="h-3 w-3" /> Owner
                    </span>
                  ) : isOwner ? (
                    <div className="flex items-center gap-1.5">
                      <PermissionSwitch
                        value={person.permission as Permission}
                        disabled={busy}
                        onChange={(next) => void handlePermissionChange(person, next)}
                      />
                      <button
                        type="button"
                        onClick={() => void handleRemove(person)}
                        disabled={busy}
                        aria-label={`Remove ${person.name}`}
                        title="Remove access"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-50"
                      >
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
                      </button>
                    </div>
                  ) : (
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
                        person.permission === 'EDITOR'
                          ? 'bg-accent text-accent-foreground'
                          : 'bg-secondary text-secondary-foreground',
                      )}
                    >
                      {person.permission === 'EDITOR' ? (
                        <>
                          <PenLine className="h-3 w-3" /> Editor
                        </>
                      ) : (
                        <>
                          <Eye className="h-3 w-3" /> Viewer
                        </>
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        <DialogFooter className="items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-muted-foreground sm:max-w-[60%]">
            <span className="font-medium text-foreground">Editors</span> can change the document.{' '}
            <span className="font-medium text-foreground">Viewers</span> can read it but cannot make
            changes.
          </p>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
