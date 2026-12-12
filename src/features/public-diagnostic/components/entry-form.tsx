'use client';

import { useActionState } from 'react';
import { enterExamAction, type EntryState } from '../actions';
import styles from '../public-diagnostic.module.css';

// Ingreso al examen (SCRUM-47): correo del padre o código. No es una cuenta: solo abre el examen.

export function EntryForm({ notice }: { notice?: string }) {
  const [state, formAction, pending] = useActionState<EntryState, FormData>(enterExamAction, {});
  return (
    <section className={styles.card} aria-labelledby="ingreso-examen">
      <h2 id="ingreso-examen">Entrar al examen</h2>
      <p className={styles.muted}>Escribe el código de acceso que te dio tu papá o mamá, o el correo con el que se registró.</p>
      {notice && <p className={styles.notice} role="status">{notice}</p>}
      <form action={formAction} className={styles.form}>
        <label className="label">
          Correo del padre o código de acceso
          <input className="input" name="entry" autoComplete="off" autoCapitalize="characters" spellCheck={false} required aria-describedby="entry-help" />
        </label>
        <p id="entry-help" className={styles.muted}>Con el código, pon las 8 letras o números. Puedes escribirlo con guion.</p>
        {state.error && <p className={styles.error} role="alert">{state.error}</p>}
        <button type="submit" className="btn btn--primary btn--lg" disabled={pending} aria-busy={pending}>
          {pending ? 'Entrando…' : 'Entrar al examen'}
        </button>
      </form>
    </section>
  );
}
