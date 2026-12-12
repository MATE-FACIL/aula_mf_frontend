import 'server-only';
import { apiRequest } from '@/lib/http/api-client';
import { ApiError } from '@/lib/http/errors';
import type { PublicDiagnosticApi } from './api';
import type { ExamAttempt, ExamSession, RegistrationResult } from './types';

// Contrato con la API .NET (rutas bajo API_BASE_URL, que incluye /api/v1). Sin token: son rutas públicas.
// Pendiente del backend: PUT .../student-email (correo del alumno de 13+) y el portal del padre.

const pending = (): never => {
  throw new ApiError('unavailable', 'El portal del padre aún no está disponible.', 503);
};

export const httpPublicDiagnostic: PublicDiagnosticApi = {
  register: (input) => apiRequest<RegistrationResult>('/public/diagnostics/registrations', { method: 'POST', body: input }),
  startSession: (entry) => apiRequest<ExamSession>('/public/diagnostics/session', { method: 'POST', body: entry }),
  getAttempt: (attemptId) =>
    apiRequest<ExamAttempt>(`/public/diagnostics/attempts/${encodeURIComponent(attemptId)}`).catch((error) => {
      if (error instanceof ApiError && error.code === 'not_found') return null;
      throw error;
    }),
  saveAnswer: async (attemptId, questionId, optionIndex) => {
    await apiRequest(`/public/diagnostics/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(questionId)}`, {
      method: 'PUT',
      body: { optionIndex },
    });
  },
  saveStudentEmail: async (attemptId, email) => {
    await apiRequest(`/public/diagnostics/attempts/${encodeURIComponent(attemptId)}/student-email`, { method: 'PUT', body: { email } });
  },
  submit: async (attemptId) => {
    await apiRequest(`/public/diagnostics/attempts/${encodeURIComponent(attemptId)}/submit`, { method: 'POST' });
  },
  parentSignIn: pending,
  parentPortal: pending,
};
