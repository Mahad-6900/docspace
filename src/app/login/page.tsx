import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { DEMO_ACCOUNTS } from '@/lib/demo';
import { LoginForm } from '@/components/login-form';

export const metadata: Metadata = { title: 'Sign in' };
export const dynamic = 'force-dynamic';

/** Only allow internal redirects after sign-in. */
function safeNext(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/dashboard';
  return raw;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');

  const params = await searchParams;
  return (
    <LoginForm
      next={safeNext(params.next)}
      demoAccounts={DEMO_ACCOUNTS.map(({ name, email, role }) => ({ name, email, role }))}
    />
  );
}
