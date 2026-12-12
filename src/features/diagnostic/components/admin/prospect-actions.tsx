'use client';

import { ActionForm, SubmitButton } from '@/features/admin/components/action-form';
import { generateReportAction, releaseResultAction, sendReportAction } from '@/features/diagnostic/admin-actions';
import type { ProspectReport } from '@/types/diagnostic-admin';
import styles from './diagnostic-admin.module.css';

// Acciones del administrador sobre el PDF y el resultado (SCRUM-87). Tres decisiones separadas:
//  1. generar el PDF, 2. enviarlo por correo al padre (manual), 3. liberar el resultado en el portal del padre.
// Ninguna se hace sola: cada una pide confirmación.

export function ProspectActions({ prospectId, report, email, canGenerate }: { prospectId: string; report: ProspectReport; email: string; canGenerate: boolean }) {
  return (
    <div className={styles.pdf}>
      {!report.generated ? (
        canGenerate ? (
          <ActionForm action={generateReportAction}>
            <input type="hidden" name="prospectId" value={prospectId} />
            <SubmitButton className="btn--primary" pendingLabel="Generando PDF…">Generar PDF</SubmitButton>
          </ActionForm>
        ) : (
          <p className="small muted">El PDF se puede generar cuando el alumno termine el examen.</p>
        )
      ) : (
        <div className={styles.actions}>
          {report.pdfUrl && <a className="btn" href={report.pdfUrl} target="_blank" rel="noopener noreferrer">Abrir PDF</a>}
          <ActionForm
            action={sendReportAction}
            confirmMessage={`¿Enviar el PDF por correo a ${email}? El envío es manual: confirma solo si el PDF ya está revisado.`}
          >
            <input type="hidden" name="prospectId" value={prospectId} />
            <SubmitButton>{report.sentTo ? 'Reenviar PDF por correo' : 'Enviar PDF al padre por correo'}</SubmitButton>
          </ActionForm>
        </div>
      )}

      {report.generated && (
        report.released ? (
          <p className="small"><b>Resultado liberado</b> en el portal del padre.</p>
        ) : (
          <ActionForm
            action={releaseResultAction}
            confirmMessage="¿Liberar el resultado para que el padre lo vea en su portal? Esto no envía correo: el envío sigue siendo manual."
          >
            <input type="hidden" name="prospectId" value={prospectId} />
            <SubmitButton>Liberar resultado en el portal del padre</SubmitButton>
          </ActionForm>
        )
      )}
    </div>
  );
}
