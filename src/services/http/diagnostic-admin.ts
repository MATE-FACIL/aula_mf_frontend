import 'server-only';
import { ApiError } from '@/lib/http/errors';
import { apiRequest, query } from '@/lib/http/api-client';
import {
  importPreviewFromApi,
  prospectDetailFromApi,
  prospectFromApi,
  questionFromApi,
  questionToApi,
  type ApiImportPreview,
  type ApiProspectDetail,
  type ApiProspectSummary,
  type ApiQuestion,
} from '@/features/diagnostic/admin-mappers';
import { filterProspects } from '@/features/diagnostic/admin-rules';
import type { ProspectListItem } from '@/types/diagnostic-admin';
import type { DiagnosticAdminService } from '../contracts';
import { enc, nullOn404 } from './shared';

// Administración del diagnóstico (SCRUM-85/86/87) contra la API .NET real. Solo el administrador: el backend vuelve a
// verificar el rol en cada ruta. Las formas se traducen en diagnostic-admin/mappers (ver ahí los nombres de campo).
//
// Notas del contrato real:
//  - La API no tiene borrado de preguntas: el panel solo crea y edita.
//  - Las listas de prospectos no filtran por colegio ni grado: se piden todas las páginas y se filtra aquí.
//  - El PDF requiere la sesión: se abre por un enlace del propio panel (ruta /admin/prospectos/[id]/pdf).

const LIST_PAGE_SIZE = 100;
const MAX_LIST_PAGES = 50;

/** Ruta del panel que sirve el PDF con la sesión del administrador. */
const pdfPath = (id: string) => `/admin/prospectos/${enc(id)}/pdf`;

async function prospectOrThrow(token: string, id: string) {
  const detail = await nullOn404(apiRequest<ApiProspectDetail>(`/admin/prospects/${enc(id)}`, { token }));
  if (!detail) throw new ApiError('not_found', 'Prospecto no encontrado', 404);
  return prospectDetailFromApi(detail, pdfPath);
}

export const httpDiagnosticAdmin: DiagnosticAdminService = {
  listQuestions: async ({ token }, stage) => {
    const list = await apiRequest<ApiQuestion[]>(`/admin/diagnostics/questions${query({ stage })}`, { token });
    return list.filter((q) => q.stage === stage).map(questionFromApi);
  },

  saveQuestion: async ({ token }, question) => {
    const body = questionToApi(question);
    const saved = question.id
      ? await apiRequest<ApiQuestion>(`/admin/diagnostics/questions/${enc(question.id)}`, { method: 'PUT', token, body })
      : await apiRequest<ApiQuestion>('/admin/diagnostics/questions', { method: 'POST', token, body });
    // La API devuelve la pregunta guardada; si la respuesta no trae el cuerpo, se devuelve lo que se envió.
    return saved && typeof saved === 'object' && 'id' in saved ? questionFromApi(saved) : { ...question, id: question.id ?? '' };
  },

  uploadImport: async ({ token }, file, group) => {
    const form = new FormData();
    form.set('file', file, file.name);
    form.set('schoolType', group.schoolType);
    form.set('stage', group.stage);
    form.set('grade', String(group.grade));
    const preview = await apiRequest<ApiImportPreview>('/admin/diagnostics/questions/import', { method: 'POST', token, body: form });
    return importPreviewFromApi(preview, file.name);
  },

  publishImport: async ({ token }, importId) => {
    const result = await apiRequest<{ published?: number; count?: number } | undefined>(
      `/admin/diagnostics/questions/import/${enc(importId)}/publish`,
      { method: 'POST', token },
    );
    return { published: result?.published ?? result?.count ?? 0 };
  },

  listProspects: async ({ token }, filters) => {
    const items: ProspectListItem[] = [];
    for (let page = 1; page <= MAX_LIST_PAGES; page++) {
      const response = await apiRequest<{ items: ApiProspectSummary[]; total: number }>(
        `/admin/prospects${query({ page, pageSize: LIST_PAGE_SIZE })}`,
        { token },
      );
      items.push(...response.items.map(prospectFromApi));
      if (response.items.length === 0 || items.length >= response.total) break;
    }
    return filterProspects(items, filters);
  },

  getProspect: async ({ token }, prospectId) => {
    const detail = await nullOn404(apiRequest<ApiProspectDetail>(`/admin/prospects/${enc(prospectId)}`, { token }));
    return detail ? prospectDetailFromApi(detail, pdfPath) : null;
  },

  generateReport: async ({ token }, prospectId) => {
    await apiRequest(`/admin/prospects/${enc(prospectId)}/report`, { method: 'POST', token });
    return prospectOrThrow(token, prospectId);
  },

  sendReport: async ({ token }, prospectId) => {
    await apiRequest(`/admin/prospects/${enc(prospectId)}/report/send`, { method: 'POST', token });
    return prospectOrThrow(token, prospectId);
  },

  releaseResult: async ({ token }, prospectId) => {
    await apiRequest(`/admin/prospects/${enc(prospectId)}/report/release`, { method: 'POST', token });
    return prospectOrThrow(token, prospectId);
  },
};
