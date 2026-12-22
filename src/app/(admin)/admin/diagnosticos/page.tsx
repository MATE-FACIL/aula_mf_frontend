import type { Metadata } from 'next';
import Link from 'next/link';
import { DiagnosticListPage } from '@/features/diagnostic/components/review-pages';

export const metadata: Metadata = { title: 'Diagnósticos' };

export default function AdminDiagnosticsPage({ searchParams }: PageProps<'/admin/diagnosticos'>) {
  return (
    <>
      <nav className="page" aria-label="Diagnóstico: secciones" style={{ paddingBottom: 0 }}>
        <Link className="btn btn--sm" href="/admin/diagnosticos/preguntas">Carga de exámenes</Link>
      </nav>
      <DiagnosticListPage role="admin" basePath="/admin/diagnosticos" searchParams={searchParams} />
    </>
  );
}
