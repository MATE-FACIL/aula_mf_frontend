'use client';

import { useActionState } from 'react';
import { parentSignInAction, type ParentSignInState } from '../actions';
import styles from '../public-diagnostic.module.css';

// Ingreso del padre: correo + código de acceso de 6 caracteres (el que se mostró al registrar). Sin correo saliente.
export function ParentSignInForm() {
  const [state, formAction, pending] = useActionState<ParentSignInState, FormData>(parentSignInAction, {});
  return (
    <form action={formAction} className={styles.form}>
      <label className="label">
        Correo del padre o tutor
        <input className="input" name="email" type="email" inputMode="email" autoComplete="email" required />
      </label>
      <label className="label">
        Código de acceso
        <input className="input" name="accessCode" autoComplete="off" autoCapitalize="characters" spellCheck={false} required maxLength={12} aria-describedby="code-help" />
      </label>
      <p id="code-help" className={styles.muted}>Es el código de 6 caracteres que te dieron al registrarte. Puedes escribirlo con guion.</p>
      {state.error && <p className={styles.error} role="alert">{state.error}</p>}
      <button type="submit" className="btn btn--primary btn--lg" disabled={pending} aria-busy={pending}>{pending ? 'Entrando…' : 'Entrar al portal'}</button>
    </form>
  );
}