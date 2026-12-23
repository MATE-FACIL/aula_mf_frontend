import Link from 'next/link';
import { EmptyState, Kpi, ProgressBar, SectionTitle } from '@/components/ui/primitives';
import admin from '@/features/admin/components/admin.module.css';
import { SCHEDULE_TIME_ZONE } from '@/features/admin/schedule';
import { cn } from '@/lib/cn';
import { formatShortDate, formatTime } from '@/lib/time';
import { PROSPECT_FILTER_STATUS } from '@/features/diagnostic/admin-rules';
import { GRADES } from '@/types/diagnostic-admin';
import {
  PROSPECT_STATUS_NAME,
  SCHOOL_TYPE_NAME,
  STAGE_NAME,
  type ProspectDetail,
  type ProspectFilters,
  type ProspectListItem,
} from '@/types/diagnostic-admin';
import styles from './diagnostic-admin.module.css';
import { ProspectActions } from './prospect-actions';

// Vistas de solo lectura de los prospectos (SCRUM-86): lista con filtros y ficha. Solo el administrador las ve.

const tz = SCHEDULE_TIME_ZONE;
const when = (iso: string) => `${formatShortDate(iso, tz)} · ${formatTime(iso, tz)}`;
const ALL_GRADES = [...new Set([...GRADES.primary, ...GRADES.secondary])];

export function ProspectFilterForm({ filters }: { filters: ProspectFilters }) {
  return (
    <form method="get" className={styles.filters} aria-label="Filtrar prospectos">
      <label>Estado
        <select className="input" name="estado" defaultValue={filters.estado ?? ''}>
          <option value="">Todos</option>
          {PROSPECT_FILTER_STATUS.map((s) => <option key={s} value={s}>{PROSPECT_STATUS_NAME[s]}</option>)}
        </select>
      </label>
      <label>Etapa
        <select className="input" name="etapa" defaultValue={filters.etapa ?? ''}>
          <option value="">Todas</option>
          <option value="primary">{STAGE_NAME.primary}</option>
          <option value="secondary">{STAGE_NAME.secondary}</option>
        </select>
      </label>
      <label>Grado
        <select className="input" name="grado" defaultValue={filters.grado ?? ''}>
          <option value="">Todos</option>
          {ALL_GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </label>
      <label>Colegio
        <input className="input" name="colegio" maxLength={120} defaultValue={filters.colegio ?? ''} placeholder="Nombre del colegio" />
      </label>
      <button className="btn btn--primary" type="submit">Filtrar</button>
      <Link className="btn" href="/admin/prospectos">Limpiar</Link>
    </form>
  );
}

export function ProspectTable({ items }: { items: ProspectListItem[] }) {
  if (items.length === 0) return <EmptyState>No hay prospectos con estos filtros.</EmptyState>;
  return (
    <div className={admin.tableWrap}>
      <table className={admin.table}>
        <thead>
          <tr>
            <th>Alumno</th><th className={admin.num}>Edad</th><th>Etapa</th><th>Grado</th><th>Colegio</th>
            <th>Padre</th><th>DNI</th><th>Teléfono</th><th>Correo</th><th>Registro</th><th>Estado</th><th><span className="visually-hidden">Ficha</span></th>
          </tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id}>
              <td data-label="Alumno"><b>{p.studentName}</b></td>
              <td data-label="Edad" className={admin.num}>{p.age ?? '—'}</td>
              <td data-label="Etapa">{STAGE_NAME[p.stage]}</td>
              <td data-label="Grado">{p.grade}.º</td>
              <td data-label="Colegio">{SCHOOL_TYPE_NAME[p.schoolType]}<span className={admin.sub}>{p.schoolName}</span></td>
              <td data-label="Padre">{p.parentName}</td>
              <td data-label="DNI" className={admin.mono}>{p.dni ?? '—'}</td>
              <td data-label="Teléfono">{p.phone || '—'}</td>
              <td data-label="Correo">{p.email}</td>
              <td data-label="Registro">{when(p.registeredAt)}</td>
              <td data-label="Estado"><span className={admin.badge}>{PROSPECT_STATUS_NAME[p.status] ?? p.status}</span></td>
              <td data-label=""><Link className="btn btn--sm" href={`/admin/prospectos/${p.id}`}>Ver ficha</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ProspectDetailView({ prospect }: { prospect: ProspectDetail }) {
  const { exam, report } = prospect;
  return (
    <>
      <header className="page-header">
        <div>
          <h1>{prospect.studentName}</h1>
          <p>Prospecto · registrado el {when(prospect.registeredAt)}</p>
        </div>
        <span className={cn(admin.badge, styles.status)}>{PROSPECT_STATUS_NAME[prospect.status] ?? prospect.status}</span>
      </header>

      <div className="grid-2">
        <section className="card section" aria-labelledby="datos">
          <SectionTitle as="h2" title={<span id="datos">Datos</span>} />
          <dl className={styles.facts}>
            <dt>Edad</dt><dd>{prospect.age !== null ? `${prospect.age} años` : 'No registrada'}</dd>
            <dt>Etapa</dt><dd>{STAGE_NAME[prospect.stage]}</dd>
            <dt>Grado</dt><dd>{prospect.grade}.º</dd>
            <dt>Tipo de colegio</dt><dd>{SCHOOL_TYPE_NAME[prospect.schoolType]}</dd>
            <dt>Colegio</dt><dd>{prospect.schoolName}</dd>
            <dt>Padre o tutor</dt><dd>{prospect.parentName}</dd>
            <dt>DNI</dt><dd className={admin.mono}>{prospect.dni ?? 'No registrado'}</dd>
            <dt>Teléfono</dt><dd>{prospect.phone || 'No registrado'}</dd>
            <dt>Correo</dt><dd>{prospect.email}</dd>
          </dl>
        </section>

        <section className="card section" aria-labelledby="pdf">
          <SectionTitle as="h2" title={<span id="pdf">PDF y resultado</span>} />
          <ProspectActions prospectId={prospect.id} report={report} email={prospect.email} canGenerate={exam !== null} />
          {report.sentAt && <p className="small muted">Enviado a {report.sentTo} el {when(report.sentAt)}.</p>}
          {report.releasedAt && <p className="small muted">Liberado el {when(report.releasedAt)}.</p>}
        </section>
      </div>

      <section className="section" aria-labelledby="examen">
        <SectionTitle as="h2" title={<span id="examen">Examen</span>} />
        {!exam ? (
          <p className="card">El alumno todavía no terminó el examen.</p>
        ) : (
          <>
            <div className={styles.kpis}>
              <Kpi label="Puntaje" value={exam.score} hint="de 0 a 100" />
              <Kpi label="Nivel" value={exam.level.label} hint="según el puntaje total" />
              <Kpi label="Aciertos" value={`${exam.answers.filter((a) => a.isCorrect).length} de ${exam.answers.length}`} />
            </div>

            <div className="card section" aria-labelledby="niveles">
              <SectionTitle as="h3" title={<span id="niveles">Aciertos por nivel</span>} />
              {exam.levels.map((l) => (
                <div key={l.level} className={styles.levelRow}>
                  <span>{l.label}</span>
                  <ProgressBar value={l.total ? (l.correct * 100) / l.total : 0} label={`Aciertos de ${l.label}`} />
                  <span className="small">{l.correct} de {l.total}</span>
                </div>
              ))}
            </div>

            <div className="grid-2">
              <section className="card section" aria-labelledby="fortalezas">
                <SectionTitle as="h3" title={<span id="fortalezas">Fortalezas</span>} />
                {prospect.strengths.length ? <ul className={styles.list}>{prospect.strengths.map((s) => <li key={s}>{s}</li>)}</ul> : <p className="small muted">Sin fortalezas claras todavía.</p>}
              </section>
              <section className="card section" aria-labelledby="debilidades">
                <SectionTitle as="h3" title={<span id="debilidades">Debilidades</span>} />
                {prospect.weaknesses.length ? <ul className={styles.list}>{prospect.weaknesses.map((s) => <li key={s}>{s}</li>)}</ul> : <p className="small muted">Sin debilidades marcadas.</p>}
              </section>
            </div>

            <div className={admin.tableWrap}>
              <table className={admin.table}>
                <thead><tr><th>#</th><th>Pregunta</th><th>Nivel</th><th>Respondió</th><th>Correcta</th><th>Resultado</th></tr></thead>
                <tbody>
                  {exam.answers.map((a) => (
                    <tr key={a.number}>
                      <td data-label="#">{a.number}</td>
                      <td data-label="Pregunta">{a.prompt}</td>
                      <td data-label="Nivel">{a.levelLabel}</td>
                      <td data-label="Respondió">{a.answer ?? 'No lo sé'}</td>
                      <td data-label="Correcta">{a.correctAnswer}</td>
                      <td data-label="Resultado">{a.isCorrect ? 'Acierto' : 'Error'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section className="card section" aria-labelledby="historial">
        <SectionTitle as="h2" title={<span id="historial">Historial</span>} />
        {prospect.history.length ? (
          <ul className={styles.history}>
            {prospect.history.map((h, i) => (
              <li key={`${h.at}-${i}`}><b>{when(h.at)}</b> · {h.event}{h.detail && <> · {h.detail}</>}</li>
            ))}
          </ul>
        ) : <p className="small muted">Sin movimientos todavía.</p>}
      </section>
    </>
  );
}
