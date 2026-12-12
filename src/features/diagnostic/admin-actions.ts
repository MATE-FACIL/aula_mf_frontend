'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import type { AdminActionState } from '@/features/admin/actions';
import { isUuid } from '@/features/admin/validation';
import { enforceLimit, limiters, runAction } from '@/server/action-utils';
import { requireSession, type Session } from '@/server/auth/dal';
import { services } from '@/services';
import { parseQuestionForm } from './admin-rules';

// Server Actions del diagnóstico en el panel del administrador (SCRUM-85/86/87). Cada una:
//  1. verifica en el servidor que la sesión es de un administrador,
//  2. aplica el límite de frecuencia del panel antes de llamar a la API,
//  3. llama a la API y con `refresh()` devuelve la página actualizada.

const BAD_REQUEST: AdminActionState = { error: 'La solicitud no es válida. Recarga la página e inténtalo otra vez.' };

async function adminMutation(mutation: (ctx: Session) => Promise<AdminActionState | void>): Promise<AdminActionState> {
  const result = await runAction(async () => {
    const ctx = await requireSession('admin');
    enforceLimit(limiters.admin, ctx.user.id);
    return (await mutation(ctx)) ?? {};
  });
  return result.ok ? { ...result.data, at: Date.now() } : { error: result.error, at: Date.now() };
}

// ─── SCRUM-85: preguntas ───────────────────────────────────────────────

/** Alta o edición de una pregunta: se reenvía la lista completa de la etapa con el cambio. */
export async function saveQuestionAction(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  return adminMutation(async (ctx) => {
    const parsed = parseQuestionForm(form);
    if (!parsed.ok) return { error: parsed.error };
    const question = parsed.value;
    const list = await services.diagnosticAdmin.listQuestions(ctx, question.stage);
    const editing = question.id !== undefined;
    if (editing && !list.some((q) => q.id === question.id)) return { error: 'La pregunta ya no existe. Recarga la página.' };
    const next = editing ? list.map((q) => (q.id === question.id ? question : q)) : [...list, question];
    await services.diagnosticAdmin.saveQuestions(ctx, question.stage, next);
    refresh();
    return { message: editing ? 'Pregunta actualizada.' : 'Pregunta agregada.' };
  });
}

export async function deleteQuestionAction(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  return adminMutation(async (ctx) => {
    const stage = form.get('stage');
    const id = form.get('id');
    if (!isUuid(id) || (stage !== 'primary' && stage !== 'secondary')) return BAD_REQUEST;
    const list = await services.diagnosticAdmin.listQuestions(ctx, stage);
    await services.diagnosticAdmin.saveQuestions(ctx, stage, list.filter((q) => q.id !== id));
    refresh();
    return { message: 'Pregunta eliminada.' };
  });
}

/** Publica las filas válidas de la vista previa y vuelve a la lista de preguntas. */
export async function publishImportAction(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  return adminMutation(async (ctx) => {
    const importId = form.get('importId');
    if (!isUuid(importId)) return BAD_REQUEST;
    const { published } = await services.diagnosticAdmin.publishImport(ctx, importId);
    refresh();
    redirect(`/admin/diagnosticos/preguntas?publicadas=${published}`);
  });
}

// ─── SCRUM-86/87: prospectos y reporte ─────────────────────────────────

async function prospectMutation(form: FormData, message: string, run: (ctx: Session, prospectId: string) => Promise<unknown>) {
  return adminMutation(async (ctx) => {
    const prospectId = form.get('prospectId');
    if (!isUuid(prospectId)) return BAD_REQUEST;
    await run(ctx, prospectId);
    refresh();
    return { message };
  });
}

export async function generateReportAction(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  return prospectMutation(form, 'PDF generado.', (ctx, id) => services.diagnosticAdmin.generateReport(ctx, id));
}

/** Envío manual por correo al padre. Solo se llama después de la confirmación del administrador. */
export async function sendReportAction(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  return prospectMutation(form, 'PDF enviado al correo del padre.', (ctx, id) => services.diagnosticAdmin.sendReport(ctx, id));
}

export async function releaseResultAction(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  return prospectMutation(form, 'Resultado liberado: el padre ya lo puede ver en su portal.', (ctx, id) =>
    services.diagnosticAdmin.releaseResult(ctx, id),
  );
}
