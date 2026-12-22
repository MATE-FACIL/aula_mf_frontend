import type { ParentPortal } from '../types';
import styles from '../public-diagnostic.module.css';
import { ParentHeader, SimulatedNotice } from './parent-nav';

// Matrícula (SCRUM-89). Simulado: la matrícula en línea y su pago llegan en la siguiente fase.
export function ParentEnrollmentView({ data, childName }: { data: ParentPortal; childName: string }) {
  const steps = [
    { label: 'Diagnóstico de entrada', done: data.exam.state === 'finished' },
    { label: 'Pago por voucher (lo sube el administrador)', done: false },
    { label: 'Matrícula confirmada por el equipo', done: data.enrolled },
  ];
  return (
    <div className={styles.portal}>
      <ParentHeader childName={childName} />
      <SimulatedNotice>esta pantalla no guarda nada. La matrícula en línea se conecta en la siguiente fase.</SimulatedNotice>
      <section className={styles.card} aria-labelledby="pasos-matricula">
        <h2 id="pasos-matricula">Pasos para matricular a {data.child.name}</h2>
        <ol>
          {steps.map((step) => (
            <li key={step.label}>{step.done ? '✔ ' : '○ '}{step.label}</li>
          ))}
        </ol>
        <button type="button" className="btn btn--lg" disabled>Solicitar matrícula (próximamente)</button>
      </section>
    </div>
  );
}