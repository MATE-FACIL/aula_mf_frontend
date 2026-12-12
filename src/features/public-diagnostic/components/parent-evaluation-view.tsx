import Link from 'next/link';
import type { ParentPortal } from '../types';
import styles from '../public-diagnostic.module.css';
import { ParentHeader } from './parent-nav';

// Evaluaciones del padre (SCRUM-88): resultado del diagnóstico y su PDF. El detalle por pregunta va en el PDF.
export function ParentEvaluationView({ data, childName }: { data: ParentPortal; childName: string }) {
  const { result } = data;
  return (
    <div className={styles.portal}>
      <ParentHeader childName={childName} />
      <section className={styles.card} aria-labelledby="evaluacion">
        <h2 id="evaluacion">Diagnóstico de {data.child.name}</h2>
        {result ? (
          <>
            <p>Puntaje <strong>{result.score} de 100</strong></p>
            <p>Nivel alcanzado: <strong>{result.levelLabel}</strong></p>
            <p className={styles.muted}>Liberado el {new Date(result.releasedAt).toLocaleDateString('es-PE')}.</p>
            <p>El informe incluye la gráfica por nivel y cada pregunta: lo que respondió, la respuesta correcta y las que dejó sin responder.</p>
            {result.pdfAvailable && <p><Link className="btn btn--primary btn--lg" href="/padre/informe">Descargar informe en PDF</Link></p>}
          </>
        ) : (
          <p className={styles.muted}>El resultado todavía no se libera. Cuando el equipo lo libere, aparecerá aquí.</p>
        )}
      </section>
    </div>
  );
}