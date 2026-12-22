import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageHeader, PageSkeleton } from '@/components/ui/primitives';
import { parseProspectFilters } from '@/features/diagnostic/admin-rules';
import { ProspectFilterForm, ProspectTable } from '@/features/diagnostic/components/admin/prospect-views';
import { requireSession } from '@/server/auth/dal';
import { services } from '@/services';

export const metadata: Metadata = { title: 'Alumnos prospectados' };

async function List({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [ctx, query] = await Promise.all([requireSession('admin'), searchParams]);
  const filters = parseProspectFilters(query);
  const items = await services.diagnosticAdmin.listProspects(ctx, filters);
  return (
    <>
      <ProspectFilterForm filters={filters} />
      <p className="small muted">{items.length} prospecto{items.length === 1 ? '' : 's'}</p>
      <ProspectTable items={items} />
    </>
  );
}

export default function ProspectsPage({ searchParams }: PageProps<'/admin/prospectos'>) {
  return (
    <div className="page">
      <PageHeader title="Alumnos prospectados" description="Alumnos que rindieron el diagnóstico de entrada. Solo el equipo ve esta lista: el alumno no tiene cuenta." />
      <Suspense fallback={<PageSkeleton />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
