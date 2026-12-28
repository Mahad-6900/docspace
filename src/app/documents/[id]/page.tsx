import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { AppError } from '@/lib/errors';
import { getDocumentDetail } from '@/lib/services/documents';
import { listOtherUsers } from '@/lib/services/sharing';
import { DocumentEditor } from '@/components/editor/document-editor';
import { AccessDenied } from '@/components/access-denied';
import { safeTitle } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return { title: 'Document' };
  try {
    const detail = await getDocumentDetail(user.id, id);
    return { title: safeTitle(detail.title) };
  } catch {
    return { title: 'Document' };
  }
}

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/documents/${id}`)}`);
  }

  let detail;
  try {
    detail = await getDocumentDetail(user.id, id);
  } catch (error) {
    if (error instanceof AppError) {
      if (error.code === 'FORBIDDEN') return <AccessDenied />;
      if (error.code === 'NOT_FOUND' || error.code === 'VALIDATION') notFound();
      if (error.code === 'UNAUTHORIZED') {
        redirect(`/login?next=${encodeURIComponent(`/documents/${id}`)}`);
      }
    }
    throw error;
  }

  // Only owners need the list of people they can invite.
  const suggestedUsers = detail.role === 'OWNER' ? await listOtherUsers(user.id) : [];

  return <DocumentEditor user={user} document={detail} suggestedUsers={suggestedUsers} />;
}
