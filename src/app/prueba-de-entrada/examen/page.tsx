import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/ui/primitives';
import { EntryForm } from '@/features/public-diagnostic/components/entry-form';
import { ExamFlow, ExamSent } from '@/features/public-diagnostic/components/exam-flow';
import { currentServerTime, readExamSession } from '@/features/public-diagnostic/session';
import { publicDiagnostic } from '@/features/public-diagnostic/service';
import styles from '@/features/public-diagnostic/public-diagnostic.module.css';

export const metadata: Metadata = { title: 'Examen de entrada' };

// Solo examen: sin panel, historial ni datos del alumno. Sin sesión de examen, vuelve al ingreso del examen.
export default function ExamenPage({ searchParams }: PageProps<'/prueba-de-entrada/examen'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ExamContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ExamContent({ searchParams }: Pick<PageProps<'/prueba-de-entrada/examen'>, 'searchParams'>) {
  const [session, query, serverNow] = await Promise.all([readExamSession(), searchParams, currentServerTime()]);
  const notice = typeof query.aviso === 'string' ? query.aviso : undefined;

  if (!session) {
    if (query.enviado === '1') return <div className={styles.register}><ExamSent /></div>;
    return <div className={styles.register}><EntryForm notice={notice} /></div>;
  }

  const attempt = await publicDiagnostic.getAttempt({ attemptId: session.attemptId, token: session.token }, session.ficha);
  if (!attempt) {
    return <div className={styles.register}><EntryForm notice="No encontramos tu examen. Vuelve a ingresar con el código o con el correo del padre." /></div>;
  }
  if (attempt.submitted) {
    return <div className={styles.register}><EntryForm notice="Este examen ya fue enviado. El código ya no sirve para volver a rendir." /></div>;
  }
  return <ExamFlow attempt={attempt} serverNow={serverNow} />;
}
