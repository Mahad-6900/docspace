import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { listSharedDocuments } from '@/lib/services/documents';
import { DocumentsView } from '@/components/documents-view';

export const metadata: Metadata = { title: 'Shared with me' };

function readQuery(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? '').trim().slice(0, 100);
}

export default async function SharedPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const query = readQuery((await searchParams).q);
  const documents = await listSharedDocuments(user.id, query);
  return <DocumentsView view="shared" documents={documents} query={query} currentUser={user} />;
}
