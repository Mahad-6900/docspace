'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ChevronDown,
  Clock,
  FileText,
  Loader2,
  LogOut,
  Menu,
  Search,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Brand } from '@/components/brand';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { logoutAction } from '@/app/actions/auth';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';

interface ShellUser {
  id: string;
  name: string;
  email: string;
}

const NAV_ITEMS = [
  { href: '/dashboard', label: 'My Documents', icon: FileText },
  { href: '/dashboard/shared', label: 'Shared with me', icon: Users },
  { href: '/dashboard/recent', label: 'Recent', icon: Clock },
] as const;

export function AppShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentQuery = searchParams.get('q') ?? '';

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [query, setQuery] = useState(currentQuery);
  const [loggingOut, setLoggingOut] = useState(false);
  const lastPushedRef = useRef<string | null>(null);

  const onDashboard = pathname.startsWith('/dashboard');

  // Keep the input in sync when the URL changes from outside the input (for example "Clear search").
  useEffect(() => {
    if (lastPushedRef.current === currentQuery) {
      lastPushedRef.current = null;
      return;
    }
    setQuery(currentQuery);
  }, [currentQuery]);

  // Close the mobile drawer on navigation.
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  // Debounced search: update the URL, which re-runs the server query.
  useEffect(() => {
    if (!onDashboard) return;
    const trimmed = query.trim();
    if (trimmed === currentQuery) return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (trimmed) params.set('q', trimmed);
      else params.delete('q');
      const suffix = params.toString();
      lastPushedRef.current = trimmed;
      router.replace(suffix ? `${pathname}?${suffix}` : pathname, { scroll: false });
    }, 250);
    return () => clearTimeout(timer);
  }, [query, currentQuery, onDashboard, pathname, router, searchParams]);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    const result = await logoutAction();
    if (!result.ok) {
      setLoggingOut(false);
      toast.error(result.error.message);
      return;
    }
    toast.success('You have been signed out');
    router.replace('/login');
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between px-5">
        <Brand />
        <Button
          variant="ghost"
          size="icon-sm"
          className="lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close navigation"
        >
          <X />
        </Button>
      </div>

      <nav className="mt-2 flex-1 space-y-0.5 px-3" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const active = item.href === '/dashboard' ? pathname === item.href : pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
                active
                  ? 'bg-card font-medium text-foreground shadow-card'
                  : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
              )}
            >
              <Icon className={cn('h-4 w-4', active ? 'text-primary' : 'text-muted-foreground')} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mx-4 mb-4 rounded-lg border border-border/80 bg-card/60 p-3.5">
        <p className="text-xs font-medium text-foreground">Workspace tip</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Import a <span className="font-medium text-foreground">.txt</span> or{' '}
          <span className="font-medium text-foreground">.md</span> file from the dashboard to turn
          notes into editable documents.
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-border bg-sidebar lg:block">
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-[#1f1d1a]/35 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-[17rem] animate-slide-up border-r border-border bg-sidebar shadow-pop">
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-background/85 px-3 backdrop-blur sm:gap-3 sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation"
          >
            <Menu />
          </Button>

          {onDashboard ? (
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search documents…"
                aria-label="Search documents"
                className="h-9 w-full rounded-md border border-border bg-card pl-9 pr-3 text-sm text-foreground shadow-sm placeholder:text-muted-foreground/70 focus-visible:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20"
              />
            </div>
          ) : (
            <div className="flex-1" />
          )}

          <div className="ml-auto flex items-center gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-full p-1 pr-1 sm:pr-2.5 text-left transition-colors hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  aria-label="Account menu"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                    {initials(user.name)}
                  </span>
                  <span className="hidden max-w-[10rem] truncate text-sm font-medium text-foreground sm:block">
                    {user.name}
                  </span>
                  <ChevronDown className="hidden h-3.5 w-3.5 text-muted-foreground sm:block" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="py-2">
                  <span className="block truncate text-sm font-medium text-foreground">{user.name}</span>
                  <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
                    {user.email}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void handleLogout()} disabled={loggingOut}>
                  {loggingOut ? <Loader2 className="animate-spin" /> : <LogOut />}
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
