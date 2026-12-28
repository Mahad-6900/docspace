import Link from 'next/link';
import { FileQuestion } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-card">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-muted-foreground">
          <FileQuestion className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-lg font-semibold tracking-[-0.01em] text-foreground">
          Page not found
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          The page you are looking for does not exist, or the document was deleted.
        </p>
        <Button asChild className="mt-6">
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
