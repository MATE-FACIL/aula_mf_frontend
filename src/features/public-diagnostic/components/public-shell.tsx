import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';
import { ThemeToggle } from '@/features/theme/theme-toggle';
import styles from '../public-diagnostic.module.css';

// Marco sin menú para las pantallas públicas: no hay navegación hacia el aula del alumno.
export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <ThemeToggle floating />
      <header className={styles.topbar}>
        <Logo size="header" withLabel={false} />
      </header>
      <main className={styles.main}>{children}</main>
    </div>
  );
}
