import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/ui/primitives';
import { ParentEvaluationView } from '@/features/public-diagnostic/components/parent-evaluation-view';
import { requireParentPortal } from '@/features/public-diagnostic/parent';

export const metadata: Metadata = { title: 'Evaluaciones · Portal del padre' };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const data = await requireParentPortal();
  return <ParentEvaluationView data={data} childName={data.child.name} />;
}