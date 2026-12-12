import { PublicShell } from '@/features/public-diagnostic/components/public-shell';

export default function PadreLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <PublicShell>{children}</PublicShell>;
}
