'use client';

import { useState } from 'react';
import type { RegistrationResult } from '../types';
import { startExamWithCodeAction } from '../actions';
import styles from '../public-diagnostic.module.css';

// Pantalla que sigue al registro (SCRUM-48): muestra el código y deja decidir. El registro NO inicia el examen.

export function AccessCodePanel({ result }: { result: RegistrationResult }) {
  const [later, setLater] = useState(false);
  const code = `${result.accessCode.slice(0, 4)}-${result.accessCode.slice(4)}`;

  return (
    <section className={styles.card} aria-labelledby="registro-listo">
      <h2 id="registro-listo">¡Registro listo!</h2>
      <p>Guarda este código de acceso. Vale 1 mes.</p>
      <p className={styles.code} aria-label={`Código de acceso ${result.accessCode.split('').join(' ')}`}>{code}</p>
      <p className={styles.muted}>Registrarte no empieza el examen. Tú decides cuándo empieza.</p>

      {later ? (
        <div className={styles.notice} role="status">
          <p>Cuando quieras, entra a <strong>Prueba de entrada</strong> con este código o con el correo del padre. Vale 1 mes.</p>
        </div>
      ) : (
        <div className={styles.actions}>
          <form action={startExamWithCodeAction}>
            <input type="hidden" name="accessCode" value={result.accessCode} />
            <button type="submit" className="btn btn--primary btn--lg">Empezar el examen ahora</button>
          </form>
          <button type="button" className="btn btn--lg" onClick={() => setLater(true)}>Volver después</button>
        </div>
      )}
    </section>
  );
}
