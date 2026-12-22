import 'server-only';
import { apiRequest } from '@/lib/http/api-client';
import { ApiError } from '@/lib/http/errors';
import type { Services } from '../contracts';
import { httpAdmin } from './admin';
import { fetchTasks, httpAssignments } from './assignments';
import { httpDiagnostic } from './diagnostic';
import { httpDiagnosticAdmin } from './diagnostic-admin';
import { backendAuth } from './auth';
import { fetchLiveSchedule } from './classes';
import { fetchStudentAttendance } from './student-attendance';
import { httpConsent } from './consent';
import { fetchChildren } from './family';
import { httpAssessments } from './assessments';
import { httpPractice } from './practice';
import { httpStudentContent } from './student-content';
import { httpTeacher } from './teacher';
import { enc } from './shared';

// Implementación contra la API .NET. Cada método es una llamada fina: la lógica de negocio
// (corrección, límites de tiempo, reglas del tutor) vive en el backend.
// Autenticación y administración usan endpoints que YA existen en el backend; el resto de rutas
// son la PROPUESTA de contrato para el equipo .NET (ver README › «Contrato de la API»).

export const httpServices: Services = {
  auth: backendAuth,
  admin: httpAdmin,
  practice: httpPractice,
  teacher: httpTeacher,
  diagnostic: httpDiagnostic,
  diagnosticAdmin: httpDiagnosticAdmin,
  studentContent: httpStudentContent,
  assignments: httpAssignments,

  students: {
    getProfile: ({ token }) => apiRequest('/students/me', { token }),
    getDashboard: ({ token }) => apiRequest('/students/me/dashboard', { token }),
    getLearningPath: ({ token }) => apiRequest('/students/me/learning-path', { token }),
    getAchievements: ({ token }) => apiRequest('/students/me/achievements', { token }),
  },

  notifications: {
    list: ({ token }) => apiRequest('/notifications', { token }),
    markAllRead: ({ token }) => apiRequest('/notifications/read-all', { method: 'POST', token }),
  },

  lessons: {
    getCurrentMathLesson: ({ token }) => apiRequest('/students/me/lessons/current?track=math', { token }),
    getCurrentLabLesson: ({ token }) => apiRequest('/students/me/lessons/current?track=lab', { token }),
    checkAnswer: ({ token }, exerciseId, answer, practice) =>
      apiRequest(`/practice/exercises/${enc(exerciseId)}/check`, { method: 'POST', token, body: { answer, ...practice } }),
  },

  tutor: {
    // El tutor real (LLM) puede tardar más: límite de tiempo propio.
    ask: ({ token }, request) => apiRequest('/tutor/ask', { method: 'POST', token, body: request, timeoutMs: 20_000 }),
  },

  assessments: httpAssessments,

  schedule: {
    // Clases, calendario (SCRUM-50/51/52), asistencia (SCRUM-53) y tareas (SCRUM-65/66) reales, en paralelo. Los materiales
    // sueltos aún no existen (están en las lecciones).
    getSchedule: async (ctx) => {
      const [live, attendance, tasks] = await Promise.all([fetchLiveSchedule(ctx), fetchStudentAttendance(ctx), fetchTasks(ctx)]);
      return { ...live, tasks, attendance: attendance.records, attendanceSummary: attendance.summary, materials: [] };
    },
    // La entrega real va por `assignments` (pantalla de la tarea): aquí no hay nada que enviar.
    submitTask: async () => {
      throw new ApiError('validation', 'Abre la tarea para entregarla.', 400);
    },
  },

  family: {
    getChildren: fetchChildren,
    // Mensajes y membresía aún no existen en el backend: esas secciones no se muestran a hijos reales.
    getMessages: async () => [],
    sendMessage: ({ token }, text) => apiRequest('/families/me/messages', { method: 'POST', token, body: { text } }),
    getMembership: async () => ({ plan: 'Por confirmar', detail: '', renewalLabel: '—', price: null }),
    ...httpConsent,
  },
};
