import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PageHeader, PageSkeleton } from '@/components/ui/primitives';
import { isUuid } from '@/features/admin/validation';
import { AssignmentForm } from '@/features/assignments/components/assignment-form';
import { toLocalInput } from '@/features/evaluations/rules';
import { requireSession } from '@/server/auth/dal';
import { services } from '@/services';

export const metadata: Metadata = { title: 'Nueva tarea' };

type Props = PageProps<'/profesor/grupos/[offeringId]/tareas/nueva'>;

const WEEK_MS = 7 * 24 * 3_600_000;
const HOUR_MS = 3_600_000;

export default function NewAssignmentPage({ params }: Props) {
  return (
    <div className="page">
      <Suspense fallback={<PageSkeleton />}>
        <NewAssignment params={params} />
      </Suspense>
    </div>
  );
}

async function NewAssignment({ params }: Pick<Props, 'params'>) {
  const [ctx, { offeringId }] = await Promise.all([requireSession('teacher'), params]);
  if (!isUuid(offeringId)) notFound();
  const group = await services.teacher.getGroup(ctx, offeringId);
  if (!group) notFound();

  // Por defecto: una semana después, a la próxima hora en punto.
  const due = Math.ceil((ctx.requestedAt + WEEK_MS) / HOUR_MS) * HOUR_MS;
  return (
    <>
      <Link className="link" href={`/profesor/grupos/${offeringId}`}>← {group.group.offeringName}</Link>
      <PageHeader title="Nueva tarea" description={`${group.group.courseTitle} · ${group.group.offeringName}`} />
      <AssignmentForm offeringId={offeringId} defaultDue={toLocalInput(new Date(due).toISOString())} />
    </>
  );
}
