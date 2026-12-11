'use client';

import { startTransition, useActionState, useState, type FormEvent } from 'react';
import { ActionForm, SubmitButton, useResultToast } from '@/features/admin/components/action-form';
import { toLocalInput } from '@/features/evaluations/rules';
import { ASSIGNMENT_INSTRUCTIONS_MAX, ASSIGNMENT_TITLE_MAX, type TeacherAssignment } from '@/types/assignments';
import { deleteAssignmentAction, saveAssignmentAction } from '../actions';
import { hasProblems, toAssignmentPayload, validateAssignment, type AssignmentFormState, type AssignmentProblems } from '../rules';
import styles from './assignments.module.css';

// Crear o editar una tarea (SCRUM-65/66). El estado vive en el navegador y se envía de una vez: si hay un error no se pierde lo
// escrito. El plazo se escribe en la hora de Perú. Con entregas ya recibidas, el backend no deja borrar ni volver a borrador.

export function AssignmentForm({ offeringId, assignment, defaultDue }: { offeringId: string; assignment?: TeacherAssignment; defaultDue: string }) {
  const hasSubmissions = (assignment?.submitted ?? 0) > 0;
  const [form, setForm] = useState<AssignmentFormState>(() => ({
    title: assignment?.title ?? '',
    instructions: assignment?.instructions ?? '',
    dueAt: assignment ? toLocalInput(assignment.dueAt) : defaultDue,
    isPublished: assignment?.isPublished ?? false,
  }));
  const [problems, setProblems] = useState<AssignmentProblems>({});
  const [state, formAction, saving] = useActionState(saveAssignmentAction, {});
  useResultToast(state);

  const set = <K extends keyof AssignmentFormState>(key: K, value: AssignmentFormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validateAssignment(form);
    setProblems(found);
    if (hasProblems(found)) return;
    const data = new FormData();
    if (assignment) data.set('assignmentId', assignment.id);
    else data.set('offeringId', offeringId);
    data.set('payload', JSON.stringify(toAssignmentPayload(form)));
    startTransition(() => formAction(data));
  };

  return (
    <>
      <form onSubmit={submit} className={`card ${styles.form}`} noValidate>
        <div className={styles.fields}>
          <label className={`label ${styles.wide}`}>
            Título
            <input className="input" value={form.title} maxLength={ASSIGNMENT_TITLE_MAX} onChange={(event) => set('title', event.target.value)} aria-invalid={problems.title ? true : undefined} />
            {problems.title && <span className={styles.problem}>{problems.title}</span>}
          </label>
          <label className={`label ${styles.wide}`}>
            Instrucciones
            <textarea className={`input ${styles.textarea}`} value={form.instructions} maxLength={ASSIGNMENT_INSTRUCTIONS_MAX} onChange={(event) => set('instructions', event.target.value)}
              placeholder="Qué debe hacer el alumno y cómo se evalúa" aria-invalid={problems.instructions ? true : undefined} />
            {problems.instructions && <span className={styles.problem}>{problems.instructions}</span>}
          </label>
          <label className="label">
            Fecha límite (hora de Perú)
            <input className="input" type="datetime-local" value={form.dueAt} onChange={(event) => set('dueAt', event.target.value)} aria-invalid={problems.dueAt ? true : undefined} />
            {problems.dueAt && <span className={styles.problem}>{problems.dueAt}</span>}
          </label>
          <label className={`${styles.check} ${styles.wide}`}>
            <input type="checkbox" checked={form.isPublished} disabled={hasSubmissions} onChange={(event) => set('isPublished', event.target.checked)} />
            Publicada: los alumnos del grupo la ven y la pueden entregar
          </label>
        </div>
        <p className={styles.hint}>
          Se puede entregar y cambiar la entrega hasta la fecha límite. Pasada la fecha, quien no entregó todavía puede hacerlo una vez y queda marcada como tardía.
          {hasSubmissions && ' Como ya hay entregas, la tarea no se puede volver a borrador ni borrar.'}
        </p>
        {state.error && <p className={styles.problem} role="alert">{state.error}</p>}
        <div className={styles.footer}>
          <button type="submit" className="btn btn--primary" disabled={saving} aria-busy={saving}>
            {saving ? 'Guardando…' : assignment ? 'Guardar cambios' : 'Crear tarea'}
          </button>
        </div>
      </form>

      {assignment && !hasSubmissions && (
        <ActionForm action={deleteAssignmentAction} confirmMessage="¿Borrar esta tarea? No se puede deshacer." className={styles.danger}>
          <input type="hidden" name="assignmentId" value={assignment.id} />
          <input type="hidden" name="offeringId" value={assignment.offeringId} />
          <SubmitButton pendingLabel="Borrando…">Borrar tarea</SubmitButton>
        </ActionForm>
      )}
    </>
  );
}
