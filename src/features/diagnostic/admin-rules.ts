import type { DiagnosticLevelCode, DiagnosticStage } from '@/types/diagnostic';
import { PASS_PERCENT } from './rules';
import {
  DIAGNOSTIC_LEVEL_ORDER,
  GRADES,
  MATERIAL_KINDS,
  PROSPECT_STATUSES,
  SCHOOL_TYPES,
  type DiagnosticQuestionInput,
  type MaterialKind,
  type ProspectFilters,
  type ProspectStatus,
  type SchoolType,
} from '@/types/diagnostic-admin';

// Reglas puras del panel de administración del diagnóstico (sin red): se prueban con Vitest. El backend vuelve a
// validar todo; aquí solo se evita llamar a la API con datos que sabemos inválidos.

export const STAGES: DiagnosticStage[] = ['primary', 'secondary'];
export const isStage = (value: unknown): value is DiagnosticStage => STAGES.includes(value as DiagnosticStage);
export const isProspectStatus = (value: unknown): value is ProspectStatus => (PROSPECT_STATUSES as readonly string[]).includes(value as string);

/**
 * Niveles que corresponden a cada grado. SUPUESTO del frontend, pendiente de confirmar con el equipo académico:
 * el backend debe aplicar la misma regla al importar.
 */
export const LEVELS_BY_GRADE: Record<string, DiagnosticLevelCode[]> = {
  '1°': ['prebasic', 'basic'],
  '2°': ['prebasic', 'basic'],
  '3°': ['basic', 'intermediate'],
  '4°': ['basic', 'intermediate'],
  '5°': ['intermediate', 'advanced'],
  '6°': ['intermediate', 'advanced'],
};

export const MAX_PROMPT = 1000;
export const MAX_OPTION = 300;
export const MAX_MATERIAL_TEXT = 2000;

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

/** Errores de una pregunta ya leída (vale para la fila del Excel y para el formulario de edición). */
export function checkImportedQuestion(q: DiagnosticQuestionInput): QuestionProblem[] {
  const problems: QuestionProblem[] = [];
  const grades = GRADES[q.stage] ?? [];
  if (!grades.includes(q.grade)) problems.push({ column: 'grado', message: `El grado ${q.grade || '(vacío)'} no existe en ${q.stage === 'primary' ? 'primaria' : 'secundaria'}.` });
  else if (!(LEVELS_BY_GRADE[q.grade] ?? []).includes(q.level)) problems.push({ column: 'nivel', message: `El nivel no corresponde al grado ${q.grade}.` });
  if (!(SCHOOL_TYPES as readonly string[]).includes(q.schoolType)) problems.push({ column: 'tipo_colegio', message: 'El tipo de colegio debe ser Estatal o Privado.' });
  if (!DIAGNOSTIC_LEVEL_ORDER.includes(q.level)) problems.push({ column: 'nivel', message: 'El nivel debe ser prebásico, básico, intermedio o avanzado.' });
  if (!q.prompt.trim()) problems.push({ column: 'enunciado', message: 'Falta el enunciado.' });
  else if (q.prompt.length > MAX_PROMPT) problems.push({ column: 'enunciado', message: `El enunciado pasa de ${MAX_PROMPT} caracteres.` });
  q.options.forEach((option, i) => {
    if (!option.trim()) problems.push({ column: `alternativa_${'ABCD'[i]}`, message: `Falta la alternativa ${'ABCD'[i]}.` });
    else if (option.length > MAX_OPTION) problems.push({ column: `alternativa_${'ABCD'[i]}`, message: `La alternativa ${'ABCD'[i]} es demasiado larga.` });
  });
  if (!Number.isInteger(q.correctOption) || q.correctOption < 1 || q.correctOption > 4) {
    problems.push({ column: 'respuesta_correcta', message: 'La respuesta correcta debe ser 1, 2, 3 o 4.' });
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

/** Nivel sugerido, igual que `scoreDiagnostic` (rules.ts): el primer nivel con menos del 60 % de aciertos; si los pasa todos, Avanzado. */
export function suggestLevel(levels: { level: DiagnosticLevelCode; correct: number; total: number }[]): DiagnosticLevelCode {
  for (const code of DIAGNOSTIC_LEVEL_ORDER) {
    const line = levels.find((l) => l.level === code);
    const percent = line && line.total > 0 ? (line.correct * 100) / line.total : 0;
    if (percent < PASS_PERCENT) return code;
  }
  return DIAGNOSTIC_LEVEL_ORDER[DIAGNOSTIC_LEVEL_ORDER.length - 1];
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
  const correct = Number(text(form.get('correctOption')));
  const question: DiagnosticQuestionInput = {
    id: text(form.get('id')) || undefined,
    stage,
    grade: text(form.get('grade')),
    schoolType: text(form.get('schoolType')) as SchoolType,
    level: text(form.get('level')) as DiagnosticLevelCode,
    prompt: text(form.get('prompt')),
    options: [option(1), option(2), option(3), option(4)],
    correctOption: correct,
    material: materialKind && materialValue ? { kind: materialKind, value: materialValue } : null,
  };
  const problem = checkImportedQuestion(question)[0];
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
    grado: GRADES.primary.includes(grado) || GRADES.secondary.includes(grado) ? grado : undefined,
    colegio: pick('colegio').slice(0, 120) || undefined,
  };
}

export const PROSPECT_FILTER_STATUS: ProspectStatus[] = [...PROSPECT_STATUSES];
