import Link from 'next/link';
import { EmptyState, Kpi, SectionTitle } from '@/components/ui/primitives';
import admin from '@/features/admin/components/admin.module.css';
import type { TeacherAssignment, TeacherSubmissions } from '@/types/assignments';
import { ASSIGNMENT_TIME_ZONE, formatDue, scoreText, TEACHER_STATUS_LABEL } from '../rules';
import styles from './assignments.module.css';

// Pantallas de tareas del profesor (SCRUM-65/66): la lista de un grupo y las entregas de una tarea. Sin JavaScript en el navegador.
// Las horas, en la de Perú, como el horario.

export function GroupAssignments({ offeringId, assignments, now }: { offeringId: string; assignments: TeacherAssignment[]; now: number }) {
  return (
    <>
      <SectionTitle title="Tareas" action={<Link className="btn btn--sm" href={`/profesor/grupos/${offeringId}/tareas/nueva`}>Nueva tarea</Link>} />
      {assignments.length === 0 ? (
        <EmptyState>Este grupo todavía no tiene tareas. Crea la primera: los alumnos entregan texto o un archivo y tú los calificas sobre 20.</EmptyState>
      ) : (
        <ul role="list" className={styles.list}>
          {assignments.map((item) => {
            const due = new Date(item.dueAt).getTime();
            return (
              <li key={item.id} className="card">
                <div className={styles.row}>
                  <div>
                    <b>{item.title}</b>{' '}
                    <span className={styles.status}>{item.isPublished ? (due < now ? 'Plazo vencido' : 'Publicada') : 'Borrador'}</span>
                    <small>Plazo: {formatDue(item.dueAt, ASSIGNMENT_TIME_ZONE)}</small>
                    <small>
                      {item.submitted} de {item.enrolled} {item.enrolled === 1 ? 'alumno entregó' : 'alumnos entregaron'} · {item.graded} {item.graded === 1 ? 'calificada' : 'calificadas'}
                    </small>
                  </div>
                  <div className={styles.rowLinks}>
                    <Link className="btn btn--sm" href={`/profesor/tareas/${item.id}`}>Entregas</Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export function SubmissionsTable({ data }: { data: TeacherSubmissions }) {
  const { assignment, students, averageScore } = data;
  return (
    <>
      <div className="grid-3">
        <Kpi label="Entregaron" value={`${assignment.submitted} / ${assignment.enrolled}`} hint={`Plazo: ${formatDue(assignment.dueAt, ASSIGNMENT_TIME_ZONE)}`} />
        <Kpi label="Calificadas" value={`${assignment.graded} / ${assignment.submitted}`} hint={assignment.submitted === assignment.graded ? 'Todo al día' : 'Faltan por calificar'} />
        <Kpi label="Promedio" value={averageScore === null ? '—' : `${scoreText(averageScore)} / 20`} hint={averageScore === null ? 'Aún sin notas' : 'De las calificadas'} />
      </div>
      <section className="section" aria-labelledby="deliveries-title">
        <SectionTitle title={<span id="deliveries-title">Alumnos</span>} />
        {students.length === 0 ? (
          <EmptyState>Este grupo todavía no tiene alumnos con matrícula activa.</EmptyState>
        ) : (
          <div className={admin.tableWrap}>
            <table className={admin.table}>
              <thead>
                <tr><th>Alumno</th><th>Estado</th><th>Entregada</th><th>Nota</th><th>Acción</th></tr>
              </thead>
              <tbody>
                {students.map((row) => (
                  <tr key={row.studentUserId}>
                    <td data-label="Alumno"><b>{row.fullName}</b></td>
                    <td data-label="Estado">
                      {TEACHER_STATUS_LABEL[row.status]}
                      {row.isLate && <small className={styles.late}> · tardía</small>}
                    </td>
                    <td data-label="Entregada">{row.submittedAt ? formatDue(row.submittedAt, ASSIGNMENT_TIME_ZONE) : <span className={styles.muted}>—</span>}</td>
                    <td data-label="Nota">{row.score === null ? <span className={styles.muted}>—</span> : <b>{scoreText(row.score)} / 20</b>}</td>
                    <td>
                      {row.status !== 'not_submitted' && (
                        <Link className="btn btn--sm" href={`/profesor/tareas/${assignment.id}/${row.studentUserId}`}>{row.status === 'graded' ? 'Revisar' : 'Calificar'}</Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
