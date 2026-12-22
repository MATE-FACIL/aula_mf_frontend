import type { Metadata } from 'next';
import { ParentSignInForm } from '@/features/public-diagnostic/components/parent-sign-in-form';
import { PublicShell } from '@/features/public-diagnostic/components/public-shell';
import styles from '@/features/public-diagnostic/public-diagnostic.module.css';

export const metadata: Metadata = { title: 'Entrar como padre' };

export default function PadreIngresoPage() {
  return (
    <PublicShell>
      <div className={styles.register}>
        <header className={styles.hero}>
          <h1>Portal del padre</h1>
          <p>Entra con tu correo y el código de acceso que te dieron al registrarte.</p>
        </header>
        <section className={styles.card}><ParentSignInForm /></section>
      </div>
    </PublicShell>
  );
}