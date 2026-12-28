import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { listOwnedDocuments } from '@/lib/services/documents';
import { DocumentsView } from '@/components/documents-view';

export const metadata: Metadata = { title: 'My Documents' };

function readQuery(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? '').trim().slice(0, 100);
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const query = readQuery((await searchParams).q);
  const documents = await listOwnedDocuments(user.id, query);
  return <DocumentsView view="owned" documents={documents} query={query} currentUser={user} />;
}
