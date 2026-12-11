import type { Submission, SubmissionFile, SubmissionVersion } from '@/types/assignments';
import { formatBytes, formatDue, scoreText } from '../rules';
import styles from './assignments.module.css';

// Una entrega tal como se muestra al alumno y al profesor: texto, archivo (enlace firmado que vence), versión, si llegó tarde y,
// si ya está calificada, la nota sobre 20 con el comentario. Sin JavaScript en el navegador.

export function FileLink({ file }: { file: SubmissionFile }) {
  return (
    <span className={styles.file}>
      <span aria-hidden="true">📎</span>
      {file.url ? (
        <a className="link" href={file.url} target="_blank" rel="noopener noreferrer" download={file.name}>{file.name}</a>
      ) : (
        <span>{file.name}</span>
      )}
      <small className={styles.muted}>{formatBytes(file.size)}{file.url ? ' · el enlace vence en 15 minutos' : ' · descarga no disponible por ahora'}</small>
    </span>
  );
}

export function SubmissionView({ submission, timeZone, title = 'Tu entrega' }: { submission: Submission; timeZone: string; title?: string }) {
  return (
    <section className={`card ${styles.submission}`} aria-label={title}>
      <header>
        <b>{title}</b>
        <small className={styles.muted}>
          Versión {submission.version} · enviada {formatDue(submission.submittedAt, timeZone)}
          {submission.isLate && <span className={styles.late}> · tardía</span>}
        </small>
      </header>
      {submission.text && <p className={styles.text}>{submission.text}</p>}
      {submission.file && <FileLink file={submission.file} />}
      {submission.score !== null && (
        <div className={styles.grade}>
          <b>{scoreText(submission.score)} <small>de 20</small></b>
          {submission.feedback && <p>💬 {submission.feedback}</p>}
        </div>
      )}
    </section>
  );
}

/** Todas las versiones de una entrega, la última primero (la que cuenta). */
export function VersionHistory({ versions, timeZone }: { versions: SubmissionVersion[]; timeZone: string }) {
  if (versions.length <= 1) return null;
  return (
    <details className="card">
      <summary><b>Historial de versiones ({versions.length})</b></summary>
      <ol reversed className={styles.versions}>
        {[...versions].sort((a, b) => b.version - a.version).map((version) => (
          <li key={version.version}>
            <small className={styles.muted}>
              Versión {version.version} · {formatDue(version.submittedAt, timeZone)}{version.isLate && <span className={styles.late}> · tardía</span>}
            </small>
            {version.text && <p className={styles.text}>{version.text}</p>}
            {version.file && <FileLink file={version.file} />}
          </li>
        ))}
      </ol>
    </details>
  );
}
