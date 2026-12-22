import styles from '../public-diagnostic.module.css';
import type { ParentPortal } from '../types';
import { ParentHeader, SimulatedNotice } from './parent-nav';

// Pagos (SCRUM-89). Por ahora el pago es un voucher (captura) que sube el administrador. Simulado.
export function ParentPaymentsView({ data, childName }: { data: ParentPortal; childName: string }) {
  return (
    <div className={styles.portal}>
      <ParentHeader childName={childName} />
      <SimulatedNotice>no hay pagos reales todavía. Aquí aparecerán los vouchers que suba el administrador.</SimulatedNotice>
      <section className={styles.card} aria-labelledby="vouchers">
        <h2 id="vouchers">Vouchers de {data.child.name}</h2>
        <p className={styles.muted}>Aún no hay vouchers cargados.</p>
      </section>
    </div>
  );
}