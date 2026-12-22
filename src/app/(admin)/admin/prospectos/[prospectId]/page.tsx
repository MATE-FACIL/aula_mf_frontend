import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/ui/primitives';
import { isUuid } from '@/features/admin/validation';
import { ProspectDetailView } from '@/features/diagnostic/components/admin/prospect-views';
import { requireSession } from '@/server/auth/dal';
import { services } from '@/services';

export const metadata: Metadata = { title: 'Ficha del prospecto' };

async function Detail({ idParam }: { idParam: Promise<string> }) {
  const [ctx, id] = await Promise.all([requireSession('admin'), idParam]);
  if (!isUuid(id)) notFound();
  const prospect = await services.diagnosticAdmin.getProspect(ctx, id);
  if (!prospect) notFound();
  return <ProspectDetailView prospect={prospect} />;
}

export default function ProspectPage({ params }: PageProps<'/admin/prospectos/[prospectId]'>) {
  return (
    <div className="page">
      <Link className="link" href="/admin/prospectos">← Alumnos prospectados</Link>
      <Suspense fallback={<PageSkeleton />}>
        <Detail idParam={params.then((p) => p.prospectId)} />
      </Suspense>
    </div>
  );
}
