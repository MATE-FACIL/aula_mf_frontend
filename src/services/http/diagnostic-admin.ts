import 'server-only';
import { apiRequest, query } from '@/lib/http/api-client';
import type { DiagnosticAdminService } from '../contracts';
import { enc, nullOn404 } from './shared';

// Administración del diagnóstico (SCRUM-85/86/87) contra la API .NET. Solo el administrador llega aquí: el backend
// vuelve a verificar el rol en cada ruta.
//
// Rutas tomadas del contrato con el backend. Dos son propuestas de este frontend y hay que confirmarlas con el backend:
//  - PUT preguntas: cuerpo `{ questions }`.
//  - POST …/report/release (liberar el resultado para el portal del padre).

export const httpDiagnosticAdmin: DiagnosticAdminService = {
  listQuestions: ({ token }, stage) => apiRequest(`/diagnostics/questions/${enc(stage)}`, { token }),
  saveQuestions: ({ token }, stage, questions) =>
    apiRequest(`/diagnostics/questions/${enc(stage)}`, { method: 'PUT', token, body: { questions } }),
  uploadImport: ({ token }, file) => {
    const form = new FormData();
    form.set('file', file, file.name);
    return apiRequest('/admin/diagnostics/questions/import', { method: 'POST', token, body: form });
  },
  publishImport: ({ token }, importId) =>
    apiRequest(`/admin/diagnostics/questions/import/${enc(importId)}/publish`, { method: 'POST', token }),

  listProspects: ({ token }, filters) =>
    apiRequest(`/admin/prospects${query({ estado: filters.estado, etapa: filters.etapa, grado: filters.grado, colegio: filters.colegio })}`, { token }),
  getProspect: ({ token }, prospectId) => nullOn404(apiRequest(`/admin/prospects/${enc(prospectId)}`, { token })),
  generateReport: ({ token }, prospectId) =>
    apiRequest(`/admin/prospects/${enc(prospectId)}/report`, { method: 'POST', token }),
  sendReport: ({ token }, prospectId) =>
    apiRequest(`/admin/prospects/${enc(prospectId)}/report/send`, { method: 'POST', token }),
  releaseResult: ({ token }, prospectId) =>
    apiRequest(`/admin/prospects/${enc(prospectId)}/report/release`, { method: 'POST', token }),
};
