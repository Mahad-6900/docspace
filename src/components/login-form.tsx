'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { Brand } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { demoLoginAction, loginAction } from '@/app/actions/auth';
import { DEMO_PASSWORD } from '@/lib/demo';

interface DemoAccount {
  name: string;
  email: string;
  role: string;
}

export function LoginForm({ next, demoAccounts }: { next: string; demoAccounts: DemoAccount[] }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<'form' | string | null>(null);

  const go = () => {
    // Replace so Back does not return to the sign-in screen. The target pages are
    // dynamic and fetch fresh data with the new session cookie.
    router.replace(next);
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setPending('form');
    const result = await loginAction({ email, password });
    if (result.ok) {
      toast.success('Welcome back to DocSpace');
      go();
      return;
    }
    setPending(null);
    setError(result.error.message);
  }

  async function handleDemoLogin(accountEmail: string) {
    if (pending) return;
    setError(null);
    setPending(accountEmail);
    const result = await demoLoginAction(accountEmail);
    if (result.ok) {
      const account = demoAccounts.find((item) => item.email === accountEmail);
      toast.success(`Signed in as ${account?.name ?? accountEmail}`);
      go();
      return;
    }
    setPending(null);
    setError(result.error.message);
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-12 lg:flex">
        <Brand href="/login" />
        <div className="max-w-md">
          <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-primary">
            Collaborative documents
          </p>
          <h1 className="mt-4 font-serif text-[2.75rem] leading-[1.12] tracking-[-0.02em] text-foreground">
            A calm place for your team to write, plan and share.
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-muted-foreground">
            DocSpace keeps documents simple. Rich text that saves as you type, file import that
            keeps your formatting, and sharing with clear permissions.
          </p>
          <ul className="mt-8 space-y-2.5 text-sm text-muted-foreground">
            {[
              'Automatic saving with visible status',
              'Import .txt and Markdown files',
              'Editor and viewer permissions, enforced on the server',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted-foreground">DocSpace · Built for small professional teams</p>
      </section>

      {/* Sign-in panel */}
      <section className="flex flex-col items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 lg:hidden">
            <Brand href="/login" />
          </div>

          <h2 className="text-[1.65rem] font-semibold tracking-[-0.02em] text-foreground">
            Sign in to DocSpace
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Use a demo account below, or enter your email and password.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-sm font-medium text-foreground">
                Email
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@docspace.demo"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(error)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="password" className="text-sm font-medium text-foreground">
                Password
              </label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={Boolean(error)}
                required
              />
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </p>
            ) : null}

            <Button type="submit" className="w-full" disabled={pending !== null}>
              {pending === 'form' ? (
                <>
                  <Loader2 className="animate-spin" /> Signing in…
                </>
              ) : (
                <>
                  Sign in <ArrowRight />
                </>
              )}
            </Button>
          </form>

          <div className="mt-8">
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-border" />
              <span className="text-xs font-medium uppercase tracking-[0.1em] text-muted-foreground">
                Demo accounts
              </span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <div className="mt-4 space-y-2">
              {demoAccounts.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => handleDemoLogin(account.email)}
                  disabled={pending !== null}
                  className="group flex w-full items-center gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5 text-left shadow-card transition-colors hover:border-primary/35 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-foreground">
                    {account.name
                      .split(' ')
                      .map((part) => part[0])
                      .join('')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-foreground">{account.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {account.email} · {account.role}
                    </span>
                  </span>
                  {pending === account.email ? (
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  ) : (
                    <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                  )}
                </button>
              ))}
            </div>

            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                All demo accounts use the password{' '}
                <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[11px] text-foreground">
                  {DEMO_PASSWORD}
                </code>
                . Sessions use a secure, httpOnly cookie.
              </span>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
