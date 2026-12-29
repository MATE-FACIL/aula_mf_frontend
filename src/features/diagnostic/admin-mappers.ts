import type { DiagnosticLevelCode } from '@/types/diagnostic';
import {
  LEVEL_NAME,
  type DiagnosticQuestionAdmin,
  type DiagnosticQuestionInput,
  type ImportPreview,
  type ProspectDetail,
  type ProspectListItem,
  type QuestionMaterial,
  type SchoolType,
} from '@/types/diagnostic-admin';
import { levelFromScore, strengthsAndWeaknesses } from './admin-rules';

// Traducción entre la API .NET real (formas en camelCase de /admin/diagnostics y /admin/prospects) y los tipos del
// panel. Funciones puras: sin red, para probarlas con las respuestas reales.

export interface ApiMaterial {
  kind: string;
  text: string | null;
  url: string | null;
}

export interface ApiQuestion {
  id: string;
  stage: 'primary' | 'secondary';
  grade: number;
  schoolType: SchoolType;
  level: DiagnosticLevelCode;
  statement: string;
  options: string[];
  correctOption: number;
  material: ApiMaterial | null;
}

export interface ApiImportPreview {
  importId: string | null;
  rows: number;
  errors: { row: number; message: string }[];
  questions: {
    stage: 'primary' | 'secondary';
    grade: number;
    schoolType: SchoolType;
    level: DiagnosticLevelCode;
    statement: string;
    options: string[];
    correctOption: number;
    materialKind: string;
    materialText: string | null;
    materialUrl: string | null;
  }[];
}

export interface ApiProspectSummary {
  id: string;
  studentName: string;
  guardianName: string;
  guardianEmail: string;
  guardianPhone: string;
  stage: 'primary' | 'secondary';
  stageLabel: string;
  grade: number;
  schoolType: SchoolType;
  schoolName: string;
  status: string;
  createdAt: string;
  score: number | null;
  level: string | null;
  hasReport: boolean;
}

export interface ApiProspectDetail {
  summary: ApiProspectSummary;
  accessCode: string;
  accessCodeExpiresAt: string;
  attempt: {
    attemptId: string;
    status: string;
    score: number | null;
    levels: { code: DiagnosticLevelCode; label: string; correct: number; total: number }[];
    answers: {
      number: number;
      level: DiagnosticLevelCode;
      levelLabel: string;
      statement: string;
      options: string[];
      correctOption: number;
      selected: number | null;
      isCorrect: boolean;
    }[];
  } | null;
  report: Record<string, unknown> | null;
}

const fourOptions = (options: string[]): [string, string, string, string] => [options[0] ?? '', options[1] ?? '', options[2] ?? '', options[3] ?? ''];

/** Material de la API → material del panel (null si no hay). */
export function materialFromApi(m: ApiMaterial | null | undefined): QuestionMaterial | null {
  if (!m || m.kind === 'none') return null;
  if (m.kind === 'text') return { kind: 'text', value: m.text ?? '' };
  return { kind: m.kind as QuestionMaterial['kind'], value: m.url ?? '' };
}

/**
 * Material del panel → API. Al guardar, la API lo espera en tres campos sueltos, aunque lo devuelva agrupado en
 * `material`: si se manda agrupado lo ignora sin avisar y la pregunta queda sin material.
 */
export function materialToApi(m: QuestionMaterial | null): { materialKind: string; materialText: string | null; materialUrl: string | null } {
  if (!m) return { materialKind: 'none', materialText: null, materialUrl: null };
  const isText = m.kind === 'text';
  return { materialKind: m.kind, materialText: isText ? m.value : null, materialUrl: isText ? null : m.value };
}

export function questionFromApi(q: ApiQuestion): DiagnosticQuestionAdmin {
  return {
    id: q.id,
    stage: q.stage,
    grade: q.grade,
    schoolType: q.schoolType,
    level: q.level,
    prompt: q.statement,
    options: fourOptions(q.options),
    correctOption: q.correctOption,
    material: materialFromApi(q.material),
  };
}

/** Cuerpo para crear o editar una pregunta en la API. */
export function questionToApi(q: DiagnosticQuestionInput) {
  return {
    stage: q.stage,
    grade: q.grade,
    schoolType: q.schoolType,
    level: q.level,
    statement: q.prompt,
    options: [...q.options],
    correctOption: q.correctOption,
    ...materialToApi(q.material),
  };
}

export function importPreviewFromApi(p: ApiImportPreview, fileName: string): ImportPreview {
  return {
    importId: p.importId,
    fileName,
    totalRows: p.rows,
    errors: p.errors,
    questions: p.questions.map((q) => ({
      stage: q.stage,
      grade: q.grade,
      schoolType: q.schoolType,
      level: q.level,
      prompt: q.statement,
      options: fourOptions(q.options),
      correctOption: q.correctOption,
      material: materialFromApi({
        kind: q.materialKind,
        text: q.materialText,
        url: q.materialUrl,
      }),
    })),
  };
}

export function prospectFromApi(s: ApiProspectSummary): ProspectListItem {
  return {
    id: s.id,
    studentName: s.studentName,
    age: null,
    stage: s.stage,
    grade: s.grade,
    schoolType: s.schoolType,
    schoolName: s.schoolName,
    parentName: s.guardianName,
    dni: null,
    email: s.guardianEmail,
    phone: s.guardianPhone,
    registeredAt: s.createdAt,
    status: s.status as ProspectListItem['status'],
    score: s.score,
  };
}

/** Ficha completa. El nivel sale solo del puntaje total (regla del panel). Sin intento terminado no hay examen. */
export function prospectDetailFromApi(d: ApiProspectDetail, pdfPath: (id: string) => string): ProspectDetail {
  const base = prospectFromApi(d.summary);
  const a = d.attempt;
  const exam =
    a && a.status === 'submitted' && a.score !== null
      ? (() => {
          const score = a.score;
          const code = levelFromScore(score);
          return {
            attemptId: a.attemptId,
            score,
            level: { code, label: LEVEL_NAME[code] },
            levels: a.levels.map((l) => ({ level: l.code, label: l.label, correct: l.correct, total: l.total })),
            answers: a.answers.map((ans) => ({
              number: ans.number,
              prompt: ans.statement,
              levelLabel: ans.levelLabel,
              answer: ans.selected === null || ans.selected === undefined ? null : (ans.options[ans.selected] ?? null),
              correctAnswer: ans.options[ans.correctOption] ?? '',
              isCorrect: ans.isCorrect,
            })),
          };
        })()
      : null;
  const { strengths, weaknesses } = exam ? strengthsAndWeaknesses(exam.levels) : { strengths: [], weaknesses: [] };
  const r = d.report;
  const generated = d.summary.hasReport || r !== null;
  return {
    ...base,
    exam,
    strengths,
    weaknesses,
    report: {
      generated,
      generatedAt: typeof r?.generatedAt === 'string' ? r.generatedAt : null,
      pdfUrl: generated ? pdfPath(d.summary.id) : null,
      sentTo: typeof r?.sentTo === 'string' ? r.sentTo : null,
      sentAt: typeof r?.sentAt === 'string' ? r.sentAt : null,
      released: r?.released === true || typeof r?.releasedAt === 'string',
      releasedAt: typeof r?.releasedAt === 'string' ? r.releasedAt : null,
    },
    history: [],
  };
}
