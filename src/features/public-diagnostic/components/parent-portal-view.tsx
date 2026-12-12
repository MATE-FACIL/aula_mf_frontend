import Link from 'next/link';
import type { ParentPortal } from '../types';
import styles from '../public-diagnostic.module.css';
import { ParentHeader } from './parent-nav';

// Resumen del portal: datos del hijo, estado del examen, resultado (si ya se liberó) y matrícula.
export function ParentPortalView({ data, childName }: { data: ParentPortal; childName: string }) {
  const { child, exam, result } = data;
  return (
    <div className={styles.portal}>
      <ParentHeader childName={childName} />

      <section className={styles.card} aria-labelledby="datos-hijo">
        <h2 id="datos-hijo">Datos de tu hijo</h2>
        <dl className={styles.facts}>
          <div><dt>Nombre</dt><dd>{child.name}</dd></div>
          <div><dt>Etapa</dt><dd>{child.stageLabel}, {child.grade}.º</dd></div>
          <div><dt>Colegio</dt><dd>{child.schoolName}</dd></div>
        </dl>
      </section>

      <section className={styles.card} aria-labelledby="estado-examen">
        <h2 id="estado-examen">Estado del examen</h2>
        <p>{exam.stateLabel}{exam.submittedAt ? `. Enviado el ${new Date(exam.submittedAt).toLocaleDateString('es-PE')}.` : '.'}</p>
        <p className={styles.muted}>Estado del prospecto: {data.statusLabel}</p>
      </section>

      <section className={styles.card} aria-labelledby="resumen-resultado">
        <h2 id="resumen-resultado">Resultado del diagnóstico</h2>
        {result ? (
          <>
            <p>Puntaje <strong>{result.score} de 100</strong> · Nivel <strong>{result.levelLabel}</strong></p>
            {result.pdfAvailable && <p><Link className="btn btn--primary" href="/padre/informe">Descargar informe en PDF</Link></p>}
          </>
        ) : (
          <p className={styles.muted}>Se mostrará aquí cuando el equipo libere el resultado.</p>
        )}
      </section>

      <section className={styles.card} aria-labelledby="matricula-resumen">
        <h2 id="matricula-resumen">Matrícula</h2>
        <p>{data.enrolled ? 'Tu hijo o hija está matriculado.' : 'Todavía no está matriculado. Lo confirma el equipo de MATE FÁCIL ACADEMY.'}</p>
      </section>
    </div>
  );
}