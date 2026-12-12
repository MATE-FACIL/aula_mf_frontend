'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ActionForm, SubmitButton } from '@/features/admin/components/action-form';
import { publishImportAction } from '@/features/diagnostic/admin-actions';
import { LEVEL_NAME, MATERIAL_NAME, SCHOOL_TYPE_NAME, STAGE_NAME, type ImportPreview } from '@/types/diagnostic-admin';
import styles from './diagnostic-admin.module.css';

// Carga del Excel (SCRUM-85): sube el archivo, ve la VISTA PREVIA con los errores marcados y solo después puede
// publicar. Si hay errores no se puede publicar: se corrige el Excel y se sube otra vez.

const UPLOAD_URL = '/admin/diagnosticos/preguntas/importar/archivo';
const TEMPLATE_URL = '/admin/diagnosticos/preguntas/plantilla';

export function ImportPanel() {
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem('file') as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      setError('Elige el archivo Excel lleno.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.set('file', file, file.name);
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
        <p className="small muted">La plantilla está vacía y tiene las columnas que se cargan: etapa, grado, tipo_colegio, nivel, enunciado, alternativa_A a alternativa_D, respuesta_correcta (1 a 4), material_tipo y material.</p>
        <div><a className="btn" href={TEMPLATE_URL} download>Descargar plantilla Excel</a></div>
      </section>

      <section className="card section" aria-labelledby="paso-2">
        <h2 id="paso-2" className="h3">2. Sube el Excel lleno</h2>
        <form onSubmit={upload} className={styles.dropzone} aria-label="Subir Excel de preguntas">
          <label className="label">Archivo .xlsx (máximo 2 MB)
            <input className="input" type="file" name="file" accept=".xlsx" required />
          </label>
          <div className={styles.actions}>
            <button className="btn btn--primary" type="submit" disabled={busy} aria-busy={busy}>{busy ? 'Revisando el archivo…' : 'Subir y revisar'}</button>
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
  const blocked = preview.invalidRows > 0 || preview.validRows === 0;
  return (
    <section className="card section" aria-labelledby="vista-previa">
      <h2 id="vista-previa" className="h3">3. Vista previa de «{preview.fileName}»</h2>
      <div className={styles.summary}>
        <span>{preview.totalRows} filas</span>
        <span className={styles.summaryOk}>{preview.validRows} listas</span>
        <span className={preview.invalidRows ? styles.summaryBad : undefined}>{preview.invalidRows} con errores</span>
      </div>

      {blocked ? (
        <p className={styles.error} role="status">Hay errores: no se puede publicar. Corrige las filas marcadas en el Excel y súbelo otra vez.</p>
      ) : (
        <p className="small">Revisa las preguntas antes de publicar. Nada se publica hasta que confirmes.</p>
      )}

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr><th>Fila</th><th>Etapa · grado</th><th>Colegio</th><th>Nivel</th><th>Enunciado</th><th>Correcta</th><th>Material</th><th>Errores</th></tr>
          </thead>
          <tbody>
            {preview.rows.map((r) => {
              const q = r.question;
              return (
                <tr key={r.row} className={r.errors.length ? styles.bad : undefined}>
                  <td data-label="Fila" className={styles.num}>{r.row}</td>
                  <td data-label="Etapa · grado">{q ? `${STAGE_NAME[q.stage]} · ${q.grade || '—'}` : '—'}</td>
                  <td data-label="Colegio">{q ? SCHOOL_TYPE_NAME[q.schoolType] ?? '—' : '—'}</td>
                  <td data-label="Nivel">{q ? LEVEL_NAME[q.level] ?? '—' : '—'}</td>
                  <td data-label="Enunciado">{q?.prompt || <em>(vacío)</em>}</td>
                  <td data-label="Correcta">{q && q.correctOption >= 1 && q.correctOption <= 4 ? `Alternativa ${'ABCD'[q.correctOption - 1]}` : `Valor: ${q?.correctOption ?? '—'}`}</td>
                  <td data-label="Material">{q?.material ? MATERIAL_NAME[q.material.kind] : '—'}</td>
                  <td data-label="Errores">
                    {r.errors.length === 0 ? <span className={styles.summaryOk}>Sin errores</span> : (
                      <ul className={styles.errorList}>{r.errors.map((e, i) => <li key={i}>{e.column}: {e.message}</li>)}</ul>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {blocked ? (
        <button className="btn btn--primary" type="button" disabled>Publicar (bloqueado por errores)</button>
      ) : (
        <ActionForm action={publishImportAction} confirmMessage={`Se publicarán ${preview.validRows} preguntas y los alumnos podrán rendirlas. ¿Confirmas?`}>
          <input type="hidden" name="importId" value={preview.importId} />
          <SubmitButton className="btn--primary" pendingLabel="Publicando…">{`Publicar ${preview.validRows} preguntas`}</SubmitButton>
        </ActionForm>
      )}
      {blocked && <span className="small muted">El botón se habilita cuando no quede ninguna fila con error.</span>}
    </section>
  );
}
