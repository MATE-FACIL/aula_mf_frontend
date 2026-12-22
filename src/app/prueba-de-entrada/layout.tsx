import { PublicShell } from '@/features/public-diagnostic/components/public-shell';

export default function PublicDiagnosticLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <PublicShell>{children}</PublicShell>;
}
