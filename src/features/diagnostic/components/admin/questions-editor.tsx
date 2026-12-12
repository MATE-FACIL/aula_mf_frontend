'use client';

import { useCallback, useState } from 'react';
import { ActionForm } from '@/features/admin/components/action-form';
import { deleteQuestionAction } from '@/features/diagnostic/admin-actions';
import { LEVEL_NAME, MATERIAL_NAME, SCHOOL_TYPE_NAME, type DiagnosticQuestionAdmin } from '@/types/diagnostic-admin';
import type { DiagnosticStage } from '@/types/diagnostic';
import { QuestionForm } from './question-form';
import styles from './diagnostic-admin.module.css';

// Lista de preguntas publicadas de una etapa, con edición y reemplazo en pantalla (sin volver a subir el Excel).

const short = (text: string) => (text.length > 90 ? `${text.slice(0, 90)}…` : text);

export function QuestionsEditor({ stage, questions }: { stage: DiagnosticStage; questions: DiagnosticQuestionAdmin[] }) {
  // 'new' = formulario de alta; un id = la pregunta que se edita; null = ninguno abierto.
  const [open, setOpen] = useState<string | null>(null);
  const close = useCallback(() => setOpen(null), []);

  return (
    <div className={styles.form}>
      <div className={styles.actions}>
        <button className="btn btn--primary" type="button" aria-expanded={open === 'new'} onClick={() => setOpen(open === 'new' ? null : 'new')}>
          + Agregar pregunta
        </button>
        <span className="muted small">{questions.length} pregunta{questions.length === 1 ? '' : 's'} publicadas en esta etapa.</span>
      </div>

      {open === 'new' && (
        <section className="card section" aria-label="Nueva pregunta">
          <QuestionForm stage={stage} onDone={close} />
        </section>
      )}

      {questions.length === 0 ? (
        <p className="card">Todavía no hay preguntas publicadas en esta etapa. Carga un Excel desde «Cargar Excel».</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th>Grado</th><th>Colegio</th><th>Nivel</th><th>Enunciado</th><th>Correcta</th><th>Material</th><th><span className="visually-hidden">Acciones</span></th></tr>
            </thead>
            <tbody>
              {questions.map((q) => (
                <QuestionRow key={q.id} stage={stage} question={q} editing={open === q.id} onToggle={() => setOpen(open === q.id ? null : q.id)} onDone={close} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function QuestionRow({ stage, question, editing, onToggle, onDone }: { stage: DiagnosticStage; question: DiagnosticQuestionAdmin; editing: boolean; onToggle: () => void; onDone: () => void }) {
  return (
    <>
      <tr>
        <td data-label="Grado">{question.grade}<span className={styles.hint}><br />{SCHOOL_TYPE_NAME[question.schoolType]} · {LEVEL_NAME[question.level]}</span></td>
        <td data-label="Colegio">{SCHOOL_TYPE_NAME[question.schoolType]}</td>
        <td data-label="Nivel">{LEVEL_NAME[question.level]}</td>
        <td data-label="Enunciado">{short(question.prompt)}</td>
        <td data-label="Correcta">Alternativa {'ABCD'[question.correctOption - 1]}</td>
        <td data-label="Material">{question.material ? MATERIAL_NAME[question.material.kind] : '—'}</td>
        <td data-label="">
          <div className={styles.rowActions}>
            <button className="btn btn--sm" type="button" aria-expanded={editing} onClick={onToggle}>{editing ? 'Cerrar' : 'Editar'}</button>
            <ActionForm action={deleteQuestionAction} confirmMessage="¿Eliminar esta pregunta? Los alumnos que ya la respondieron conservan su historial.">
              <input type="hidden" name="stage" value={stage} />
              <input type="hidden" name="id" value={question.id} />
              <button className="btn btn--sm" type="submit">Eliminar</button>
            </ActionForm>
          </div>
        </td>
      </tr>
      {editing && (
        <tr>
          <td colSpan={7}>
            <section className="card section" aria-label="Editar pregunta">
              <QuestionForm stage={stage} question={question} onDone={onDone} />
            </section>
          </td>
        </tr>
      )}
    </>
  );
}
