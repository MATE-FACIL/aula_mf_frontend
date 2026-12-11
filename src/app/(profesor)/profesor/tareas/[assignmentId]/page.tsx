import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PageHeader, PageSkeleton } from '@/components/ui/primitives';
import { isUuid } from '@/features/admin/validation';
import { AssignmentForm } from '@/features/assignments/components/assignment-form';
import { SubmissionsTable } from '@/features/assignments/components/teacher-assignments';
import { requireSession } from '@/server/auth/dal';
import { services } from '@/services';

export const metadata: Metadata = { title: 'Tarea' };

type Props = PageProps<'/profesor/tareas/[assignmentId]'>;

export default function TeacherAssignmentPage({ params, searchParams }: Props) {
  return (
    <div className="page">
      <Suspense fallback={<PageSkeleton />}>
        <TeacherAssignment params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function TeacherAssignment({ params, searchParams }: Pick<Props, 'params' | 'searchParams'>) {
  const [ctx, { assignmentId }, query] = await Promise.all([requireSession('teacher'), params, searchParams]);
  if (!isUuid(assignmentId)) notFound();
  // Una sola petición trae la tarea, sus conteos y el estado de cada alumno del grupo.
  const data = await services.assignments.listSubmissions(ctx, assignmentId);
  if (!data) notFound();
  const { assignment } = data;

  // Al guardar, la clave cambia y el formulario se monta de nuevo con lo guardado.
  return (
    <>
      <Link className="link" href={`/profesor/grupos/${assignment.offeringId}`}>← Tareas del grupo</Link>
      <PageHeader title={assignment.title} description={assignment.isPublished ? 'Publicada' : 'Borrador: los alumnos todavía no la ven'} />
      {query.creada !== undefined && <p role="status" className="card">Tarea creada. Publícala cuando esté lista para que los alumnos la vean.</p>}
      <SubmissionsTable data={data} />
      <section className="section" aria-labelledby="edit-title">
        <h2 id="edit-title">Editar la tarea</h2>
        <AssignmentForm key={JSON.stringify(assignment)} offeringId={assignment.offeringId} assignment={assignment} defaultDue="" />
      </section>
    </>
  );
}
