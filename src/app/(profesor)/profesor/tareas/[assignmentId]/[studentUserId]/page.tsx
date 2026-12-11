import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PageHeader, PageSkeleton } from '@/components/ui/primitives';
import { isUuid } from '@/features/admin/validation';
import { GradeForm } from '@/features/assignments/components/grade-form';
import { SubmissionView, VersionHistory } from '@/features/assignments/components/submission-view';
import { ASSIGNMENT_TIME_ZONE } from '@/features/assignments/rules';
import { requireSession } from '@/server/auth/dal';
import { services } from '@/services';

export const metadata: Metadata = { title: 'Entrega' };

type Props = PageProps<'/profesor/tareas/[assignmentId]/[studentUserId]'>;

export default function SubmissionPage({ params }: Props) {
  return (
    <div className="page">
      <Suspense fallback={<PageSkeleton />}>
        <Submission params={params} />
      </Suspense>
    </div>
  );
}

async function Submission({ params }: Pick<Props, 'params'>) {
  const [ctx, { assignmentId, studentUserId }] = await Promise.all([requireSession('teacher'), params]);
  if (!isUuid(assignmentId) || !isUuid(studentUserId)) notFound();
  // La entrega con todas sus versiones y los enlaces firmados de sus archivos, en una sola petición.
  const detail = await services.assignments.getSubmission(ctx, assignmentId, studentUserId);
  if (!detail) notFound();
  const { submission } = detail;

  return (
    <>
      <Link className="link" href={`/profesor/tareas/${assignmentId}`}>← Entregas de la tarea</Link>
      <PageHeader title={detail.fullName} description={submission.isLate ? 'Entrega tardía' : 'Entrega a tiempo'} />
      <SubmissionView submission={submission} timeZone={ASSIGNMENT_TIME_ZONE} title="Entrega actual" />
      <VersionHistory versions={detail.versions} timeZone={ASSIGNMENT_TIME_ZONE} />
      <GradeForm key={`${submission.score}-${submission.gradedAt}`} assignmentId={assignmentId} studentUserId={studentUserId}
        score={submission.score} feedback={submission.feedback} />
    </>
  );
}
