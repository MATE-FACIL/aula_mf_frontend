'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ActionForm, SubmitButton } from '@/features/admin/components/action-form';
import { publishImportAction } from '@/features/diagnostic/admin-actions';
import { LEVEL_NAME, MATERIAL_NAME, SCHOOL_TYPE_NAME, STAGE_NAME, type ImportPreview, type SchoolType } from '@/types/diagnostic-admin';
import type { DiagnosticStage } from '@/types/diagnostic';
import styles from './diagnostic-admin.module.css';

// Carga del Excel (SCRUM-85): sube el archivo, ve la VISTA PREVIA con los errores de cada fila y solo después puede
// publicar. Si hay errores no se puede publicar: se corrige el Excel y se sube otra vez.

const UPLOAD_URL = '/admin/diagnosticos/preguntas/importar/archivo';
const TEMPLATE_URL = '/admin/diagnosticos/preguntas/plantilla';

const MAX_GRADE: Record<string, number> = { primary: 6, secondary: 5 };

export function ImportPanel() {
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Option A: el grupo se elige ANTES de subir. El archivo debe traer solo preguntas de ese grupo.
  const [stage, setStage] = useState<'' | 'primary' | 'secondary'>('');
  const [schoolType, setSchoolType] = useState<'' | 'private' | 'national'>('');
  const [grade, setGrade] = useState('');
  const groupReady = stage !== '' && schoolType !== '' && grade !== '';

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem('file') as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      setError('Elige el archivo Excel lleno.');
      return;
    }
    if (!groupReady) {
      setError('Elige el tipo de colegio, la etapa y el grado antes de subir el archivo.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.set('file', file, file.name);
      body.set('schoolType', schoolType);
      body.set('stage', stage);
      body.set('grade', grade);
      const response = await fetch(UPLOAD_URL, { method: 'POST', body });
      const data = (await response.json().catch(() => ({}))) as ImportPreview & { error?: string };
      if (!response.ok) {
        setError(data.error ?? 'No pudimos leer el archivo. Inténtalo otra vez.');
        setPreview(null);
      } else {
        setPreview(data);
      }
    } catch {
      setError('No pudimos conectarnos con el aula. Revisa tu conexión e inténtalo otra vez.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="section">
      <section className="card section" aria-labelledby="paso-1">
        <h2 id="paso-1" className="h3">1. Descarga la plantilla</h2>
        <p className="small muted">La plantilla está vacía y tiene las columnas que se cargan: etapa, grado, tipo_colegio, nivel, enunciado, alternativa_A a alternativa_D, respuesta_correcta (A, B, C o D), material_tipo y material.</p>
        <div><a className="btn" href={TEMPLATE_URL} download>Descargar plantilla Excel</a></div>
      </section>

      <section className="card section" aria-labelledby="paso-2">
        <h2 id="paso-2" className="h3">2. Elige el grupo</h2>
        <p className="small muted">Un archivo sirve para un solo grupo. Primero elige el tipo de colegio, luego la etapa y el grado.</p>
        <div className={styles.group}>
          <label className="label">Tipo de colegio
            <select className="input" value={schoolType} onChange={(e) => setSchoolType(e.target.value as typeof schoolType)} required>
              <option value="">Elige…</option>
              <option value="private">Particular</option>
              <option value="national">Nacional</option>
            </select>
          </label>
          <label className="label">Etapa
            <select className="input" value={stage} onChange={(e) => { setStage(e.target.value as typeof stage); setGrade(''); }} required>
              <option value="">Elige…</option>
              <option value="primary">Primaria</option>
              <option value="secondary">Secundaria</option>
            </select>
          </label>
          <label className="label">Grado
            <select className="input" value={grade} onChange={(e) => setGrade(e.target.value)} disabled={stage === ''} required>
              <option value="">{stage === '' ? 'Primero elige la etapa' : 'Elige…'}</option>
              {stage !== '' && Array.from({ length: MAX_GRADE[stage] }, (_, i) => (
                <option key={i + 1} value={i + 1}>{stage === 'primary' ? `${i + 1}.º de primaria` : `${i + 1}.º de secundaria`}</option>
              ))}
            </select>
          </label>
        </div>
        {groupReady && <p className="small">Grupo elegido: {SCHOOL_TYPE_NAME[schoolType as SchoolType]} · {STAGE_NAME[stage as DiagnosticStage]} · {grade}.º</p>}
      </section>

      <section className="card section" aria-labelledby="paso-3">
        <h2 id="paso-3" className="h3">3. Sube el Excel lleno</h2>
        <form onSubmit={upload} className={styles.dropzone} aria-label="Subir Excel de preguntas">
          <label className="label">Archivo .xlsx (máximo 2 MB)
            <input className="input" type="file" name="file" accept=".xlsx" required />
          </label>
          <div className={styles.actions}>
            <button className="btn btn--primary" type="submit" disabled={busy || !groupReady} aria-busy={busy}>{busy ? 'Revisando el archivo…' : 'Subir y revisar'}</button>
            {preview && <button className="btn" type="button" onClick={() => setPreview(null)}>Quitar vista previa</button>}
          </div>
        </form>
        {error && <p className={styles.error} role="alert">{error}</p>}
      </section>

      {preview && <Preview preview={preview} />}
      <p className="small"><Link className="link" href="/admin/diagnosticos/preguntas">← Volver a preguntas</Link></p>
    </div>
  );
}

function Preview({ preview }: { preview: ImportPreview }) {
  const hasErrors = preview.errors.length > 0;
  const canPublish = !hasErrors && preview.importId !== null && preview.questions.length > 0;
  return (
    <section className="card section" aria-labelledby="vista-previa">
      <h2 id="vista-previa" className="h3">4. Vista previa de «{preview.fileName}»</h2>
      <div className={styles.summary}>
        <span>{preview.totalRows} filas leídas</span>
        <span className={styles.summaryOk}>{preview.questions.length} listas</span>
        <span className={hasErrors ? styles.summaryBad : undefined}>{preview.errors.length} con errores</span>
      </div>

      {hasErrors ? (
        <>
          <p className={styles.error} role="status">Hay errores: no se puede publicar. Corrige las filas marcadas en el Excel y súbelo otra vez.</p>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th>Fila</th><th>Error</th></tr></thead>
              <tbody>
                {preview.errors.map((e, i) => (
                  <tr key={`${e.row}-${i}`} className={styles.bad}>
                    <td data-label="Fila" className={styles.num}>{e.row}</td>
                    <td data-label="Error">{e.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="small">Revisa las preguntas antes de publicar. Nada se publica hasta que confirmes.</p>
      )}

      {preview.questions.length > 0 && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th>Etapa · grado</th><th>Colegio</th><th>Nivel</th><th>Enunciado</th><th>Correcta</th><th>Material</th></tr>
            </thead>
            <tbody>
              {preview.questions.map((q, i) => (
                <tr key={i}>
                  <td data-label="Etapa · grado">{STAGE_NAME[q.stage]} · {q.grade}.º</td>
                  <td data-label="Colegio">{SCHOOL_TYPE_NAME[q.schoolType]}</td>
                  <td data-label="Nivel">{LEVEL_NAME[q.level]}</td>
                  <td data-label="Enunciado">{q.prompt}</td>
                  <td data-label="Correcta">Alternativa {'ABCD'[q.correctOption]}</td>
                  <td data-label="Material">{q.material ? MATERIAL_NAME[q.material.kind] : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canPublish ? (
        <ActionForm action={publishImportAction} confirmMessage={`Se publicarán ${preview.questions.length} preguntas y los alumnos podrán rendirlas. ¿Confirmas?`}>
          <input type="hidden" name="importId" value={preview.importId ?? ''} />
          <SubmitButton className="btn--primary" pendingLabel="Publicando…">{`Publicar ${preview.questions.length} preguntas`}</SubmitButton>
        </ActionForm>
      ) : (
        <>
          <button className="btn btn--primary" type="button" disabled>Publicar (bloqueado por errores)</button>
          <span className="small muted">El botón se habilita cuando no quede ninguna fila con error.</span>
        </>
      )}
    </section>
  );
}
