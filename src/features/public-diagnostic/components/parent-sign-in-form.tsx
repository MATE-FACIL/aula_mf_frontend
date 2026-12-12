'use client';

import { useActionState } from 'react';
import { parentSignInAction, type ParentSignInState } from '../actions';
import styles from '../public-diagnostic.module.css';

// Ingreso del padre con su correo. PENDIENTE: el método definitivo no está decidido.
// Hoy: correo sin código (solo modo de prueba). Propuesta: código de un solo uso enviado al correo (SCRUM-48).

export function ParentSignInForm() {
  const [state, formAction, pending] = useActionState<ParentSignInState, FormData>(parentSignInAction, {});
  return (
    <form action={formAction} className={styles.form}>
      <div className={styles.notice} role="note">
        <strong>Método de ingreso pendiente de decisión.</strong> Esta pantalla es de prueba: no la uses con datos reales.
      </div>
      <label className="label">
        Correo del padre o tutor
        <input className="input" name="email" type="email" inputMode="email" autoComplete="email" required />
      </label>
      {state.error && <p className={styles.error} role="alert">{state.error}</p>}
      <button type="submit" className="btn btn--primary btn--lg" disabled={pending} aria-busy={pending}>{pending ? 'Entrando…' : 'Entrar'}</button>
    </form>
  );
}
