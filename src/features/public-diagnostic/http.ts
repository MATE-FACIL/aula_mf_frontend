import 'server-only';
import { apiRequest } from '@/lib/http/api-client';
import { ApiError } from '@/lib/http/errors';
import type { PublicDiagnosticApi, ExamCredentials } from './api';
import type { DiagnosticLevel, ExamAttempt, ExamFicha, ExamQuestion, ExamSession, MaterialView, RegistrationResult, ParentPortal } from './types';

// Contrato real con la API .NET (feature/diagnostico-backend, controlador PublicProspectDiagnosticsController).
// Las rutas cuelgan de API_BASE_URL, que debe incluir /api/v1 (como los demás servicios).
// La cookie pd_examen la envía el backend en la sesión; aquí se guarda en nuestra cookie httpOnly y se reenvía.
// Pendiente en el backend: PUT .../student-email (no existe en c69552d); el ingreso del padre (sin decidir).

const PD_COOKIE = 'pd_examen';

const enc = encodeURIComponent;
const attemptPath = (attemptId: string) => `/public/diagnostics/attempts/${enc(attemptId)}`;
const cookieFor = (creds: ExamCredentials) => (creds.token ? `${PD_COOKIE}=${creds.token}` : undefined);

/** Lee el valor de una cookie que el backend envía en Set-Cookie. */
function setCookieValue(response: Response, name: string): string | null {
  for (const header of response.headers.getSetCookie()) {
    const pair = header.split(';')[0] ?? '';
    const eq = pair.indexOf('=');
    if (eq > 0 && pair.slice(0, eq).trim() === name) return pair.slice(eq + 1).trim();
  }
  return null;
}

/** Forma que devuelve GET attempts/{id} en el backend (AttemptView). */
interface RawAttempt {
  attemptId: string;
  status: string;
  startedAt: string;
  endsAt: string;
  questions: {
    id: string;
    number: number;
    level: DiagnosticLevel;
    levelLabel: string;
    statement: string;
    options: string[];
    material: MaterialView;
    selectedOption: number | null;
  }[];
}

function toAttempt(raw: RawAttempt, ficha: ExamFicha): ExamAttempt {
  const questions: ExamQuestion[] = raw.questions.map((q) => ({
    id: q.id,
    number: q.number,
    level: q.level,
    statement: q.statement,
    material: q.material,
    options: q.options,
    selectedOption: q.selectedOption,
  }));
  return {
    attemptId: raw.attemptId,
    submitted: raw.status !== 'in_progress',
    startedAt: raw.startedAt,
    endsAt: raw.endsAt,
    // El backend no repite nombre ni colegio en cada lectura: se toman de la ficha guardada al abrir el examen.
    student: { name: ficha.studentName },
    school: { name: ficha.schoolName },
    studentEmail: ficha.studentEmail,
    questions,
  };
}

export const httpPublicDiagnostic: PublicDiagnosticApi = {
  register: (input) => apiRequest<RegistrationResult>('/public/diagnostics/registrations', { method: 'POST', body: input }),

  startSession: async (entry) => {
    let token: string | null = null;
    const session = await apiRequest<ExamSession>('/public/diagnostics/session', {
      method: 'POST',
      body: entry,
      onResponse: (response) => {
        token = setCookieValue(response, PD_COOKIE);
      },
    });
    return { session, token };
  },

  getAttempt: async (creds, ficha) => {
    try {
      const raw = await apiRequest<RawAttempt>(attemptPath(creds.attemptId), { cookie: cookieFor(creds) });
      return toAttempt(raw, ficha);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'not_found') return null;
      throw error;
    }
  },

  saveAnswer: async (creds, questionId, option) => {
    await apiRequest(`${attemptPath(creds.attemptId)}/answers/${enc(questionId)}`, { method: 'PUT', body: { option }, cookie: cookieFor(creds) });
  },

  saveStudentEmail: async (creds, email) => {
    await apiRequest(`${attemptPath(creds.attemptId)}/student-email`, { method: 'PUT', body: { email }, cookie: cookieFor(creds) });
  },

  submit: async (creds) => {
    await apiRequest(`${attemptPath(creds.attemptId)}/submit`, { method: 'POST', cookie: cookieFor(creds) });
  },

  // Portal del padre (SCRUM-48, SCRUM-88): correo + código de acceso; después, el token va en Bearer.
  parentSignIn: async (email, accessCode) => {
    try {
      const body = await apiRequest<{ token: string }>('/public/diagnostics/guardian/session', { method: 'POST', body: { email, accessCode } });
      return body.token;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'unauthorized') return null;
      throw error;
    }
  },
  parentPortal: async (token) => {
    try {
      return await apiRequest<ParentPortal>('/public/diagnostics/guardian/portal', { token });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'unauthorized') return null;
      throw error;
    }
  },
};
