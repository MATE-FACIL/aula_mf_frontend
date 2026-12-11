'use client';

import { useActionState } from 'react';
import { useResultToast } from '@/features/admin/components/action-form';
import { ASSIGNMENT_FEEDBACK_MAX } from '@/types/assignments';
import { gradeSubmissionAction } from '../actions';
import { scoreText } from '../rules';
import styles from './assignments.module.css';

// Calificar una entrega: nota de 0 a 20 (un decimal) y un comentario opcional. El profesor puede corregirla después.

export function GradeForm({ assignmentId, studentUserId, score, feedback }: { assignmentId: string; studentUserId: string; score: number | null; feedback: string | null }) {
  const [state, formAction, saving] = useActionState(gradeSubmissionAction, {});
  useResultToast(state);

  return (
    <form action={formAction} className={`card ${styles.form}`}>
      <h2>{score === null ? 'Calificar' : 'Corregir la nota'}</h2>
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <input type="hidden" name="studentUserId" value={studentUserId} />
      <label className="label">
        Nota (de 0 a 20)
        <input className="input" name="score" inputMode="decimal" required pattern="\d{1,2}([.,]\d)?" defaultValue={score === null ? '' : scoreText(score)} placeholder="Ej.: 15,5" autoComplete="off" />
      </label>
      <label className="label">
        Comentario para el alumno (opcional)
        <textarea className={`input ${styles.textarea}`} name="feedback" maxLength={ASSIGNMENT_FEEDBACK_MAX} defaultValue={feedback ?? ''} />
      </label>
      {state.error && <p className={styles.problem} role="alert">{state.error}</p>}
      <div className={styles.footer}>
        <button type="submit" className="btn btn--primary" disabled={saving} aria-busy={saving}>{saving ? 'Guardando…' : 'Guardar nota'}</button>
      </div>
    </form>
  );
}
