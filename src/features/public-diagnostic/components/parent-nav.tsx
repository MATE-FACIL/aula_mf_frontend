import styles from '../public-diagnostic.module.css';

/** Encabezado de cada pantalla del portal. El menú está en la barra lateral del marco. */
export function ParentHeader({ childName }: { childName: string }) {
  return (
    <header className={styles.portalHead}>
      <div>
        <h1>Portal del padre</h1>
        <p className={styles.muted}>Tu hijo o hija: {childName}</p>
      </div>
    </header>
  );
}

/** Aviso para los módulos que todavía no tienen backend: se ven, pero no guardan nada. */
export function SimulatedNotice({ children }: { children: React.ReactNode }) {
  return (
    <p className={styles.notice} role="note">
      <strong>Vista de prueba.</strong> {children}
    </p>
  );
}