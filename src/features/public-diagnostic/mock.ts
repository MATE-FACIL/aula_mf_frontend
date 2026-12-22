import 'server-only';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { ApiError } from '@/lib/http/errors';
import type { ExamCredentials, PublicDiagnosticApi } from './api';
import { ACCESS_CODE_ALPHABET, accessCodeExpiry } from './validation';
import { AUTO_SUBMIT_ON_TIMEOUT, EXAM_DURATION_MINUTES } from './config';
import { LEVEL_ORDER, type DiagnosticLevel, type ExamAttempt, type ExamQuestion, type MaterialView, type ParentPortal, STAGE_LABEL, type RegistrationInput } from './types';

// Modo MOCK del diagnóstico público (API_MODE=mock): estado en memoria del proceso (se reinicia al reiniciar el servidor).
// Replica el contrato del backend: ids GUID, respuesta { option } con 0 a 3, token por intento y cierre automático al llegar a cero.
// Las respuestas correctas viven solo aquí, en el servidor. El banco es de EJEMPLO, igual para primaria y secundaria.

const LATENCY_MS = Number(process.env.MOCK_LATENCY_MS ?? 120);
const delay = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));

const text = (body: string): MaterialView => ({ kind: 'text', text: body, url: null });
const none: MaterialView = { kind: 'none', text: null, url: null };

interface BankItem {
  level: DiagnosticLevel;
  statement: string;
  material: MaterialView;
  options: string[];
  correct: number;
}

// 5 preguntas por nivel: texto, gráfica (descrita en texto), imagen y video de muestra.
const BANK: BankItem[] = [
  { level: 'prebasic', statement: '¿Cuánto es 3 + 5?', material: none, options: ['6', '7', '8', '9'], correct: 2 },
  { level: 'prebasic', statement: '¿Qué número sigue? 2, 4, 6, __', material: none, options: ['7', '8', '9', '10'], correct: 1 },
  { level: 'prebasic', statement: '¿Cuál es el número mayor?', material: none, options: ['14', '41', 'Son iguales', 'No se puede saber'], correct: 1 },
  {
    level: 'prebasic',
    statement: '¿Qué día se vendieron más manzanas?',
    material: text('Gráfica «Manzanas vendidas por día»: lunes 4, martes 7, miércoles 5, jueves 8.'),
    options: ['Lunes', 'Martes', 'Miércoles', 'Jueves'],
    correct: 3,
  },
  {
    level: 'prebasic',
    statement: 'Cuenta las manzanas de la imagen.',
    material: { kind: 'image', text: 'Seis manzanas rojas en dos filas de tres', url: '/diagnostico/material/manzanas.svg' },
    options: ['4', '5', '6', '7'],
    correct: 2,
  },
  { level: 'basic', statement: '¿Cuánto es 7 × 8?', material: none, options: ['54', '56', '58', '64'], correct: 1 },
  { level: 'basic', statement: 'Un cuaderno cuesta S/ 4. ¿Cuánto cuestan 3 cuadernos?', material: none, options: ['S/ 7', 'S/ 10', 'S/ 12', 'S/ 14'], correct: 2 },
  {
    level: 'basic',
    statement: '¿Cuántos caramelos recibe cada amigo?',
    material: text('Ana tiene 24 caramelos y los reparte en partes iguales entre 6 amigos.'),
    options: ['3', '4', '5', '6'],
    correct: 1,
  },
  { level: 'basic', statement: '¿Cuánto es 1/2 + 1/4?', material: none, options: ['2/6', '3/4', '1/3', '2/4'], correct: 1 },
  { level: 'basic', statement: '¿Cuál es el perímetro de un cuadrado de lado 5 cm?', material: none, options: ['10 cm', '20 cm', '25 cm', '15 cm'], correct: 1 },
  { level: 'intermediate', statement: 'Resuelve: 2x + 3 = 11. ¿Cuánto vale x?', material: none, options: ['3', '4', '5', '7'], correct: 1 },
  {
    level: 'intermediate',
    statement: '¿Cuánto subió la temperatura del lunes al martes?',
    material: text('Gráfica «Temperatura máxima»: lunes 18 °C, martes 22 °C, miércoles 20 °C.'),
    options: ['2 °C', '4 °C', '3 °C', '5 °C'],
    correct: 1,
  },
  { level: 'intermediate', statement: '¿Qué porcentaje es 15 de 60?', material: none, options: ['20 %', '25 %', '15 %', '30 %'], correct: 1 },
  {
    level: 'intermediate',
    statement: '¿Cuál es el área del terreno?',
    material: text('Un terreno rectangular mide 12 m de largo y 5 m de ancho.'),
    options: ['17 m²', '34 m²', '60 m²', '120 m²'],
    correct: 2,
  },
  { level: 'intermediate', statement: 'Si 3 lápices cuestan S/ 6, ¿cuánto cuestan 7 lápices?', material: none, options: ['S/ 12', 'S/ 14', 'S/ 15', 'S/ 18'], correct: 1 },
  { level: 'advanced', statement: 'Resuelve x² − 5x + 6 = 0. ¿Cuál es una solución?', material: none, options: ['1', '2', '−2', '−3'], correct: 1 },
  {
    level: 'advanced',
    statement: 'Mira el video y responde: ¿cuántos segundos dura?',
    material: { kind: 'video', text: 'Video de muestra', url: '/diagnostico/material/video-demo.mp4' },
    options: ['2 s', '4 s', '6 s', '8 s'],
    correct: 1,
  },
  { level: 'advanced', statement: '¿Cuál es la pendiente de la recta y = −2x + 5?', material: none, options: ['5', '−2', '2', '−5'], correct: 1 },
  { level: 'advanced', statement: 'Si f(x) = 3x − 1, ¿cuánto vale f(4)?', material: none, options: ['10', '11', '12', '13'], correct: 1 },
  {
    level: 'advanced',
    statement: '¿Cuál es la velocidad media del auto?',
    material: text('Un auto recorre 180 km en 2 horas y 30 minutos.'),
    options: ['60 km/h', '72 km/h', '75 km/h', '90 km/h'],
    correct: 1,
  },
];

/** Id GUID estable por pregunta (el backend usa GUID; el mock también). */
const guidOf = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// Orden por nivel (prebásico → avanzado), como en el backend.
const QUESTIONS = LEVEL_ORDER.flatMap((level) => BANK.filter((item) => item.level === level)).map((item, i) => ({
  ...item,
  id: guidOf(i + 1),
  number: i + 1,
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
  token: string;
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
    const code = Array.from({ length: 6 }, () => ACCESS_CODE_ALPHABET[randomInt(ACCESS_CODE_ALPHABET.length)]).join('');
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

function sessionOf(prospect: Prospect, attempt: Attempt) {
  return {
    attemptId: attempt.id,
    student: { name: prospect.input.student.name },
    school: { name: prospect.input.student.schoolName },
    startedAt: new Date(attempt.startedAt).toISOString(),
    endsAt: new Date(attempt.endsAt).toISOString(),
  };
}

/** Solo quien tiene el id Y el token del intento puede tocarlo; si no, es «no encontrado». */
function attemptFor(creds: ExamCredentials): Attempt {
  const attempt = store.attempts.get(creds.attemptId);
  if (!attempt || creds.token !== attempt.token) {
    throw new ApiError('not_found', 'Examen no encontrado', 404, undefined, 'No encontramos tu examen. Vuelve a ingresar.');
  }
  return attempt;
}

export const mockPublicDiagnostic: PublicDiagnosticApi = {
  async register(input) {
    await delay();
    const id = randomUUID();
    const accessCode = newAccessCode();
    const prospect: Prospect = { id, accessCode, expiresAt: accessCodeExpiry(new Date()).getTime(), input, studentEmail: null, attemptId: null };
    store.prospects.set(id, prospect);
    store.byCode.set(accessCode, id);
    store.byEmail.set(input.guardian.email, id);
    return { prospectId: id, accessCode };
  },

  async startSession(entry) {
    await delay();
    const prospect = findProspect(entry);
    if (!prospect) throw new ApiError('not_found', 'No encontrado', 404, undefined, 'No encontramos ese código o correo. Revisa que esté bien escrito.');
    if (Date.now() > prospect.expiresAt) {
      throw new ApiError('not_found', 'Código vencido', 404, undefined, 'El código no es válido o ya venció. Pide uno nuevo en el registro.');
    }
    const existing = prospectAttempt(prospect);
    if (existing) {
      closeIfExpired(existing);
      if (existing.submitted) {
        throw new ApiError('conflict', 'Examen ya enviado', 409, undefined, 'Este examen ya fue enviado. El código ya no sirve para volver a rendir.');
      }
      return { session: sessionOf(prospect, existing), token: existing.token }; // retoma: el reloj no se reinicia
    }
    const now = Date.now();
    const attempt: Attempt = {
      id: randomUUID(),
      prospectId: prospect.id,
      token: randomBytes(24).toString('base64url'),
      startedAt: now,
      endsAt: now + EXAM_DURATION_MINUTES * 60_000,
      answers: {},
      submitted: false,
    };
    store.attempts.set(attempt.id, attempt);
    prospect.attemptId = attempt.id;
    return { session: sessionOf(prospect, attempt), token: attempt.token };
  },

  async getAttempt(creds) {
    await delay();
    const attempt = store.attempts.get(creds.attemptId);
    if (!attempt || creds.token !== attempt.token) return null;
    closeIfExpired(attempt);
    const prospect = store.prospects.get(attempt.prospectId);
    if (!prospect) return null;
    const questions: ExamQuestion[] = QUESTIONS.map((q) => ({
      id: q.id,
      number: q.number,
      level: q.level,
      statement: q.statement,
      material: q.material,
      options: q.options,
      selectedOption: attempt.answers[q.id] ?? null,
    }));
    const session = sessionOf(prospect, attempt);
    const view: ExamAttempt = {
      attemptId: attempt.id,
      submitted: attempt.submitted,
      startedAt: session.startedAt,
      endsAt: session.endsAt,
      student: session.student,
      school: session.school,
      studentEmail: prospect.studentEmail,
      questions,
    };
    return view;
  },

  async saveAnswer(creds, questionId, option) {
    await delay();
    const attempt = attemptFor(creds);
    closeIfExpired(attempt);
    if (attempt.submitted || Date.now() >= attempt.endsAt) {
      throw new ApiError('conflict', 'Examen cerrado', 409, undefined, 'El examen ya se cerró; no se pueden cambiar respuestas.');
    }
    const question = QUESTIONS.find((q) => q.id === questionId);
    if (!question) throw new ApiError('not_found', 'Pregunta no encontrada', 404, undefined, 'La pregunta ya no está disponible.');
    if (!Number.isInteger(option) || option < 0 || option > 3) {
      throw new ApiError('validation', 'Respuesta no válida', 400, undefined, 'Elige una de las cuatro opciones.');
    }
    attempt.answers[questionId] = option;
  },

  async saveStudentEmail(creds, email) {
    await delay();
    const attempt = attemptFor(creds);
    if (attempt.submitted) throw new ApiError('conflict', 'Examen cerrado', 409, undefined, 'El examen ya se envió.');
    const prospect = store.prospects.get(attempt.prospectId);
    if (prospect) prospect.studentEmail = email;
  },

  async submit(creds) {
    await delay();
    const attempt = attemptFor(creds);
    attempt.submitted = true; // cierra la sesión de examen: el código ya no vuelve a abrirlo
  },

  async parentSignIn(email, accessCode) {
    await delay();
    const prospect = findProspect({ accessCode: accessCode.trim().toUpperCase() });
    if (!prospect || prospect.input.guardian.email.toLowerCase() !== email.trim().toLowerCase()) return null;
    return prospect.id;
  },

  async parentPortal(token) {
    await delay();
    const prospect = store.prospects.get(token);
    if (!prospect) return null;
    const attempt = prospectAttempt(prospect);
    if (attempt) closeIfExpired(attempt);
    const state = !attempt ? 'pending' : attempt.submitted ? 'finished' : 'in_progress';
    const stateLabel = state === 'pending' ? 'Pendiente de iniciar' : state === 'finished' ? 'Terminado' : 'En curso';
    const data: ParentPortal = {
      child: {
        name: prospect.input.student.name,
        stage: prospect.input.student.stage,
        stageLabel: STAGE_LABEL[prospect.input.student.stage],
        grade: prospect.input.student.grade,
        schoolName: prospect.input.student.schoolName,
      },
      status: attempt ? (attempt.submitted ? 'with_result' : 'in_test') : 'registered',
      statusLabel: attempt ? (attempt.submitted ? 'Con resultado' : 'En prueba') : 'Registrado',
      exam: { state, stateLabel, startedAt: null, endsAt: null, submittedAt: null },
      result: null, // hasta que el administrador lo libere (SCRUM-87)
      enrolled: false,
    };
    return data;
  },
};
