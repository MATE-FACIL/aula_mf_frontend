import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { RegistrationForm } from '@/features/public-diagnostic/components/registration-form';
import styles from '@/features/public-diagnostic/public-diagnostic.module.css';

export const metadata: Metadata = { title: 'Prueba de entrada' };

// Registro público del padre (SCRUM-48). No requiere cuenta.
export default function RegistroPage() {
  return (
    <div className={styles.register}>
      <figure className={styles.cover}>
        <Image src="/diagnostico/portada.svg" alt="Ilustración de matemáticas para primaria y secundaria" width={1200} height={400} unoptimized priority className={styles.coverImg} />
      </figure>
      <header className={styles.hero}>
        <h1>Prueba de entrada</h1>
        <p>Regístrate para saber desde qué nivel de Matemáticas empieza tu hijo. Son 20 preguntas y tiene 1 hora.</p>
      </header>
      <RegistrationForm />
      <p className={styles.muted}>¿Ya te registraste? <Link className="link" href="/prueba-de-entrada/examen">Entra al examen</Link></p>
    </div>
  );
}
