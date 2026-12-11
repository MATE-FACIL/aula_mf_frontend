'use client';

import Link from 'next/link';
import { useState } from 'react';
import { EmptyState } from '@/components/ui/primitives';
import { cn } from '@/lib/cn';
import type { Task } from '@/types/domain';
import styles from './schedule.module.css';
import { SubmissionForm } from './submission-form';

// Tareas y entregas. Las de ejemplo (modo demo) se entregan en la misma tarjeta, sin cambiar de página; las reales
// (SCRUM-65/66, con `href`) llevan a su pantalla, donde se entrega con texto, archivo o ambos y se ve la nota.

const STATUS_LABEL = { pending: 'Pendiente', submitted: 'Entregada', reviewed: 'Revisada' } as const;

export function TaskList({ initial }: { initial: Task[] }) {
  const [tasks, setTasks] = useState(initial);
  const [openId, setOpenId] = useState<string | null>(null);

  const update = (task: Task) => {
    setTasks((list) => list.map((t) => (t.id === task.id ? task : t)));
    setOpenId(null);
  };

  if (tasks.length === 0) return <EmptyState>No tienes tareas por ahora. Cuando tu profesor publique una, aparecerá aquí.</EmptyState>;

  return (
    <ul role="list" className={styles.tasks}>
      {tasks.map((t) => (
        <li key={t.id} className={cn(styles.task, styles[`task_${t.status}`])}>
          <span className={styles.taskStatus}>{STATUS_LABEL[t.status]}</span>
          <div className={styles.taskText}>
            <b>{t.title}</b>
            <small>{t.course} · {t.status === 'pending' ? `Vence: ${t.dueLabel}` : t.dueLabel}</small>
            {t.teacherComment && <p className={styles.taskComment}>💬 {t.teacherComment}</p>}
            {!t.href && openId === t.id && <SubmissionForm taskId={t.id} compact onSubmitted={update} />}
          </div>
          {/* Tarea real (SCRUM-65/66): se entrega en su propia pantalla, con archivo, versiones y nota. */}
          {t.href && <Link className="link" href={t.href}>{t.status === 'pending' ? 'Entregar' : 'Ver'}</Link>}
          {!t.href && t.status === 'pending' && (
            <button type="button" className="link" onClick={() => setOpenId(openId === t.id ? null : t.id)} aria-expanded={openId === t.id}>
              {openId === t.id ? 'Cancelar' : 'Entregar'}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
