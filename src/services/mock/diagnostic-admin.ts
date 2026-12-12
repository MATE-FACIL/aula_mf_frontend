import 'server-only';
import { randomUUID } from 'node:crypto';
import { ApiError } from '@/lib/http/errors';
import { checkImportedQuestion, levelFromScore } from '@/features/diagnostic/admin-rules';
import type { DiagnosticStage } from '@/types/diagnostic';
import {
  DIAGNOSTIC_LEVEL_ORDER,
  LEVEL_NAME,
  type DiagnosticQuestionAdmin,
  type DiagnosticQuestionInput,
  type ImportPreview,
  type ImportPreviewRow,
  type ProspectDetail,
  type ProspectFilters,
  type ProspectListItem,
  type ProspectStatus,
  type ProspectAnswer,
} from '@/types/diagnostic-admin';
import type { DiagnosticAdminService } from '../contracts';

// Administración del diagnóstico EN MEMORIA (modo mock). Sirve para ver las pantallas sin backend. No lee el Excel de
// verdad: la vista previa es de ejemplo (dos filas con error a propósito). Los datos se reinician al reiniciar el servidor.

const LATENCY_MS = Number(process.env.MOCK_LATENCY_MS ?? 120);
const delay = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));

const uid = (n: number) => `e1a90000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const SEED_QUESTIONS: DiagnosticQuestionAdmin[] = [
  { id: uid(1), stage: 'primary', grade: '1°', schoolType: 'estatal', level: 'prebasic', prompt: '¿Cuánto es 25 + 17?', options: ['32', '42', '52', '41'], correctOption: 2, material: null },
  { id: uid(2), stage: 'primary', grade: '2°', schoolType: 'estatal', level: 'prebasic', prompt: '¿Cuánto es 8 × 6?', options: ['46', '54', '48', '56'], correctOption: 3, material: null },
  { id: uid(3), stage: 'primary', grade: '4°', schoolType: 'privado', level: 'basic', prompt: '¿Qué fracción es mayor?', options: ['1/3', '1/2', '1/4', '1/6'], correctOption: 2, material: { kind: 'text', value: 'Compara fracciones con el mismo numerador.' } },
  { id: uid(4), stage: 'primary', grade: '5°', schoolType: 'estatal', level: 'intermediate', prompt: 'Observa la gráfica y responde: ¿cuántos alumnos prefieren fútbol?', options: ['8', '12', '15', '20'], correctOption: 2, material: { kind: 'chart', value: 'https://example.com/grafica-ejemplo.png' } },
  { id: uid(5), stage: 'primary', grade: '6°', schoolType: 'estatal', level: 'advanced', prompt: 'Si 3 cuadernos cuestan S/ 12, ¿cuánto cuestan 5?', options: ['S/ 15', 'S/ 20', 'S/ 24', 'S/ 30'], correctOption: 2, material: null },
  { id: uid(6), stage: 'secondary', grade: '1°', schoolType: 'privado', level: 'prebasic', prompt: '¿Cuánto es −7 + 12?', options: ['−5', '5', '19', '−19'], correctOption: 2, material: null },
  { id: uid(7), stage: 'secondary', grade: '2°', schoolType: 'estatal', level: 'basic', prompt: 'Si 2x + 3 = 11, ¿cuánto vale x?', options: ['3', '4', '5', '7'], correctOption: 2, material: null },
  { id: uid(8), stage: 'secondary', grade: '3°', schoolType: 'estatal', level: 'intermediate', prompt: '¿Cuál es la pendiente de y = 3x − 2?', options: ['−2', '3', '1/3', '2'], correctOption: 2, material: { kind: 'video', value: 'https://example.com/video-ejemplo' } },
];

interface StoredImport {
  preview: ImportPreview;
  rows: ImportPreviewRow[];
  published: boolean;
}

interface StoredProspect {
  item: ProspectListItem;
  answers: ProspectAnswer[] | null;
  status: ProspectStatus;
  pdfGenerated: boolean;
  pdfGeneratedAt: string | null;
  sentTo: string | null;
  sentAt: string | null;
  released: boolean;
  releasedAt: string | null;
  history: { at: string; event: string; detail: string | null }[];
}

interface Store {
  questions: DiagnosticQuestionAdmin[];
  imports: Map<string, StoredImport>;
  prospects: StoredProspect[];
}

const globalForStore = globalThis as unknown as { __mfDiagnosticAdmin?: Store };

function seedProspects(): StoredProspect[] {
  const now = Date.now();
  const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString();
  const rows: [string, number, DiagnosticStage, string, 'estatal' | 'privado', string, string, string, ProspectStatus, number][] = [
    ['Lucía Ramos', 9, 'primary', '4°', 'estatal', 'I.E. San Martín', 'Rosa Ramos', '45871203', 'registered', 1],
    ['Diego Quispe', 10, 'primary', '5°', 'privado', 'Colegio Santa Ana', 'Jorge Quispe', '40122587', 'in_test', 2],
    ['Camila Torres', 12, 'secondary', '1°', 'privado', 'Colegio Los Pinos', 'Ana Torres', '46230981', 'with_result', 3],
    ['Mateo Huamán', 11, 'secondary', '2°', 'estatal', 'I.E. Santa Rosa', 'Elena Huamán', '43019876', 'pdf_generated', 5],
    ['Valeria Gómez', 13, 'secondary', '3°', 'estatal', 'I.E. Héroes del Cenepa', 'Pedro Gómez', '41556370', 'pdf_sent', 7],
    ['Santiago Flores', 8, 'primary', '3°', 'privado', 'Colegio San Agustín', 'Carla Flores', '47782109', 'result_released', 9],
    ['Renata Vera', 12, 'secondary', '4°', 'privado', 'Colegio Santa Ana', 'Luis Vera', '42904433', 'enrolled', 14],
  ];
  return rows.map(([studentName, age, stage, grade, schoolType, schoolName, parentName, dni, status, days], i) => {
    const id = uid(100 + i);
    const correct = [9, 7, 6, 5, 8, 4, 7][i];
    const answers: ProspectAnswer[] = Array.from({ length: 10 }, (_, n) => {
      const level = DIAGNOSTIC_LEVEL_ORDER[Math.min(3, Math.floor(n / 3))];
      const isCorrect = n < correct;
      return {
        number: n + 1,
        prompt: `Pregunta de ejemplo ${n + 1} (${LEVEL_NAME[level]})`,
        topic: n % 2 ? 'Fracciones' : 'Operaciones',
        levelLabel: LEVEL_NAME[level],
        answer: isCorrect ? 'Correcta' : n % 4 === 0 ? null : 'Otra alternativa',
        correctAnswer: 'Alternativa correcta',
        isCorrect,
      };
    });
    const hasExam = ['with_result', 'pdf_generated', 'pdf_sent', 'result_released', 'enrolled'].includes(status);
    const statusIndex = (s: ProspectStatus) => ['registered', 'in_test', 'with_result', 'pdf_generated', 'pdf_sent', 'result_released', 'enrolled'].indexOf(s);
    const reached = statusIndex(status);
    return {
      item: { id, studentName, age, stage, grade, schoolType, schoolName, parentName, dni, email: `${parentName.split(' ')[0].toLowerCase()}@correo.example`, registeredAt: daysAgo(days + 1), status },
      answers: hasExam ? answers : null,
      status,
      pdfGenerated: reached >= 3,
      pdfGeneratedAt: reached >= 3 ? daysAgo(days) : null,
      sentTo: reached >= 4 ? `${parentName.split(' ')[0].toLowerCase()}@correo.example` : null,
      sentAt: reached >= 4 ? daysAgo(days) : null,
      released: reached >= 5,
      releasedAt: reached >= 5 ? daysAgo(days) : null,
      history: [{ at: daysAgo(days + 1), event: 'Registrado', detail: null }],
    };
  });
}

const store = (): Store =>
  (globalForStore.__mfDiagnosticAdmin ??= { questions: structuredClone(SEED_QUESTIONS), imports: new Map(), prospects: seedProspects() });

function requireAdmin(ctx: { user: { role: string } }) {
  if (ctx.user.role !== 'admin') throw new ApiError('forbidden', 'Se requiere el rol admin', 403);
}

/** Vista previa de ejemplo: dos filas con error a propósito, para ver cómo se marcan. */
function sampleRows(): ImportPreviewRow[] {
  const base = (row: number, grade: string, prompt: string, correctOption: number, level: DiagnosticQuestionInput['level'], stage: DiagnosticStage) => ({
    row,
    question: { stage, grade, schoolType: 'estatal' as const, level, prompt, options: ['A', 'B', 'C', 'D'] as [string, string, string, string], correctOption, material: null },
  });
  const rows = [
    base(2, '1°', '¿Cuánto es 9 + 4?', 2, 'prebasic', 'primary'),
    base(3, '2°', '¿Cuánto es 7 × 3?', 1, 'prebasic', 'primary'),
    base(4, '4°', '', 3, 'basic', 'primary'),
    base(5, '5°', '¿Cuánto es 1/2 + 1/2?', 5, 'intermediate', 'primary'),
    base(6, '7°', '¿Cuál es el perímetro de un triángulo de lados 3, 4 y 5?', 3, 'intermediate', 'primary'),
  ];
  return rows.map((r) => ({ row: r.row, question: r.question, errors: checkImportedQuestion(r.question).map((e) => ({ row: r.row, ...e })) }));
}

export const mockDiagnosticAdmin: DiagnosticAdminService = {
  async listQuestions(ctx, stage) {
    requireAdmin(ctx);
    await delay();
    return store().questions.filter((q) => q.stage === stage);
  },

  async saveQuestions(ctx, stage, questions) {
    requireAdmin(ctx);
    await delay();
    const s = store();
    const saved: DiagnosticQuestionAdmin[] = questions.map((q) => ({ ...q, stage, id: q.id ?? randomUUID() }));
    const errors = saved.flatMap((q) => checkImportedQuestion(q).map((e) => `${q.grade}: ${e.message}`));
    if (errors.length) throw new ApiError('validation', 'Hay preguntas con errores', 422, undefined, errors[0]);
    s.questions = [...s.questions.filter((q) => q.stage !== stage), ...saved];
    return saved;
  },

  async uploadImport(ctx, file) {
    requireAdmin(ctx);
    await delay();
    const importId = randomUUID();
    const rows = sampleRows();
    const invalidRows = rows.filter((r) => r.errors.length > 0).length;
    const preview: ImportPreview = {
      importId,
      fileName: file.name,
      totalRows: rows.length,
      validRows: rows.length - invalidRows,
      invalidRows,
      rows,
    };
    store().imports.set(importId, { preview, rows, published: false });
    return preview;
  },

  async publishImport(ctx, importId) {
    requireAdmin(ctx);
    await delay();
    const found = store().imports.get(importId);
    if (!found) throw new ApiError('not_found', 'Importación no encontrada', 404);
    if (found.published) throw new ApiError('conflict', 'Esta carga ya se publicó', 409);
    if (found.rows.some((r) => r.errors.length > 0)) throw new ApiError('conflict', 'Hay filas con errores', 409, undefined, 'Corrige el Excel y súbelo otra vez.');
    const s = store();
    for (const row of found.rows) if (row.question) s.questions.push({ ...row.question, id: randomUUID() });
    found.published = true;
    return { published: found.rows.length };
  },

  async listProspects(ctx, filters: ProspectFilters) {
    requireAdmin(ctx);
    await delay();
    const colegio = filters.colegio?.trim().toLowerCase();
    return store()
      .prospects.map((p) => ({ ...p.item, status: p.status }))
      .filter((p) => (!filters.estado || p.status === filters.estado) && (!filters.etapa || p.stage === filters.etapa))
      .filter((p) => (!filters.grado || p.grade === filters.grado) && (!colegio || p.schoolName.toLowerCase().includes(colegio)));
  },

  async getProspect(ctx, prospectId) {
    requireAdmin(ctx);
    await delay();
    const found = store().prospects.find((p) => p.item.id === prospectId);
    return found ? toDetail(found) : null;
  },

  async generateReport(ctx, prospectId) {
    requireAdmin(ctx);
    await delay();
    const found = mustFind(prospectId);
    if (!found.answers) throw new ApiError('conflict', 'El alumno todavía no terminó el examen', 409);
    found.pdfGenerated = true;
    found.pdfGeneratedAt = new Date().toISOString();
    if (found.status === 'with_result') found.status = 'pdf_generated';
    found.history.push({ at: new Date().toISOString(), event: 'PDF generado', detail: null });
    return toDetail(found);
  },

  async sendReport(ctx, prospectId) {
    requireAdmin(ctx);
    await delay();
    const found = mustFind(prospectId);
    if (!found.pdfGenerated) throw new ApiError('conflict', 'Primero genera el PDF', 409);
    found.sentTo = found.item.email;
    found.sentAt = new Date().toISOString();
    found.status = 'pdf_sent';
    found.history.push({ at: found.sentAt, event: 'PDF enviado al padre', detail: found.sentTo });
    return toDetail(found);
  },

  async releaseResult(ctx, prospectId) {
    requireAdmin(ctx);
    await delay();
    const found = mustFind(prospectId);
    if (!found.pdfGenerated) throw new ApiError('conflict', 'Primero genera el PDF', 409);
    found.released = true;
    found.releasedAt = new Date().toISOString();
    found.status = 'result_released';
    found.history.push({ at: found.releasedAt, event: 'Resultado liberado en el portal del padre', detail: null });
    return toDetail(found);
  },
};

function mustFind(id: string): StoredProspect {
  const found = store().prospects.find((p) => p.item.id === id);
  if (!found) throw new ApiError('not_found', 'Prospecto no encontrado', 404);
  return found;
}

function toDetail(p: StoredProspect): ProspectDetail {
  const answers = p.answers;
  const exam = answers
    ? (() => {
        const levels = DIAGNOSTIC_LEVEL_ORDER.map((level) => {
          const inLevel = answers.filter((a) => a.levelLabel === LEVEL_NAME[level]);
          return { level, label: LEVEL_NAME[level], correct: inLevel.filter((a) => a.isCorrect).length, total: inLevel.length };
        });
        const correct = answers.filter((a) => a.isCorrect).length;
        const score = Math.round((correct * 100) / answers.length);
        const code = levelFromScore(score);
        return {
          attemptId: p.item.id,
          answers,
          score,
          level: { code, label: LEVEL_NAME[code] },
          levels,
        };
      })()
    : null;
  const weak = exam ? exam.levels.filter((l) => l.total > 0 && l.correct / l.total < 0.6) : [];
  const strong = exam ? exam.levels.filter((l) => l.total > 0 && l.correct / l.total >= 0.6) : [];
  return {
    ...p.item,
    status: p.status,
    exam,
    strengths: strong.map((l) => `Buen dominio del nivel ${l.label.toLowerCase()} (${l.correct} de ${l.total})`),
    weaknesses: weak.map((l) => `Reforzar el nivel ${l.label.toLowerCase()} (${l.correct} de ${l.total})`),
    report: {
      generated: p.pdfGenerated,
      generatedAt: p.pdfGeneratedAt,
      // Enlace de demostración: el PDF real lo entrega el backend.
      pdfUrl: p.pdfGenerated ? 'https://example.com/reporte-demo.pdf' : null,
      sentTo: p.sentTo,
      sentAt: p.sentAt,
      released: p.released,
      releasedAt: p.releasedAt,
    },
    history: [...p.history].sort((a, b) => a.at.localeCompare(b.at)),
  };
}

