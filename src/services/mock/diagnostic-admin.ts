import 'server-only';
import { randomUUID } from 'node:crypto';
import { ApiError } from '@/lib/http/errors';
import { checkQuestion, filterProspects, levelFromScore, strengthsAndWeaknesses } from '@/features/diagnostic/admin-rules';
import type { DiagnosticStage } from '@/types/diagnostic';
import {
  DIAGNOSTIC_LEVEL_ORDER,
  LEVEL_NAME,
  type DiagnosticQuestionAdmin,
  type DiagnosticQuestionInput,
  type ImportPreview,
  type ProspectAnswer,
  type ProspectDetail,
  type ProspectListItem,
  type ProspectStatus,
} from '@/types/diagnostic-admin';
import type { DiagnosticAdminService } from '../contracts';

// Administración del diagnóstico EN MEMORIA (modo mock). Sirve para ver las pantallas sin backend. No lee el Excel de
// verdad: la vista previa es de ejemplo (filas con error a propósito). Los datos se reinician al reiniciar el servidor.

const LATENCY_MS = Number(process.env.MOCK_LATENCY_MS ?? 120);
const delay = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));

const uid = (n: number) => `e1a90000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const SEED_QUESTIONS: DiagnosticQuestionAdmin[] = [
  { id: uid(1), stage: 'primary', grade: 1, schoolType: 'national', level: 'prebasic', prompt: '¿Cuánto es 25 + 17?', options: ['32', '42', '52', '41'], correctOption: 1, material: null },
  { id: uid(2), stage: 'primary', grade: 2, schoolType: 'national', level: 'prebasic', prompt: '¿Cuánto es 8 × 6?', options: ['46', '54', '48', '56'], correctOption: 2, material: null },
  { id: uid(3), stage: 'primary', grade: 4, schoolType: 'private', level: 'basic', prompt: '¿Qué fracción es mayor?', options: ['1/3', '1/2', '1/4', '1/6'], correctOption: 1, material: { kind: 'text', value: 'Compara fracciones con el mismo numerador.' } },
  { id: uid(4), stage: 'primary', grade: 5, schoolType: 'national', level: 'intermediate', prompt: 'Observa la gráfica y responde: ¿cuántos alumnos prefieren fútbol?', options: ['8', '12', '15', '20'], correctOption: 2, material: { kind: 'chart', value: 'https://example.com/grafica-ejemplo.png' } },
  { id: uid(5), stage: 'primary', grade: 6, schoolType: 'national', level: 'advanced', prompt: 'Si 3 cuadernos cuestan S/ 12, ¿cuánto cuestan 5?', options: ['S/ 15', 'S/ 20', 'S/ 24', 'S/ 30'], correctOption: 2, material: null },
  { id: uid(6), stage: 'secondary', grade: 1, schoolType: 'private', level: 'prebasic', prompt: '¿Cuánto es −7 + 12?', options: ['−5', '5', '19', '−19'], correctOption: 1, material: null },
  { id: uid(7), stage: 'secondary', grade: 2, schoolType: 'national', level: 'basic', prompt: 'Si 2x + 3 = 11, ¿cuánto vale x?', options: ['3', '4', '5', '7'], correctOption: 1, material: null },
  { id: uid(8), stage: 'secondary', grade: 3, schoolType: 'national', level: 'intermediate', prompt: '¿Cuál es la pendiente de y = 3x − 2?', options: ['−2', '3', '1/3', '2'], correctOption: 1, material: { kind: 'video', value: 'https://example.com/video-ejemplo' } },
];

interface StoredImport {
  preview: ImportPreview;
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

const STATUS_ORDER: ProspectStatus[] = ['registered', 'in_test', 'with_result', 'pdf_generated', 'pdf_sent', 'result_released', 'enrolled'];

function seedProspects(): StoredProspect[] {
  const now = Date.now();
  const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString();
  const rows: [string, number, DiagnosticStage, number, 'national' | 'private', string, string, string, ProspectStatus, number][] = [
    ['Lucía Ramos', 9, 'primary', 4, 'national', 'I.E. San Martín', 'Rosa Ramos', '45871203', 'registered', 1],
    ['Diego Quispe', 10, 'primary', 5, 'private', 'Colegio Santa Ana', 'Jorge Quispe', '40122587', 'in_test', 2],
    ['Camila Torres', 12, 'secondary', 1, 'private', 'Colegio Los Pinos', 'Ana Torres', '46230981', 'with_result', 3],
    ['Mateo Huamán', 11, 'secondary', 2, 'national', 'I.E. Santa Rosa', 'Elena Huamán', '43019876', 'pdf_generated', 5],
    ['Valeria Gómez', 13, 'secondary', 3, 'national', 'I.E. Héroes del Cenepa', 'Pedro Gómez', '41556370', 'pdf_sent', 7],
    ['Santiago Flores', 8, 'primary', 3, 'private', 'Colegio San Agustín', 'Carla Flores', '47782109', 'result_released', 9],
    ['Renata Vera', 12, 'secondary', 4, 'private', 'Colegio Santa Ana', 'Luis Vera', '42904433', 'enrolled', 14],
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
        levelLabel: LEVEL_NAME[level],
        answer: isCorrect ? 'Correcta' : n % 4 === 0 ? null : 'Otra alternativa',
        correctAnswer: 'Alternativa correcta',
        isCorrect,
      };
    });
    const reached = STATUS_ORDER.indexOf(status);
    const email = `${parentName.split(' ')[0].toLowerCase()}@correo.example`;
    return {
      item: { id, studentName, age, stage, grade, schoolType, schoolName, parentName, dni, email, phone: '', registeredAt: daysAgo(days + 1), status, score: reached >= 2 ? Math.round((correct * 100) / 10) : null },
      answers: reached >= 2 ? answers : null,
      status,
      pdfGenerated: reached >= 3,
      pdfGeneratedAt: reached >= 3 ? daysAgo(days) : null,
      sentTo: reached >= 4 ? email : null,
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

/** Vista previa de ejemplo: filas con error a propósito, igual que la API (importId null si hay errores). */
function sampleImport(fileName: string): ImportPreview {
  const candidates: { row: number; question: DiagnosticQuestionInput }[] = [
    { row: 2, question: { stage: 'primary', grade: 1, schoolType: 'national', level: 'prebasic', prompt: '¿Cuánto es 9 + 4?', options: ['11', '12', '13', '14'], correctOption: 1, material: null } },
    { row: 3, question: { stage: 'primary', grade: 2, schoolType: 'national', level: 'prebasic', prompt: '¿Cuánto es 7 × 3?', options: ['21', '20', '24', '18'], correctOption: 0, material: null } },
    { row: 4, question: { stage: 'primary', grade: 4, schoolType: 'private', level: 'basic', prompt: '', options: ['1', '2', '3', '4'], correctOption: 2, material: null } },
    { row: 5, question: { stage: 'primary', grade: 5, schoolType: 'national', level: 'intermediate', prompt: '¿Cuánto es 1/2 + 1/2?', options: ['1', '2', '3', '4'], correctOption: 4, material: null } },
    { row: 6, question: { stage: 'primary', grade: 7, schoolType: 'national', level: 'intermediate', prompt: '¿Cuál es el perímetro de un triángulo de lados 3, 4 y 5?', options: ['10', '12', '7', '60'], correctOption: 1, material: null } },
  ];
  const errors = candidates.flatMap((c) => checkQuestion(c.question).map((e) => ({ row: c.row, message: `${e.column}: ${e.message}` })));
  const questions = candidates.filter((c) => !errors.some((e) => e.row === c.row)).map((c) => c.question);
  return { importId: errors.length ? null : randomUUID(), fileName, totalRows: candidates.length, errors, questions };
}

export const mockDiagnosticAdmin: DiagnosticAdminService = {
  async listQuestions(ctx, stage) {
    requireAdmin(ctx);
    await delay();
    return store().questions.filter((q) => q.stage === stage);
  },

  async saveQuestion(ctx, question) {
    requireAdmin(ctx);
    await delay();
    const problem = checkQuestion(question)[0];
    if (problem) throw new ApiError('validation', 'Revisa la pregunta', 422, undefined, problem.message);
    const s = store();
    if (question.id) {
      const index = s.questions.findIndex((q) => q.id === question.id);
      if (index < 0) throw new ApiError('not_found', 'La pregunta ya no existe', 404);
      s.questions[index] = { ...question, id: question.id };
      return s.questions[index];
    }
    const created: DiagnosticQuestionAdmin = { ...question, id: randomUUID() };
    s.questions.push(created);
    return created;
  },

  async uploadImport(ctx, file, _group) {
    requireAdmin(ctx);
    await delay();
    const preview = sampleImport(file.name);
    if (preview.importId) store().imports.set(preview.importId, { preview, published: false });
    return preview;
  },

  async publishImport(ctx, importId) {
    requireAdmin(ctx);
    await delay();
    const found = store().imports.get(importId);
    if (!found) throw new ApiError('not_found', 'Importación no encontrada', 404);
    if (found.published) throw new ApiError('conflict', 'Esta carga ya se publicó', 409);
    const s = store();
    for (const q of found.preview.questions) s.questions.push({ ...q, id: randomUUID() });
    found.published = true;
    return { published: found.preview.questions.length };
  },

  async listProspects(ctx, filters) {
    requireAdmin(ctx);
    await delay();
    return filterProspects(
      store().prospects.map((p) => ({ ...p.item, status: p.status })),
      filters,
    );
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
        return { attemptId: p.item.id, answers, score, level: { code, label: LEVEL_NAME[code] }, levels };
      })()
    : null;
  const { strengths, weaknesses } = exam ? strengthsAndWeaknesses(exam.levels) : { strengths: [], weaknesses: [] };
  return {
    ...p.item,
    status: p.status,
    exam,
    strengths,
    weaknesses,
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
