'use client';

import { startTransition, useActionState, useEffect, type FormEvent } from 'react';
import { useResultToast } from '@/features/admin/components/action-form';
import type { AdminActionState } from '@/features/admin/actions';
import { saveQuestionAction } from '@/features/diagnostic/admin-actions';
import {
  DIAGNOSTIC_LEVEL_ORDER,
  GRADES,
  LEVEL_NAME,
  MATERIAL_KINDS,
  MATERIAL_NAME,
  SCHOOL_TYPE_NAME,
  SCHOOL_TYPES,
  type DiagnosticQuestionAdmin,
} from '@/types/diagnostic-admin';
import type { DiagnosticStage } from '@/types/diagnostic';
import styles from './diagnostic-admin.module.css';

// Formulario de una pregunta: alta y edición. Guarda UNA pregunta en la API (alta o edición, sin borrado).

export function QuestionForm({ stage, question, onDone }: { stage: DiagnosticStage; question?: DiagnosticQuestionAdmin; onDone?: () => void }) {
  const [state, formAction, saving] = useActionState<AdminActionState, FormData>(saveQuestionAction, {});
  useResultToast(state);
  useEffect(() => {
    if (state.at && !state.error) onDone?.();
  }, [state, onDone]);

  const grades = GRADES[stage];

  // Con `action={formAction}` React vacía el formulario también cuando hay un error: se perdería la pregunta escrita.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  };

  return (
    <form onSubmit={submit} className={styles.form} aria-label={question ? 'Editar pregunta' : 'Agregar pregunta'}>
      <input type="hidden" name="stage" value={stage} />
      {question && <input type="hidden" name="id" value={question.id} />}
      <div className={styles.fields}>
        <label className="label">Grado
          <select className="input" name="grade" defaultValue={question?.grade ?? grades[0]}>
            {grades.map((g) => <option key={g} value={g}>{g}.º</option>)}
          </select>
        </label>
        <label className="label">Tipo de colegio
          <select className="input" name="schoolType" defaultValue={question?.schoolType ?? SCHOOL_TYPES[0]}>
            {SCHOOL_TYPES.map((t) => <option key={t} value={t}>{SCHOOL_TYPE_NAME[t]}</option>)}
          </select>
        </label>
        <label className="label">Nivel
          <select className="input" name="level" defaultValue={question?.level ?? DIAGNOSTIC_LEVEL_ORDER[0]}>
            {DIAGNOSTIC_LEVEL_ORDER.map((l) => <option key={l} value={l}>{LEVEL_NAME[l]}</option>)}
          </select>
        </label>
        <label className="label">Respuesta correcta
          <select className="input" name="correctOption" defaultValue={String(question?.correctOption ?? 0)}>
            {[0, 1, 2, 3].map((n) => <option key={n} value={n}>Alternativa {'ABCD'[n]}</option>)}
          </select>
        </label>
        <label className={`label ${styles.full}`}>Enunciado
          <textarea className="input" name="prompt" rows={3} maxLength={1000} required defaultValue={question?.prompt ?? ''} />
        </label>
      </div>

      <fieldset className={styles.options} style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="label">Alternativas</legend>
        {[0, 1, 2, 3].map((i) => (
          <label key={i} className="label">Alternativa {'ABCD'[i]}
            <input className="input" name={`option${i + 1}`} maxLength={300} required defaultValue={question?.options[i] ?? ''} />
          </label>
        ))}
      </fieldset>

      <div className={styles.fields}>
        <label className="label">Material (opcional)
          <select className="input" name="materialKind" defaultValue={question?.material?.kind ?? ''}>
            <option value="">Sin material</option>
            {MATERIAL_KINDS.map((k) => <option key={k} value={k}>{MATERIAL_NAME[k]}</option>)}
          </select>
        </label>
        <label className={`label ${styles.full}`}>Texto o enlace https del material
          <input className="input" name="materialValue" maxLength={2000} defaultValue={question?.material?.value ?? ''} placeholder="Texto, o un enlace https para gráfica, imagen o video" />
          <span className={styles.hint}>Si eliges gráfica, imagen o video, escribe el enlace completo (https://…).</span>
        </label>
      </div>

      {state.error && <p className={styles.error} role="alert">{state.error}</p>}
      <div className={styles.actions}>
        <button type="submit" className="btn btn--primary" disabled={saving} aria-busy={saving}>
          {saving ? 'Guardando…' : question ? 'Guardar cambios' : 'Agregar pregunta'}
        </button>
        {onDone && <button className="btn" type="button" onClick={onDone}>Cancelar</button>}
      </div>
    </form>
  );
}
