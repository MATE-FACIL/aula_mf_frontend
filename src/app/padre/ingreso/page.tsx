import type { Metadata } from 'next';
import { ParentSignInForm } from '@/features/public-diagnostic/components/parent-sign-in-form';
import { publicDiagnosticIsMock } from '@/features/public-diagnostic/service';
import styles from '@/features/public-diagnostic/public-diagnostic.module.css';

export const metadata: Metadata = { title: 'Entrar como padre' };

export default function PadreIngresoPage() {
  return (
    <div className={styles.register}>
      <header className={styles.hero}>
        <h1>Portal del padre</h1>
        <p>Entra con tu correo para ver el estado del examen de tu hijo.</p>
      </header>
      {publicDiagnosticIsMock ? (
        <section className={styles.card}><ParentSignInForm /></section>
      ) : (
        <p className={styles.notice} role="status">El portal del padre aún no está disponible en este entorno.</p>
      )}
    </div>
  );
}
