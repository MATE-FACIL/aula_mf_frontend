import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/ui/primitives';
import { ParentCatalogView } from '@/features/public-diagnostic/components/parent-catalog-view';
import { requireParentPortal } from '@/features/public-diagnostic/parent';

export const metadata: Metadata = { title: 'Catálogo · Portal del padre' };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const data = await requireParentPortal();
  return <ParentCatalogView childName={data.child.name} />;
}