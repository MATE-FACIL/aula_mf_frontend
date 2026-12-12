import Link from 'next/link';
import { parentSignOutAction } from '../actions';
import styles from '../public-diagnostic.module.css';

const ITEMS: [string, string][] = [
  ['/padre', 'Inicio'],
  ['/padre/evaluaciones', 'Evaluaciones'],
  ['/padre/matricula', 'Matrícula'],
  ['/padre/pagos', 'Pagos'],
  ['/padre/catalogo', 'Catálogo'],
];

/** Encabezado y menú del portal del padre. Cada subpágina lo usa. */
export function ParentHeader({ childName }: { childName: string }) {
  return (
    <>
      <header className={styles.portalHead}>
        <div>
          <h1>Portal del padre</h1>
          <p className={styles.muted}>Tu hijo o hija: {childName}</p>
        </div>
        <form action={parentSignOutAction}><button type="submit" className="btn">Salir</button></form>
      </header>
      <nav aria-label="Portal del padre" style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
        {ITEMS.map(([href, label]) => (
          <Link key={href} href={href} className="btn">{label}</Link>
        ))}
      </nav>
    </>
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