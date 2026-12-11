import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PageHeader, PageSkeleton } from '@/components/ui/primitives';
import { isUuid } from '@/features/admin/validation';
import { DeliveryPanel } from '@/features/assignments/components/delivery-panel';
import styles from '@/features/assignments/components/assignments.module.css';
import { formatDue, STUDENT_STATUS_LABEL } from '@/features/assignments/rules';
import { requireSession } from '@/server/auth/dal';
import { services } from '@/services';

export const metadata: Metadata = { title: 'Tarea' };

type Props = PageProps<'/tareas/[assignmentId]'>;

export default function AssignmentPage({ params }: Props) {
  return (
    <div className="page">
      <Link className="link" href="/tareas">← Mis tareas</Link>
      <Suspense fallback={<PageSkeleton />}>
        <Assignment params={params} />
      </Suspense>
    </div>
  );
}

async function Assignment({ params }: Pick<Props, 'params'>) {
  const [ctx, { assignmentId }] = await Promise.all([requireSession('student'), params]);
  if (!isUuid(assignmentId)) notFound();
  const detail = await services.assignments.getMine(ctx, assignmentId);
  if (!detail) notFound();
  const tz = ctx.user.timeZone;

  return (
    <>
      <PageHeader title={detail.title} description={`${detail.courseTitle} · ${detail.offeringName}`} />
      <section className="card" aria-label="Instrucciones">
        <p>
          <b>{STUDENT_STATUS_LABEL[detail.status]}</b> · Plazo: {formatDue(detail.dueAt, tz)}
        </p>
        {detail.instructions ? <p className={styles.instructions}>{detail.instructions}</p> : <p className={styles.hint}>Tu profesor no dejó instrucciones escritas.</p>}
      </section>
      <DeliveryPanel key={detail.submission?.version ?? 0} detail={detail} timeZone={tz} />
    </>
  );
}
