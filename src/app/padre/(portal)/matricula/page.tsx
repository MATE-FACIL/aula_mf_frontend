import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/ui/primitives';
import { ParentEnrollmentView } from '@/features/public-diagnostic/components/parent-enrollment-view';
import { requireParentPortal } from '@/features/public-diagnostic/parent';

export const metadata: Metadata = { title: 'Matrícula · Portal del padre' };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const data = await requireParentPortal();
  return <ParentEnrollmentView data={data} childName={data.child.name} />;
}