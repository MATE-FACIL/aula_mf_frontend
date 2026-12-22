import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PageHeader, PageSkeleton } from '@/components/ui/primitives';
import { isStage } from '@/features/diagnostic/admin-rules';
import { QuestionsEditor } from '@/features/diagnostic/components/admin/questions-editor';
import { requireSession } from '@/server/auth/dal';
import { services } from '@/services';
import { STAGE_NAME } from '@/types/diagnostic-admin';

export const metadata: Metadata = { title: 'Editar preguntas del diagnóstico' };

async function Questions({ stageParam }: { stageParam: Promise<string> }) {
  const [ctx, stage] = await Promise.all([requireSession('admin'), stageParam]);
  if (!isStage(stage)) notFound();
  const questions = await services.diagnosticAdmin.listQuestions(ctx, stage);
  return (
    <>
      <PageHeader title={`Preguntas de ${STAGE_NAME[stage].toLowerCase()}`} description="Edita o reemplaza cada pregunta. Los cambios valen para los diagnósticos que empiecen después." />
      <QuestionsEditor stage={stage} questions={questions} />
    </>
  );
}

export default function StageQuestionsPage({ params }: PageProps<'/admin/diagnosticos/preguntas/[stage]'>) {
  return (
    <div className="page">
      <Link className="link" href="/admin/diagnosticos/preguntas">← Carga de exámenes</Link>
      <Suspense fallback={<PageSkeleton />}>
        <Questions stageParam={params.then((p) => p.stage)} />
      </Suspense>
    </div>
  );
}
