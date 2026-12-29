import type { DiagnosticLevelCode, DiagnosticStage } from '@/types/diagnostic';
import {
  DIAGNOSTIC_LEVEL_ORDER,
  GRADES,
  MATERIAL_KINDS,
  PROSPECT_STATUSES,
  SCHOOL_TYPES,
  type DiagnosticQuestionInput,
  type MaterialKind,
  type ProspectFilters,
  type ProspectListItem,
  type ProspectStatus,
  type SchoolType,
} from '@/types/diagnostic-admin';

// Reglas puras del panel de administración del diagnóstico (sin red): se prueban con Vitest. El backend vuelve a
// validar todo; aquí solo se evita llamar a la API con datos que sabemos inválidos.

export const STAGES: DiagnosticStage[] = ['primary', 'secondary'];
export const isStage = (value: unknown): value is DiagnosticStage => STAGES.includes(value as DiagnosticStage);
export const isProspectStatus = (value: unknown): value is ProspectStatus => (PROSPECT_STATUSES as readonly string[]).includes(value as string);

export const MAX_PROMPT = 1000;
export const MAX_OPTION = 300;
export const MAX_MATERIAL_TEXT = 2000;

/** Nivel según el puntaje total (0 a 100): 0–25 Prebásico, 26–50 Básico, 51–75 Intermedio, 76–100 Avanzado. */
export function levelFromScore(score: number): DiagnosticLevelCode {
  if (score <= 25) return 'prebasic';
  if (score <= 50) return 'basic';
  if (score <= 75) return 'intermediate';
  return 'advanced';
}

/** Porcentaje a partir del cual se considera dominado un nivel (solo para fortalezas y debilidades). */
export const MASTERY_PERCENT = 60;

/** Fortalezas y debilidades por nivel: dominado = al menos 60 % de aciertos en ese nivel. */
export function strengthsAndWeaknesses(levels: { label: string; correct: number; total: number }[]): { strengths: string[]; weaknesses: string[] } {
  const line = (l: { label: string; correct: number; total: number }) => `${l.label} (${l.correct} de ${l.total})`;
  const withData = levels.filter((l) => l.total > 0);
  return {
    strengths: withData.filter((l) => (l.correct * 100) / l.total >= MASTERY_PERCENT).map((l) => `Buen dominio del nivel ${line(l)}`),
    weaknesses: withData.filter((l) => (l.correct * 100) / l.total < MASTERY_PERCENT).map((l) => `Reforzar el nivel ${line(l)}`),
  };
}

export interface QuestionProblem {
  column: string;
  message: string;
}

const isHttps = (value: string) => {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

/** Errores de una pregunta leída en el formulario. */
export function checkQuestion(q: DiagnosticQuestionInput): QuestionProblem[] {
  const problems: QuestionProblem[] = [];
  if (!(GRADES[q.stage] ?? []).includes(q.grade)) problems.push({ column: 'grado', message: `El grado ${q.grade} no existe en ${q.stage === 'primary' ? 'primaria' : 'secundaria'}.` });
  if (!(SCHOOL_TYPES as readonly string[]).includes(q.schoolType)) problems.push({ column: 'tipo_colegio', message: 'El tipo de colegio debe ser estatal o privado.' });
  if (!DIAGNOSTIC_LEVEL_ORDER.includes(q.level)) problems.push({ column: 'nivel', message: 'El nivel debe ser prebásico, básico, intermedio o avanzado.' });
  if (!q.prompt.trim()) problems.push({ column: 'enunciado', message: 'Falta el enunciado.' });
  else if (q.prompt.length > MAX_PROMPT) problems.push({ column: 'enunciado', message: `El enunciado pasa de ${MAX_PROMPT} caracteres.` });
  q.options.forEach((option, i) => {
    const letter = 'ABCD'[i];
    if (!option.trim()) problems.push({ column: `alternativa_${letter}`, message: `Falta la alternativa ${letter}.` });
    else if (option.length > MAX_OPTION) problems.push({ column: `alternativa_${letter}`, message: `La alternativa ${letter} es demasiado larga.` });
  });
  if (!Number.isInteger(q.correctOption) || q.correctOption < 0 || q.correctOption > 3) {
    problems.push({ column: 'respuesta_correcta', message: 'La respuesta correcta debe ser A, B, C o D.' });
  }
  if (q.material) {
    if (!(MATERIAL_KINDS as readonly string[]).includes(q.material.kind)) problems.push({ column: 'material_tipo', message: 'El tipo de material no es válido.' });
    else if (q.material.kind === 'text') {
      if (!q.material.value.trim() || q.material.value.length > MAX_MATERIAL_TEXT) problems.push({ column: 'material', message: 'El texto del material está vacío o es muy largo.' });
    } else if (!isHttps(q.material.value)) {
      problems.push({ column: 'material', message: 'Gráfica, imagen y video deben ser un enlace https.' });
    }
  }
  return problems;
}

const text = (value: FormDataEntryValue | null) => (typeof value === 'string' ? value.trim() : '');

export type QuestionFormResult = { ok: true; value: DiagnosticQuestionInput } | { ok: false; error: string };

/** Lee el formulario de una pregunta (alta o edición). */
export function parseQuestionForm(form: FormData): QuestionFormResult {
  const stage = text(form.get('stage'));
  if (!isStage(stage)) return { ok: false, error: 'La etapa no es válida.' };
  const option = (n: number) => text(form.get(`option${n}`));
  const materialKind = text(form.get('materialKind')) as MaterialKind | '';
  const materialValue = text(form.get('materialValue'));
  // A medias no se puede guardar: antes se descartaba sin avisar.
  if (materialKind && !materialValue) return { ok: false, error: 'Escribe el texto o el enlace del material, o elige «Sin material».' };
  if (!materialKind && materialValue) return { ok: false, error: 'Elige el tipo de material, o borra su texto o enlace si la pregunta no lleva.' };
  const question: DiagnosticQuestionInput = {
    id: text(form.get('id')) || undefined,
    stage,
    grade: Number(text(form.get('grade'))),
    schoolType: text(form.get('schoolType')) as SchoolType,
    level: text(form.get('level')) as DiagnosticLevelCode,
    prompt: text(form.get('prompt')),
    options: [option(1), option(2), option(3), option(4)],
    correctOption: Number(text(form.get('correctOption'))),
    material: materialKind ? { kind: materialKind, value: materialValue } : null,
  };
  const problem = checkQuestion(question)[0];
  return problem ? { ok: false, error: problem.message } : { ok: true, value: question };
}

/** Filtros de la lista de prospectos. Lo que no es válido se ignora (no rompe la pantalla). */
export function parseProspectFilters(query: Record<string, string | string[] | undefined>): ProspectFilters {
  const pick = (key: string) => {
    const value = query[key];
    return typeof value === 'string' ? value.trim() : '';
  };
  const estado = pick('estado');
  const etapa = pick('etapa');
  const grado = pick('grado');
  return {
    estado: isProspectStatus(estado) ? estado : undefined,
    etapa: isStage(etapa) ? etapa : undefined,
    grado: GRADES.primary.includes(Number(grado)) || GRADES.secondary.includes(Number(grado)) ? grado : undefined,
    colegio: pick('colegio').slice(0, 120) || undefined,
  };
}

/** Filtra la lista ya recibida (la API actual no filtra por colegio ni por grado). */
export function filterProspects(items: ProspectListItem[], filters: ProspectFilters): ProspectListItem[] {
  const school = filters.colegio?.trim().toLowerCase();
  return items
    .filter((p) => !filters.estado || p.status === filters.estado)
    .filter((p) => !filters.etapa || p.stage === filters.etapa)
    .filter((p) => !filters.grado || String(p.grade) === filters.grado)
    .filter((p) => !school || p.schoolName.toLowerCase().includes(school));
}


/** Estados que se ofrecen en el filtro de la lista de prospectos. */
export const PROSPECT_FILTER_STATUS: ProspectStatus[] = [...PROSPECT_STATUSES];
