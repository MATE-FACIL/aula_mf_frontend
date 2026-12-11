'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import type { AdminActionState } from '@/features/admin/actions';
import { isUuid } from '@/features/admin/validation';
import { ApiError } from '@/lib/http/errors';
import { cleanText, enforceLimit, limiters, runAction, type ActionResult } from '@/server/action-utils';
import { requireSession } from '@/server/auth/dal';
import { services } from '@/services';
import { ASSIGNMENT_FEEDBACK_MAX, ASSIGNMENT_FILE_TYPES, ASSIGNMENT_MAX_FILE_BYTES, ASSIGNMENT_TEXT_MAX, type StudentAssignmentDetail, type AssignmentUploadGrant } from '@/types/assignments';
import { parseAssignmentPayload, parseScore } from './rules';

// Entrega y calificación de tareas (SCRUM-65/66). Cada acción valida la forma de lo que llega del navegador y limita la
// frecuencia ANTES de llamar al backend; el backend vuelve a validar todo y es quien decide permisos, plazo y versión.

const bad = (message = 'La solicitud no es válida. Recarga la página e inténtalo otra vez.') => new ApiError('validation', message, 400, undefined, message);

// ─── Alumno ────────────────────────────────────────────────────────────

/** Permiso de corta vida para subir UN archivo directo al almacenamiento. El archivo no pasa por el aula. */
export async function requestUploadAction(assignmentId: string, contentType: string, size: number): Promise<ActionResult<AssignmentUploadGrant>> {
  return runAction(async () => {
    if (!isUuid(assignmentId)) throw bad();
    if (!(ASSIGNMENT_FILE_TYPES as readonly string[]).includes(contentType)) throw bad('Solo se aceptan PDF, imágenes (PNG, JPG o WebP) y archivos ZIP.');
    if (!Number.isInteger(size) || size <= 0 || size > ASSIGNMENT_MAX_FILE_BYTES) throw bad('El archivo está vacío o pesa más de 10 MB.');
    const ctx = await requireSession('student');
    enforceLimit(limiters.submissions, ctx.user.id);
    return services.assignments.grantUpload(ctx, assignmentId, contentType, size);
  });
}

/** Entrega (o reemplaza la entrega de) la tarea: texto, un archivo ya subido con su permiso, o ambos. */
export async function submitAssignmentAction(assignmentId: string, text: string, fileId: string | null, fileName: string | null): Promise<ActionResult<StudentAssignmentDetail>> {
  return runAction(async () => {
    if (!isUuid(assignmentId) || (fileId !== null && !isUuid(fileId))) throw bad();
    const ctx = await requireSession('student');
    enforceLimit(limiters.submissions, ctx.user.id);
    const result = await services.assignments.submit(ctx, assignmentId, {
      text: cleanText(text, ASSIGNMENT_TEXT_MAX),
      fileId,
      fileName: fileId ? cleanText(fileName, 200) || null : null,
    });
    refresh();
    return result;
  });
}

// ─── Profesor ──────────────────────────────────────────────────────────

async function teacherMutation(mutation: (ctx: Awaited<ReturnType<typeof requireSession>>) => Promise<AdminActionState>): Promise<AdminActionState> {
  const result = await runAction(async () => {
    const ctx = await requireSession('teacher');
    enforceLimit(limiters.teacher, ctx.user.id);
    return mutation(ctx);
  });
  return result.ok ? { ...result.data, at: Date.now() } : { error: result.error, at: Date.now() };
}

const BAD_REQUEST: AdminActionState = { error: 'La solicitud no es válida. Recarga la página e inténtalo otra vez.' };

/** Crea (con `offeringId`) o actualiza (con `assignmentId`) la tarea; al crear lleva a su pantalla. */
export async function saveAssignmentAction(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  const payload = parseAssignmentPayload(form.get('payload'));
  const offeringId = form.get('offeringId');
  const assignmentId = form.get('assignmentId');
  if (!payload || (offeringId ? !isUuid(offeringId) : !isUuid(assignmentId))) return { ...BAD_REQUEST, at: Date.now() };

  const state = await teacherMutation(async (ctx) => {
    if (offeringId) {
      const created = await services.assignments.createAssignment(ctx, String(offeringId), payload);
      return { redirectTo: `/profesor/tareas/${created.id}?creada=1` };
    }
    await services.assignments.updateAssignment(ctx, String(assignmentId), payload);
    refresh();
    return { message: 'Tarea guardada.' };
  });
  if (state.redirectTo) redirect(state.redirectTo);
  return state;
}

export async function deleteAssignmentAction(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  const assignmentId = form.get('assignmentId');
  const offeringId = form.get('offeringId');
  if (!isUuid(assignmentId) || !isUuid(offeringId)) return { ...BAD_REQUEST, at: Date.now() };

  const state = await teacherMutation(async (ctx) => {
    await services.assignments.deleteAssignment(ctx, String(assignmentId));
    return { redirectTo: `/profesor/grupos/${offeringId}?borrada=1` };
  });
  if (state.redirectTo) redirect(state.redirectTo);
  return state;
}

/** Califica (o corrige la nota de) una entrega: de 0 a 20, con un comentario opcional. */
export async function gradeSubmissionAction(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  const assignmentId = form.get('assignmentId');
  const studentUserId = form.get('studentUserId');
  const score = parseScore(String(form.get('score') ?? ''));
  if (!isUuid(assignmentId) || !isUuid(studentUserId)) return { ...BAD_REQUEST, at: Date.now() };
  if (score === null) return { error: 'La nota debe ser un número de 0 a 20, con un decimal como máximo (por ejemplo 15,5).', at: Date.now() };

  return teacherMutation(async (ctx) => {
    await services.assignments.grade(ctx, String(assignmentId), String(studentUserId), { score, feedback: cleanText(form.get('feedback'), ASSIGNMENT_FEEDBACK_MAX) });
    refresh();
    return { message: 'Nota guardada.' };
  });
}
