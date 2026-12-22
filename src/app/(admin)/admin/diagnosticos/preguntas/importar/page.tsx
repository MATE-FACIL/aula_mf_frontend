import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/primitives';
import { ImportPanel } from '@/features/diagnostic/components/admin/import-panel';

export const metadata: Metadata = { title: 'Cargar Excel de preguntas' };

export default function ImportQuestionsPage() {
  return (
    <div className="page">
      <Link className="link" href="/admin/diagnosticos/preguntas">← Preguntas</Link>
      <PageHeader title="Cargar Excel de preguntas" description="Nada se publica sin tu confirmación. Si la vista previa marca errores, corrige el Excel y súbelo otra vez." />
      <ImportPanel />
    </div>
  );
}
