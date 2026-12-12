import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { PageHeader, PageSkeleton, SectionTitle } from '@/components/ui/primitives';
import { requireSession } from '@/server/auth/dal';
import { services } from '@/services';
import { STAGE_NAME } from '@/types/diagnostic-admin';
import { STAGES } from '@/features/diagnostic/admin-rules';

export const metadata: Metadata = { title: 'Preguntas del diagnóstico' };

async function Summary({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [ctx, query] = await Promise.all([requireSession('admin'), searchParams]);
  const publicadas = typeof query.publicadas === 'string' ? query.publicadas : undefined;

  const counts = await Promise.all(STAGES.map(async (stage) => [stage, (await services.diagnosticAdmin.listQuestions(ctx, stage)).length] as const));
  return (
    <>
      {publicadas && <p className="card" role="status">Se publicaron {publicadas} preguntas.</p>}
      <div className="grid-2">
        {counts.map(([stage, total]) => (
          <section key={stage} className="card section" aria-labelledby={`etapa-${stage}`}>
            <SectionTitle as="h2" title={<span id={`etapa-${stage}`}>{STAGE_NAME[stage]}</span>} />
            <p className="muted">{total} pregunta{total === 1 ? '' : 's'} publicada{total === 1 ? '' : 's'}.</p>
            <div><Link className="btn btn--sm" href={`/admin/diagnosticos/preguntas/${stage}`}>Ver y editar</Link></div>
          </section>
        ))}
      </div>
    </>
  );
}

export default function DiagnosticQuestionsPage({ searchParams }: PageProps<'/admin/diagnosticos/preguntas'>) {
  return (
    <div className="page">
      <Link className="link" href="/admin/diagnosticos">← Diagnósticos</Link>
      <PageHeader title="Carga de exámenes" description="Preguntas del diagnóstico de entrada por etapa. Carga un Excel, revisa la vista previa y publica. Después, edita cada pregunta aquí." >
        <Link className="btn btn--primary" href="/admin/diagnosticos/preguntas/importar">Cargar Excel</Link>
      </PageHeader>
      <Suspense fallback={<PageSkeleton />}>
        <Summary searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
