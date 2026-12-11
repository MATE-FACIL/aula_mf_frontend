import Link from 'next/link';
import { EmptyState } from '@/components/ui/primitives';
import { cn } from '@/lib/cn';
import type { StudentAssignment } from '@/types/assignments';
import { formatDue, scoreText, STUDENT_STATUS_LABEL } from '../rules';
import styles from './assignments.module.css';

// Las tareas del alumno (SCRUM-65/66): pendientes y vencidas primero (lo que el backend ya ordena por plazo), con su estado y nota.

export function AssignmentList({ items, timeZone }: { items: StudentAssignment[]; timeZone: string }) {
  if (items.length === 0) return <EmptyState>Todavía no tienes tareas. Cuando tu profesor publique una para tu grupo, aparecerá aquí.</EmptyState>;
  return (
    <ul role="list" className={styles.list}>
      {items.map((item) => (
        <li key={item.id} className="card">
          <div className={styles.row}>
            <div>
              <b>{item.title}</b>{' '}
              <span className={cn(styles.status, styles[`status_${item.status}`])}>{STUDENT_STATUS_LABEL[item.status]}</span>
              {item.isLate && <span className={styles.late}> · tardía</span>}
              <small>{item.courseTitle} · {item.offeringName}</small>
              <small>
                Plazo: {formatDue(item.dueAt, timeZone)}
                {item.score !== null && <> · Nota: <b>{scoreText(item.score)} de 20</b></>}
              </small>
            </div>
            <div className={styles.rowLinks}>
              <Link className={item.status === 'pending' || item.status === 'overdue' ? 'btn btn--sm btn--primary' : 'btn btn--sm'} href={`/tareas/${item.id}`}>
                {item.status === 'pending' || item.status === 'overdue' ? 'Entregar' : 'Ver'}
              </Link>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
