import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageHeader, PageSkeleton } from '@/components/ui/primitives';
import { AssignmentList } from '@/features/assignments/components/student-assignments';
import { requireSession } from '@/server/auth/dal';
import { services } from '@/services';

export const metadata: Metadata = { title: 'Tareas' };

export default function AssignmentsPage() {
  return (
    <div className="page">
      <PageHeader title="Tareas" description="Las tareas de tus grupos: entrégalas con texto, un archivo o ambos, y mira tu nota." />
      <Suspense fallback={<PageSkeleton />}>
        <AssignmentsContent />
      </Suspense>
    </div>
  );
}

async function AssignmentsContent() {
  const ctx = await requireSession('student');
  const items = await services.assignments.listMine(ctx);
  return <AssignmentList items={items} timeZone={ctx.user.timeZone} />;
}
