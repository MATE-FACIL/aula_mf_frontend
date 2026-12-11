import 'server-only';
import { apiRequest } from '@/lib/http/api-client';
import { formatShortDate, formatShortWeekday, formatTime } from '@/lib/time';
import type { Task, TaskStatus } from '@/types/domain';
import type { StudentAssignment, StudentAssignmentStatus } from '@/types/assignments';
import type { AssignmentService, RequestContext } from '../contracts';
import { enc, nullOn403or404 } from './shared';

// Entrega de tareas real (SCRUM-65/66): el backend decide quién ve qué, el plazo, la versión que cuenta y la nota sobre 20.
// Las formas de la API coinciden con `types/assignments.ts`, así que aquí solo se arman las rutas. Una tarea, grupo o entrega
// que no es de quien pregunta responde 404 y se entrega como `null` (la pantalla muestra «no encontrada», sin pistas).

const TEACHER = '/teachers/me';
const STUDENT = '/students/me/assignments';

export const httpAssignments: AssignmentService = {
  listMine: ({ token }) => apiRequest<StudentAssignment[]>(STUDENT, { token }),
  getMine: ({ token }, id) => nullOn403or404(apiRequest(`${STUDENT}/${enc(id)}`, { token })),
  grantUpload: ({ token }, id, contentType, size) =>
    apiRequest(`${STUDENT}/${enc(id)}/uploads`, { method: 'POST', token, body: { contentType, size } }),
  submit: ({ token }, id, payload) =>
    apiRequest(`${STUDENT}/${enc(id)}/submission`, {
      method: 'PUT',
      token,
      body: { text: payload.text || null, fileId: payload.fileId, fileName: payload.fileName },
    }),

  listForGroup: ({ token }, offeringId) => nullOn403or404(apiRequest(`${TEACHER}/groups/${enc(offeringId)}/assignments`, { token })),
  getAssignment: ({ token }, id) => nullOn403or404(apiRequest(`${TEACHER}/assignments/${enc(id)}`, { token })),
  createAssignment: ({ token }, offeringId, payload) =>
    apiRequest(`${TEACHER}/groups/${enc(offeringId)}/assignments`, { method: 'POST', token, body: payload }),
  updateAssignment: ({ token }, id, payload) => apiRequest(`${TEACHER}/assignments/${enc(id)}`, { method: 'PUT', token, body: payload }),
  deleteAssignment: async ({ token }, id) => {
    await apiRequest(`${TEACHER}/assignments/${enc(id)}`, { method: 'DELETE', token });
  },
  listSubmissions: ({ token }, id) => nullOn403or404(apiRequest(`${TEACHER}/assignments/${enc(id)}/submissions`, { token })),
  getSubmission: ({ token }, id, studentUserId) =>
    nullOn403or404(apiRequest(`${TEACHER}/assignments/${enc(id)}/submissions/${enc(studentUserId)}`, { token })),
  grade: ({ token }, id, studentUserId, payload) =>
    apiRequest(`${TEACHER}/assignments/${enc(id)}/submissions/${enc(studentUserId)}/grade`, { method: 'PUT', token, body: payload }),
};

// ─── Puente con las pantallas que ya muestran «Task» (inicio y clases) ──────────────────────────────

const TASK_STATUS: Record<StudentAssignmentStatus, TaskStatus> = { pending: 'pending', overdue: 'pending', submitted: 'submitted', graded: 'reviewed' };

/** Una tarea real como la tarjeta de «Tareas»: sin formulario propio, lleva a su pantalla (`href`). */
export function toTask(item: StudentAssignment, timeZone: string): Task {
  const due = `${formatShortWeekday(item.dueAt, timeZone)} ${formatShortDate(item.dueAt, timeZone)} · ${formatTime(item.dueAt, timeZone)}`;
  const score = item.score === null ? '' : ` · ${String(item.score).replace('.', ',')} de 20`;
  const late = item.isLate ? ' · tardía' : item.status === 'overdue' ? ' · plazo vencido' : '';
  return {
    id: item.id,
    title: item.title,
    course: item.courseTitle,
    dueLabel: `${item.status === 'pending' || item.status === 'overdue' ? due : `Plazo ${due}`}${late}${score}`,
    status: TASK_STATUS[item.status],
    href: `/tareas/${item.id}`,
  };
}

/** Las tareas reales como «Task». Con `limit` (el inicio) se omiten las ya calificadas. */
export async function fetchTasks(ctx: RequestContext, limit?: number): Promise<Task[]> {
  const tasks = (await httpAssignments.listMine(ctx)).map((item) => toTask(item, ctx.user.timeZone));
  return limit ? tasks.filter((t) => t.status !== 'reviewed').slice(0, limit) : tasks;
}
