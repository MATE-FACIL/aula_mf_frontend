import 'server-only';
import { randomInt, randomUUID } from 'node:crypto';
import { ApiError } from '@/lib/http/errors';
import type { PublicDiagnosticApi } from './api';
import { ACCESS_CODE_ALPHABET, accessCodeExpiry } from './validation';
import { AUTO_SUBMIT_ON_TIMEOUT, EXAM_DURATION_MINUTES } from './config';
import type { DiagnosticLevel, ExamMaterial, ExamQuestion, ParentPortalData, RegistrationInput } from './types';
import { LEVEL_ORDER } from './types';

// Modo MOCK del diagnóstico público: estado en memoria del proceso (se reinicia al reiniciar el servidor).
// Las respuestas correctas viven solo aquí, en el servidor: nunca viajan al navegador.
// El banco de preguntas es de EJEMPLO (no es el banco académico real de SCRUM-47) y es el mismo para primaria y secundaria.

const LATENCY_MS = Number(process.env.MOCK_LATENCY_MS ?? 120);
const delay = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));

interface BankItem {
  level: DiagnosticLevel;
  statement: string;
  material: ExamMaterial | null;
  options: string[];
  correct: number;
}

// 5 preguntas por nivel. Materiales: texto, gráfica, imagen y video de muestra.
const BANK: BankItem[] = [
  { level: 'prebasico', statement: '¿Cuánto es 3 + 5?', material: null, options: ['6', '7', '8', '9'], correct: 2 },
  { level: 'prebasico', statement: '¿Qué número sigue? 2, 4, 6, __', material: null, options: ['7', '8', '9', '10'], correct: 1 },
  { level: 'prebasico', statement: '¿Cuál es el número mayor?', material: null, options: ['14', '41', 'Son iguales', 'No se puede saber'], correct: 1 },
  {
    level: 'prebasico',
    statement: '¿Qué día se vendieron más manzanas?',
    material: { kind: 'chart', title: 'Manzanas vendidas por día', labels: ['Lunes', 'Martes', 'Miércoles', 'Jueves'], values: [4, 7, 5, 8] },
    options: ['Lunes', 'Martes', 'Miércoles', 'Jueves'],
    correct: 3,
  },
  {
    level: 'prebasico',
    statement: 'Cuenta las manzanas de la imagen.',
    material: { kind: 'image', url: '/diagnostico/material/manzanas.svg', alt: 'Seis manzanas rojas en dos filas de tres' },
    options: ['4', '5', '6', '7'],
    correct: 2,
  },
  { level: 'basico', statement: '¿Cuánto es 7 × 8?', material: null, options: ['54', '56', '58', '64'], correct: 1 },
  { level: 'basico', statement: 'Un cuaderno cuesta S/ 4. ¿Cuánto cuestan 3 cuadernos?', material: null, options: ['S/ 7', 'S/ 10', 'S/ 12', 'S/ 14'], correct: 2 },
  {
    level: 'basico',
    statement: '¿Cuántos caramelos recibe cada amigo?',
    material: { kind: 'text', body: 'Ana tiene 24 caramelos y los reparte en partes iguales entre 6 amigos.' },
    options: ['3', '4', '5', '6'],
    correct: 1,
  },
  { level: 'basico', statement: '¿Cuánto es 1/2 + 1/4?', material: null, options: ['2/6', '3/4', '1/3', '2/4'], correct: 1 },
  { level: 'basico', statement: '¿Cuál es el perímetro de un cuadrado de lado 5 cm?', material: null, options: ['10 cm', '20 cm', '25 cm', '15 cm'], correct: 1 },
  { level: 'intermedio', statement: 'Resuelve: 2x + 3 = 11. ¿Cuánto vale x?', material: null, options: ['3', '4', '5', '7'], correct: 1 },
  {
    level: 'intermedio',
    statement: '¿Cuánto subió la temperatura del lunes al martes?',
    material: { kind: 'chart', title: 'Temperatura máxima (°C)', labels: ['Lunes', 'Martes', 'Miércoles'], values: [18, 22, 20] },
    options: ['2 °C', '4 °C', '3 °C', '5 °C'],
    correct: 1,
  },
  { level: 'intermedio', statement: '¿Qué porcentaje es 15 de 60?', material: null, options: ['20 %', '25 %', '15 %', '30 %'], correct: 1 },
  {
    level: 'intermedio',
    statement: '¿Cuál es el área del terreno?',
    material: { kind: 'text', body: 'Un terreno rectangular mide 12 m de largo y 5 m de ancho.' },
    options: ['17 m²', '34 m²', '60 m²', '120 m²'],
    correct: 2,
  },
  { level: 'intermedio', statement: 'Si 3 lápices cuestan S/ 6, ¿cuánto cuestan 7 lápices?', material: null, options: ['S/ 12', 'S/ 14', 'S/ 15', 'S/ 18'], correct: 1 },
  { level: 'avanzado', statement: 'Resuelve x² − 5x + 6 = 0. ¿Cuál es una solución?', material: null, options: ['1', '2', '−2', '−3'], correct: 1 },
  {
    level: 'avanzado',
    statement: 'Mira el video y responde: ¿cuántos segundos dura?',
    material: { kind: 'video', url: '/diagnostico/material/video-demo.mp4', title: 'Video de muestra' },
    options: ['2 s', '4 s', '6 s', '8 s'],
    correct: 1,
  },
  { level: 'avanzado', statement: '¿Cuál es la pendiente de la recta y = −2x + 5?', material: null, options: ['5', '−2', '2', '−5'], correct: 1 },
  { level: 'avanzado', statement: 'Si f(x) = 3x − 1, ¿cuánto vale f(4)?', material: null, options: ['10', '11', '12', '13'], correct: 1 },
  {
    level: 'avanzado',
    statement: '¿Cuál es la velocidad media del auto?',
    material: { kind: 'text', body: 'Un auto recorre 180 km en 2 horas y 30 minutos.' },
    options: ['60 km/h', '72 km/h', '75 km/h', '90 km/h'],
    correct: 1,
  },
];

// Orden por nivel (prebásico → avanzado) y ids estables para el alumno.
const QUESTIONS = LEVEL_ORDER.flatMap((level) => BANK.filter((item) => item.level === level)).map((item, i) => ({
  ...item,
  id: `q${String(i + 1).padStart(2, '0')}`,
}));

interface Prospect {
  id: string;
  accessCode: string;
  expiresAt: number;
  input: RegistrationInput;
  studentEmail: string | null;
  attemptId: string | null;
}

interface Attempt {
  id: string;
  prospectId: string;
  startedAt: number;
  endsAt: number;
  answers: Record<string, number>;
  submitted: boolean;
}

interface Store {
  prospects: Map<string, Prospect>;
  byEmail: Map<string, string>;
  byCode: Map<string, string>;
  attempts: Map<string, Attempt>;
}

// Guardado en globalThis para que sobreviva a la recarga en caliente de desarrollo.
const globalStore = globalThis as unknown as { __publicDiagnosticMock?: Store };
const store: Store = (globalStore.__publicDiagnosticMock ??= {
  prospects: new Map(),
  byEmail: new Map(),
  byCode: new Map(),
  attempts: new Map(),
});

const newAccessCode = () => {
  for (;;) {
    const code = Array.from({ length: 8 }, () => ACCESS_CODE_ALPHABET[randomInt(ACCESS_CODE_ALPHABET.length)]).join('');
    if (!store.byCode.has(code)) return code;
  }
};

function findProspect(entry: { email: string } | { accessCode: string }): Prospect | undefined {
  const id = 'email' in entry ? store.byEmail.get(entry.email) : store.byCode.get(entry.accessCode);
  return id ? store.prospects.get(id) : undefined;
}

function prospectAttempt(prospect: Prospect): Attempt | undefined {
  return prospect.attemptId ? store.attempts.get(prospect.attemptId) : undefined;
}

/** Si el tiempo ya venció y el examen sigue abierto, lo cierra (auto-envío según la configuración). */
function closeIfExpired(attempt: Attempt) {
  if (!attempt.submitted && AUTO_SUBMIT_ON_TIMEOUT && Date.now() >= attempt.endsAt) attempt.submitted = true;
}

function toQuestions(attempt: Attempt): ExamQuestion[] {
  return QUESTIONS.map((q) => ({
    id: q.id,
    level: q.level,
    statement: q.statement,
    material: q.material,
    options: q.options,
    selectedOption: attempt.answers[q.id] ?? null,
  }));
}

function sessionOf(prospect: Prospect, attempt: Attempt) {
  return {
    attemptId: attempt.id,
    student: { name: prospect.input.student.name },
    school: { name: prospect.input.student.schoolName },
    startedAt: new Date(attempt.startedAt).toISOString(),
    endsAt: new Date(attempt.endsAt).toISOString(),
  };
}

function attemptOrThrow(attemptId: string): Attempt {
  const attempt = store.attempts.get(attemptId);
  if (!attempt) throw new ApiError('not_found', 'Examen no encontrado', 404, undefined, 'No encontramos tu examen. Vuelve a ingresar.');
  return attempt;
}

export const mockPublicDiagnostic: PublicDiagnosticApi = {
  async register(input) {
    await delay();
    const id = randomUUID();
    const accessCode = newAccessCode();
    const email = input.guardian.email;
    const prospect: Prospect = { id, accessCode, expiresAt: accessCodeExpiry(new Date()).getTime(), input, studentEmail: null, attemptId: null };
    store.prospects.set(id, prospect);
    store.byCode.set(accessCode, id);
    store.byEmail.set(email, id);
    return { prospectId: id, accessCode };
  },

  async startSession(entry) {
    await delay();
    const prospect = findProspect(entry);
    if (!prospect) throw new ApiError('not_found', 'No encontrado', 404, undefined, 'No encontramos ese código o correo. Revisa que esté bien escrito.');
    if (Date.now() > prospect.expiresAt) {
      throw new ApiError('forbidden', 'Código vencido', 403, undefined, 'El código ya venció. Vuelve a registrarte para obtener uno nuevo.');
    }
    const existing = prospectAttempt(prospect);
    if (existing) {
      closeIfExpired(existing);
      if (existing.submitted) {
        throw new ApiError('conflict', 'Examen ya enviado', 409, undefined, 'Este examen ya fue enviado. El código ya no sirve para volver a rendir.');
      }
      return sessionOf(prospect, existing); // retoma el mismo examen: el reloj no se reinicia
    }
    const now = Date.now();
    const attempt: Attempt = { id: randomUUID(), prospectId: prospect.id, startedAt: now, endsAt: now + EXAM_DURATION_MINUTES * 60_000, answers: {}, submitted: false };
    store.attempts.set(attempt.id, attempt);
    prospect.attemptId = attempt.id;
    return sessionOf(prospect, attempt);
  },

  async getAttempt(attemptId) {
    await delay();
    const attempt = store.attempts.get(attemptId);
    if (!attempt) return null;
    closeIfExpired(attempt);
    const prospect = store.prospects.get(attempt.prospectId);
    if (!prospect) return null;
    return {
      ...sessionOf(prospect, attempt),
      studentEmail: prospect.studentEmail,
      submitted: attempt.submitted,
      questions: toQuestions(attempt),
    };
  },

  async saveAnswer(attemptId, questionId, optionIndex) {
    await delay();
    const attempt = attemptOrThrow(attemptId);
    closeIfExpired(attempt);
    if (attempt.submitted || Date.now() >= attempt.endsAt) {
      throw new ApiError('conflict', 'Examen cerrado', 409, undefined, 'El examen ya se cerró; no se pueden cambiar respuestas.');
    }
    const question = QUESTIONS.find((q) => q.id === questionId);
    if (!question || !Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= question.options.length) {
      throw new ApiError('validation', 'Respuesta no válida', 400, undefined, 'Esa respuesta no es válida.');
    }
    attempt.answers[questionId] = optionIndex;
  },

  async saveStudentEmail(attemptId, email) {
    await delay();
    const attempt = attemptOrThrow(attemptId);
    if (attempt.submitted) throw new ApiError('conflict', 'Examen cerrado', 409, undefined, 'El examen ya se envió.');
    const prospect = store.prospects.get(attempt.prospectId);
    if (prospect) prospect.studentEmail = email;
  },

  async submit(attemptId) {
    await delay();
    const attempt = attemptOrThrow(attemptId);
    attempt.submitted = true; // cierra la sesión de examen: el código ya no vuelve a abrirlo
  },

  async parentSignIn(email) {
    await delay();
    const id = store.byEmail.get(email.trim().toLowerCase());
    return id ?? null;
  },

  async parentPortal(prospectId) {
    await delay();
    const prospect = store.prospects.get(prospectId);
    if (!prospect) return null;
    const attempt = prospectAttempt(prospect);
    if (attempt) closeIfExpired(attempt);
    const examStatus = !attempt ? 'registrado' : attempt.submitted ? 'enviado' : 'iniciado';
    const data: ParentPortalData = {
      guardian: { name: prospect.input.guardian.name, email: prospect.input.guardian.email },
      student: prospect.input.student,
      examStatus,
      result: null, // hasta que el administrador lo libere (SCRUM-87)
      catalog: [
        { area: 'Matemáticas', name: 'Matemáticas por niveles', note: 'Ejemplo · pendiente de confirmar' },
        { area: 'Programación', name: 'Programación para niños', note: 'Ejemplo · pendiente de confirmar' },
        { area: 'Inteligencia Artificial', name: 'IA para estudiar', note: 'Ejemplo · pendiente de confirmar' },
        { area: 'Habilidades digitales', name: 'Habilidades digitales', note: 'Ejemplo · pendiente de confirmar' },
      ],
    };
    return data;
  },
};
