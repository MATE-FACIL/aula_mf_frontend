import { parentSignOutAction } from '../actions';
import { SCHOOL_TYPE_LABEL, STAGE_LABEL, type ParentPortalData } from '../types';
import styles from '../public-diagnostic.module.css';

const STATUS_TEXT: Record<ParentPortalData['examStatus'], string> = {
  registrado: 'Registrado. Tu hijo aún no empezó el examen.',
  iniciado: 'Examen en curso.',
  enviado: 'Examen enviado. El equipo lo revisará.',
};

// Portal del padre (SCRUM-48): datos del hijo, estado del examen, resultado cuando se libere y catálogo informativo.
export function ParentPortalView({ data }: { data: ParentPortalData }) {
  const { student } = data;
  return (
    <div className={styles.portal}>
      <header className={styles.portalHead}>
        <div>
          <h1>Hola, {data.guardian.name.split(' ')[0]}</h1>
          <p className={styles.muted}>Así va el diagnóstico de tu hijo.</p>
        </div>
        <form action={parentSignOutAction}><button type="submit" className="btn">Salir</button></form>
      </header>

      <section className={styles.card} aria-labelledby="datos-hijo">
        <h2 id="datos-hijo">Datos de tu hijo</h2>
        <dl className={styles.facts}>
          <div><dt>Nombre</dt><dd>{student.name}</dd></div>
          <div><dt>Etapa</dt><dd>{STAGE_LABEL[student.stage]}, {student.grade}.º</dd></div>
          <div><dt>Colegio</dt><dd>{student.schoolName} ({SCHOOL_TYPE_LABEL[student.schoolType]})</dd></div>
        </dl>
      </section>

      <section className={styles.card} aria-labelledby="estado-examen">
        <h2 id="estado-examen">Estado del examen</h2>
        <p>{STATUS_TEXT[data.examStatus]}</p>
      </section>

      <section className={styles.card} aria-labelledby="resultado">
        <h2 id="resultado">Resultado</h2>
        {data.result ? (
          <>
            <p>Nivel sugerido: <strong>{data.result.level}</strong></p>
            <ul>{data.result.topics.map((t) => <li key={t.name}>{t.name}: {t.percent} %</li>)}</ul>
          </>
        ) : (
          <p className={styles.muted}>Se mostrará aquí cuando el equipo libere el resultado.</p>
        )}
      </section>

      <section className={styles.card} aria-labelledby="catalogo">
        <h2 id="catalogo">Módulos de MATE FÁCIL ACADEMY</h2>
        <p className={styles.muted}>Informativo. Son los módulos a los que tendrá acceso cuando su hijo estudie. Falta confirmar cuáles son gratuitos.</p>
        <ul className={styles.catalog}>
          {data.catalog.map((item) => (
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
