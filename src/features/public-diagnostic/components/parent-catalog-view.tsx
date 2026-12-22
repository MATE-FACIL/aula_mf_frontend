import styles from '../public-diagnostic.module.css';
import { ParentHeader, SimulatedNotice } from './parent-nav';

const CATALOG = [
  { area: 'Matemáticas', name: 'Matemáticas por niveles', note: 'Pendiente de confirmar' },
  { area: 'Programación', name: 'Programación para niños', note: 'Pendiente de confirmar' },
  { area: 'Inteligencia Artificial', name: 'IA para estudiar', note: 'Pendiente de confirmar' },
  { area: 'Habilidades digitales', name: 'Habilidades digitales', note: 'Pendiente de confirmar' },
];

// Catálogo de módulos (informativo). Falta confirmar cuáles son gratuitos.
export function ParentCatalogView({ childName }: { childName: string }) {
  return (
    <div className={styles.portal}>
      <ParentHeader childName={childName} />
      <SimulatedNotice>lista informativa. Falta confirmar los módulos y cuáles son gratuitos.</SimulatedNotice>
      <section className={styles.card} aria-labelledby="catalogo">
        <h2 id="catalogo">Módulos de MATE FÁCIL ACADEMY</h2>
        <ul className={styles.catalog}>
          {CATALOG.map((item) => (
            <li key={item.name}>
              <span className={styles.tag}>{item.area}</span>
              <strong>{item.name}</strong>
              <small>{item.note}</small>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}