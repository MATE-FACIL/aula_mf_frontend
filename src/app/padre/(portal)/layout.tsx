import { AppShell } from '@/components/layout/app-shell';
import { parentSignOutAction } from '@/features/public-diagnostic/actions';

// Portal del padre con el mismo marco que el resto de la plataforma: menú a la izquierda.
export default function ParentPortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      area="parent"
      status={
        <form action={parentSignOutAction}>
          <button type="submit" className="btn">Salir</button>
        </form>
      }
    >
      {children}
    </AppShell>
  );
}