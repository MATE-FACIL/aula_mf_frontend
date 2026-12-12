'use server';

import { redirect } from 'next/navigation';
import { clientIp, runAction, cleanText, type ActionResult } from '@/server/action-utils';
import { createRateLimiter } from '@/lib/rate-limit';
import { ApiError } from '@/lib/http/errors';
import { publicDiagnostic } from './service';
import {
  clearExamSession, clearParentToken, EXAM_PAGE, PARENT_PATH, readExamSession, setParentToken, updateExamStudentEmail, writeExamSession,
  type ExamSessionCookie,
} from './session';
import { isEmail, normalizeAccessCode, parseExamEntry, validateRegistration, type RegistrationErrors } from './validation';
import type { RegistrationResult } from './types';
import type { ExamCredentials } from './api';

// Acciones del diagnóstico público. El id y el token del examen viajan en cookies httpOnly, nunca en la URL.
// Límites por IP para registros e ingresos (antes de llamar a la API).

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const registrationLimiter = createRateLimiter({ limit: 10, windowMs: 10 * 60_000 });
const entryLimiter = createRateLimiter({ limit: 10, windowMs: 5 * 60_000 });
const answerLimiter = createRateLimiter({ limit: 240, windowMs: 60_000 });

async function limitBy(limiter: ReturnType<typeof createRateLimiter>, key: string): Promise<string | null> {
  const result = limiter.consume(key);
  return result.allowed ? null : `Vas muy rápido. Espera ${result.retryAfterSec} s e inténtalo otra vez.`;
}

const formValues = (form: FormData) => Object.fromEntries([...form.entries()].map(([k, v]) => [k, typeof v === 'string' ? v : '']));

// ── Registro del padre (SCRUM-48) ──

export interface RegisterState {
  error?: string;
  errors?: RegistrationErrors;
  /** Valores escritos, para no perderlos si hay errores. */
  values?: Record<string, string>;
  result?: RegistrationResult;
}

export async function registerAction(_prev: RegisterState, form: FormData): Promise<RegisterState> {
  const values = formValues(form);
  const limited = await limitBy(registrationLimiter, await clientIp());
  if (limited) return { error: limited, values };
  const { errors, value } = validateRegistration(values);
  if (!value) return { error: 'Revisa los datos marcados en rojo.', errors, values };
  const response = await runAction(() => publicDiagnostic.register(value));
  return response.ok ? { result: response.data } : { error: response.error, values };
}

// ── Ingreso al examen con correo del padre o código (SCRUM-47) ──

export interface EntryState {
  error?: string;
}

async function openExam(raw: string): Promise<EntryState> {
  const limited = await limitBy(entryLimiter, await clientIp());
  if (limited) return { error: limited };
  const entry = parseExamEntry(raw);
  if (!entry) return { error: 'Escribe el correo del padre o el código de acceso.' };
  const response = await runAction(() => publicDiagnostic.startSession(entry));
  if (!response.ok) return { error: response.error };
  const { session, token } = response.data;
  await writeExamSession({
    attemptId: session.attemptId,
    token,
    ficha: { studentName: session.student.name, schoolName: session.school.name, studentEmail: null },
  });
  redirect(EXAM_PAGE);
}

export async function enterExamAction(_prev: EntryState, form: FormData): Promise<EntryState> {
  return openExam(cleanText(form.get('entry'), 200));
}

/** Botón «Empezar el examen ahora» del registro: usa el código que acaba de mostrarse. */
export async function startExamWithCodeAction(form: FormData): Promise<void> {
  const result = await openExam(cleanText(form.get('accessCode'), 20));
  if (result.error) redirect(`${EXAM_PAGE}?aviso=${encodeURIComponent(result.error)}`);
}

// ── Dentro del examen ──

/** Credenciales del examen abierto (cookies httpOnly). Sin ellas, el alumno vuelve al ingreso del examen. */
async function currentExam(): Promise<ExamSessionCookie> {
  const session = await readExamSession();
  // No es «unauthorized» a propósito: runAction redirigiría al ingreso de la plataforma, que no aplica al alumno.
  if (!session) throw new ApiError('not_found', 'Sin examen abierto', 404, undefined, 'Tu sesión de examen terminó. Vuelve a ingresar.');
  return session;
}

const credsOf = (session: ExamSessionCookie): ExamCredentials => ({ attemptId: session.attemptId, token: session.token });

/** Correo del alumno de 13 años o más (SCRUM-47). No crea cuenta. */
export async function saveStudentEmailAction(form: FormData): Promise<ActionResult<null>> {
  return runAction(async () => {
    const email = cleanText(form.get('email'), 254).toLowerCase();
    if (!isEmail(email)) throw new ApiError('validation', 'Correo no válido', 400, undefined, 'Escribe un correo válido.');
    const session = await currentExam();
    await publicDiagnostic.saveStudentEmail(credsOf(session), email);
    await updateExamStudentEmail(email);
    return null;
  });
}

export async function saveAnswerAction(questionId: string, option: number): Promise<ActionResult<null>> {
  return runAction(async () => {
    const session = await currentExam();
    const limited = await limitBy(answerLimiter, session.attemptId);
    if (limited) throw new ApiError('rate_limited', 'Demasiadas respuestas seguidas', 429, 60, limited);
    if (typeof questionId !== 'string' || !UUID_RE.test(questionId)) throw new ApiError('validation', 'Pregunta no válida', 400);
    if (!Number.isInteger(option) || option < 0 || option > 3) throw new ApiError('validation', 'Respuesta no válida', 400, undefined, 'Elige una de las cuatro opciones.');
    await publicDiagnostic.saveAnswer(credsOf(session), questionId, option);
    return null;
  });
}

/** «Terminar prueba» confirmado. Cierra la sesión de examen: el código ya no vuelve a abrirlo. */
export async function submitExamAction(): Promise<ActionResult<null>> {
  const response = await runAction(async () => {
    const session = await currentExam();
    await publicDiagnostic.submit(credsOf(session));
    return null;
  });
  if (!response.ok) return response;
  await clearExamSession();
  // Confirmación desde el servidor: borrar la cookie refresca la ruta y perdería el estado del cliente.
  redirect(`${EXAM_PAGE}?enviado=1`);
}

// ── Portal del padre (SCRUM-48, SCRUM-88): correo + código de acceso; el token queda en una cookie httpOnly ──

export interface ParentSignInState {
  error?: string;
}

export async function parentSignInAction(_prev: ParentSignInState, form: FormData): Promise<ParentSignInState> {
  const limited = await limitBy(entryLimiter, await clientIp());
  if (limited) return { error: limited };
  const email = cleanText(form.get('email'), 254).toLowerCase();
  const accessCode = normalizeAccessCode(cleanText(form.get('accessCode'), 12));
  if (!isEmail(email) || accessCode.length === 0) return { error: 'Escribe el correo y el código de acceso.' };
  const response = await runAction(() => publicDiagnostic.parentSignIn(email, accessCode));
  if (!response.ok) return { error: response.error };
  // Mensaje genérico a propósito: no revela si el correo o el código existen.
  if (!response.data) return { error: 'El correo o el código no coinciden, o el código ya venció.' };
  await setParentToken(response.data);
  redirect(PARENT_PATH);
}

export async function parentSignOutAction(): Promise<void> {
  await clearParentToken();
  redirect(`${PARENT_PATH}/ingreso`);
}