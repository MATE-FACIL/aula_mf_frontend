'use client';

import { useActionState, useState } from 'react';
import { registerAction, type RegisterState } from '../actions';
import { GRADES_BY_STAGE } from '../validation';
import type { Stage } from '../types';
import { AccessCodePanel } from './access-code-panel';
import styles from '../public-diagnostic.module.css';

// Registro del padre (SCRUM-48): datos del padre y del alumno. Si hay errores, se conservan los valores escritos.

export function RegistrationForm() {
  const [state, formAction, pending] = useActionState<RegisterState, FormData>(registerAction, {});
  const [stage, setStage] = useState<Stage | ''>((state.values?.stage as Stage) ?? '');

  if (state.result) return <AccessCodePanel result={state.result} />;

  const v = state.values ?? {};
  const e = state.errors ?? {};
  const maxGrade = stage ? GRADES_BY_STAGE[stage] : 0;

  return (
    <form action={formAction} className={styles.form} noValidate>
      {state.error && <p className={styles.error} role="alert">{state.error}</p>}

      <fieldset className={styles.fieldset}>
        <legend>Datos del padre o tutor</legend>
        <label className="label">
          Nombre completo
          <input className="input" name="guardianName" autoComplete="name" defaultValue={v.guardianName} aria-invalid={!!e.guardianName} aria-describedby="e-guardianName" />
          <span id="e-guardianName" className={styles.fieldError}>{e.guardianName}</span>
        </label>
        <div className={styles.threeCols}>
          <label className="label">
            Correo
            <input className="input" name="guardianEmail" type="email" inputMode="email" autoComplete="email" defaultValue={v.guardianEmail} aria-invalid={!!e.guardianEmail} aria-describedby="e-guardianEmail" />
            <span id="e-guardianEmail" className={styles.fieldError}>{e.guardianEmail}</span>
          </label>
          <label className="label">
            DNI
            <input className="input" name="guardianDni" inputMode="numeric" maxLength={8} autoComplete="off" defaultValue={v.guardianDni} aria-invalid={!!e.guardianDni} aria-describedby="e-guardianDni" />
            <span id="e-guardianDni" className={styles.fieldError}>{e.guardianDni}</span>
          </label>
          <label className="label">
            Teléfono
            <input className="input" name="guardianPhone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={v.guardianPhone} aria-invalid={!!e.guardianPhone} aria-describedby="e-guardianPhone" />
            <span id="e-guardianPhone" className={styles.fieldError}>{e.guardianPhone}</span>
          </label>
        </div>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend>Datos del alumno</legend>
        <label className="label">
          Nombre completo del alumno
          <input className="input" name="studentName" autoComplete="off" defaultValue={v.studentName} aria-invalid={!!e.studentName} aria-describedby="e-studentName" />
          <span id="e-studentName" className={styles.fieldError}>{e.studentName}</span>
        </label>

        <div role="radiogroup" aria-labelledby="lbl-stage" className={styles.choice}>
          <span id="lbl-stage" className={styles.choiceLabel}>Etapa</span>
          <div className={styles.chips}>
            {(['primary', 'secondary'] as const).map((s) => (
              <label key={s} className={styles.chip}>
                <input type="radio" name="stage" value={s} defaultChecked={v.stage === s} onChange={() => setStage(s)} />
                <span>{s === 'primary' ? 'Primaria' : 'Secundaria'}</span>
              </label>
            ))}
          </div>
          <span className={styles.fieldError}>{e.stage}</span>
        </div>

        <label className="label">
          Grado
          <select className="input" name="grade" defaultValue={v.grade ?? ''} disabled={!stage} aria-invalid={!!e.grade} aria-describedby="e-grade">
            <option value="" disabled>{stage ? 'Elige el grado' : 'Primero elige la etapa'}</option>
            {Array.from({ length: maxGrade }, (_, i) => (
              <option key={i + 1} value={i + 1}>{i + 1}.º {stage === 'primary' ? 'de primaria' : 'de secundaria'}</option>
            ))}
          </select>
          <span id="e-grade" className={styles.fieldError}>{e.grade}</span>
        </label>

        <div role="radiogroup" aria-labelledby="lbl-school" className={styles.choice}>
          <span id="lbl-school" className={styles.choiceLabel}>Tipo de colegio</span>
          <div className={styles.chips}>
            {(['private', 'national'] as const).map((t) => (
              <label key={t} className={styles.chip}>
                <input type="radio" name="schoolType" value={t} defaultChecked={v.schoolType === t} />
                <span>{t === 'private' ? 'Particular' : 'Nacional'}</span>
              </label>
            ))}
          </div>
          <span className={styles.fieldError}>{e.schoolType}</span>
        </div>

        <label className="label">
          Nombre del colegio
          <input className="input" name="schoolName" autoComplete="off" defaultValue={v.schoolName} aria-invalid={!!e.schoolName} aria-describedby="e-schoolName" />
          <span id="e-schoolName" className={styles.fieldError}>{e.schoolName}</span>
        </label>
      </fieldset>

      <button type="submit" className="btn btn--primary btn--lg" disabled={pending} aria-busy={pending}>
        {pending ? 'Registrando…' : 'Registrar y ver el código'}
      </button>
    </form>
  );
}
