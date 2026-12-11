'use client';

import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { useToast } from '@/components/ui/toast';
import { ASSIGNMENT_TEXT_MAX, type StudentAssignmentDetail } from '@/types/assignments';
import { requestUploadAction, submitAssignmentAction } from '../actions';
import { formatBytes, guessContentType, validateDelivery, validateFile } from '../rules';
import styles from './assignments.module.css';
import { FileLink, SubmissionView } from './submission-view';

// Entrega del alumno (SCRUM-65/66). El archivo sube DIRECTO al almacenamiento con un permiso de 15 minutos: no pasa por el aula
// ni por la API, así que no gasta memoria ni ancho de banda del servidor. Orden: permiso → subida → entrega. Se valida el archivo
// en el navegador antes de pedir nada. Si el alumno solo cambia el texto, se reenvía el id del archivo que ya tenía.

type Phase = 'idle' | 'permission' | 'uploading' | 'saving';

const PHASE_TEXT: Record<Exclude<Phase, 'idle'>, string> = { permission: 'Preparando la subida…', uploading: 'Subiendo el archivo…', saving: 'Guardando tu entrega…' };

export function DeliveryPanel({ detail: initial, timeZone }: { detail: StudentAssignmentDetail; timeZone: string }) {
  const id = useId();
  const { notify } = useToast();
  const [detail, setDetail] = useState(initial);
  const [editing, setEditing] = useState(initial.submission === null);
  const [error, setError] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [pending, startTransition] = useTransition();
  const [removeFile, setRemoveFile] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const current = detail.submission;
  const busy = pending || phase !== 'idle';

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const text = (form.elements.namedItem('text') as HTMLTextAreaElement).value;
    const file = fileInput.current?.files?.[0] ?? null;

    const keepFile = !file && !removeFile ? current?.file ?? null : null;
    const problem = (file ? validateFile(file) : null) ?? validateDelivery(text, Boolean(file || keepFile));
    if (problem) return setError(problem);
    setError('');

    startTransition(async () => {
      try {
        let fileId = keepFile?.fileId ?? null;
        let fileName = keepFile?.name ?? null;

        if (file) {
          const contentType = guessContentType(file.name, file.type);
          setPhase('permission');
          const grant = await requestUploadAction(detail.id, contentType, file.size);
          if (!grant.ok) return setError(grant.error);

          setPhase('uploading');
          let stored: Response;
          try {
            stored = await fetch(grant.data.url, { method: grant.data.method, headers: grant.data.headers, body: file });
          } catch {
            return setError('No pudimos subir el archivo. Revisa tu conexión e inténtalo otra vez.');
          }
          if (!stored.ok) return setError('No pudimos subir el archivo. Inténtalo otra vez en un momento.');
          fileId = grant.data.fileId;
          fileName = file.name;
        }

        setPhase('saving');
        const result = await submitAssignmentAction(detail.id, text, fileId, fileName);
        if (!result.ok) return setError(result.error);

        setDetail(result.data);
        setEditing(false);
        setRemoveFile(false);
        if (fileInput.current) fileInput.current.value = '';
        notify('Entrega enviada ✓', 'success');
      } finally {
        setPhase('idle');
      }
    });
  };

  return (
    <>
      {current && <SubmissionView submission={current} timeZone={timeZone} />}
      {detail.notice && <p className={styles.notice} role="status">{detail.notice}</p>}

      {detail.canSubmit && !editing && (
        <div className={styles.footer}>
          <button type="button" className="btn" onClick={() => setEditing(true)}>Cambiar mi entrega</button>
        </div>
      )}

      {detail.canSubmit && editing && (
        <form className={`card ${styles.form}`} onSubmit={submit} noValidate>
          <h2>{current ? 'Cambiar mi entrega' : 'Entregar la tarea'}</h2>
          <label className="label" htmlFor={`${id}-text`}>Tu respuesta (opcional si adjuntas un archivo)</label>
          <textarea id={`${id}-text`} name="text" className={`input ${styles.textarea}`} maxLength={ASSIGNMENT_TEXT_MAX} defaultValue={current?.text ?? ''}
            disabled={busy} placeholder="Escribe aquí lo que hiciste" />

          <label className="label" htmlFor={`${id}-file`}>Archivo (PDF, imagen o ZIP de hasta 10 MB)</label>
          {current?.file && !removeFile && (
            <p className={styles.hint}>Ahora tienes adjunto: <FileLink file={current.file} /> Si no eliges otro, se conserva.</p>
          )}
          <input id={`${id}-file`} ref={fileInput} type="file" className="input" disabled={busy} accept=".pdf,.zip,application/pdf,application/zip,image/png,image/jpeg,image/webp" />
          {current?.file && (
            <label className={styles.check}>
              <input type="checkbox" checked={removeFile} disabled={busy} onChange={(event) => setRemoveFile(event.target.checked)} />
              Quitar el archivo que ya entregué
            </label>
          )}
          <small className={styles.hint}>Máximo {formatBytes(10 * 1024 * 1024)}. Puedes volver a cambiar tu entrega hasta la fecha límite.</small>

          {error && <p className={styles.problem} role="alert">{error}</p>}
          <div className={styles.footer}>
            {phase !== 'idle' && <span className={styles.progress} role="status">{PHASE_TEXT[phase]}</span>}
            {current && <button type="button" className="btn" disabled={busy} onClick={() => { setEditing(false); setError(''); }}>Cancelar</button>}
            <button className="btn btn--primary" type="submit" disabled={busy} aria-busy={busy}>{busy ? 'Enviando…' : current ? 'Guardar cambios' : 'Entregar'}</button>
          </div>
        </form>
      )}
    </>
  );
}
