import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/ui/primitives';
import { ParentPortalView } from '@/features/public-diagnostic/components/parent-portal-view';
import { parentProspectId } from '@/features/public-diagnostic/session';
import { publicDiagnostic } from '@/features/public-diagnostic/service';

export const metadata: Metadata = { title: 'Portal del padre' };

// Portal del padre: rol aparte del alumno. Sin sesión del padre, vuelve a su ingreso.
export default function PadrePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PortalContent />
    </Suspense>
  );
}

async function PortalContent() {
  const prospectId = await parentProspectId();
  const data = prospectId ? await publicDiagnostic.parentPortal(prospectId) : null;
  if (!data) redirect('/padre/ingreso');
  return <ParentPortalView data={data} />;
}
