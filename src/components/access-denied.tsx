import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Brand } from '@/components/brand';

/** Shown when a signed-in user opens a document they do not own or collaborate on. */
export function AccessDenied() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/70">
        <div className="mx-auto flex h-14 max-w-5xl items-center px-4 sm:px-6">
          <Brand />
        </div>
      </header>
      <main className="flex items-center justify-center px-4 py-20">
        <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-card">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <ShieldAlert className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-lg font-semibold tracking-[-0.01em] text-foreground">
            You do not have access to this document
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            This document is private, or your access was removed. Ask the owner to share it with{' '}
            <span className="font-medium text-foreground">your account email</span>.
          </p>
          <Button asChild className="mt-6">
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
