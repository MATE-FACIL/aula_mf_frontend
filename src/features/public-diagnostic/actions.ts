'use server';

import { redirect } from 'next/navigation';
import { clientIp, runAction, cleanText, type ActionResult } from '@/server/action-utils';
import { createRateLimiter } from '@/lib/rate-limit';
import { ApiError } from '@/lib/http/errors';
import { publicDiagnostic, publicDiagnosticIsMock } from './service';
import { clearExamAttempt, clearParentProspect, examAttemptId, EXAM_PAGE, PARENT_PATH, setExamAttempt, setParentProspect } from './session';
import { isEmail, parseExamEntry, validateRegistration, type RegistrationErrors } from './validation';
import type { RegistrationResult } from './types';

// Acciones del diagnóstico público. Las rutas y el id del examen viajan en cookies httpOnly, no en la URL.
// Límites por IP para registros e ingresos (antes de llamar a la API).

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
  await setExamAttempt(response.data.attemptId);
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

async function currentAttempt(): Promise<string> {
  const id = await examAttemptId();
  // No es «unauthorized» a propósito: runAction redirigiría al ingreso de la plataforma, que no aplica al alumno.
  if (!id) throw new ApiError('not_found', 'Sin examen abierto', 404, undefined, 'Tu sesión de examen terminó. Vuelve a ingresar.');
  return id;
}

/** Correo del alumno de 13 años o más (SCRUM-47). No crea cuenta. */
export async function saveStudentEmailAction(form: FormData): Promise<ActionResult<null>> {
  return runAction(async () => {
    const email = cleanText(form.get('email'), 254).toLowerCase();
    if (!isEmail(email)) throw new ApiError('validation', 'Correo no válido', 400, undefined, 'Escribe un correo válido.');
    await publicDiagnostic.saveStudentEmail(await currentAttempt(), email);
    return null;
  });
}

export async function saveAnswerAction(questionId: string, optionIndex: number): Promise<ActionResult<null>> {
  return runAction(async () => {
    const attemptId = await currentAttempt();
    const limited = await limitBy(answerLimiter, attemptId);
    if (limited) throw new ApiError('rate_limited', 'Demasiadas respuestas seguidas', 429, 60, limited);
    if (typeof questionId !== 'string' || questionId.length > 64) throw new ApiError('validation', 'Pregunta no válida', 400);
    await publicDiagnostic.saveAnswer(attemptId, questionId, optionIndex);
    return null;
  });
}

/** «Terminar prueba» confirmado. Cierra la sesión de examen: el código ya no vuelve a abrirlo. */
export async function submitExamAction(): Promise<ActionResult<null>> {
  const response = await runAction(async () => {
    await publicDiagnostic.submit(await currentAttempt());
    return null;
  });
  if (!response.ok) return response;
  await clearExamAttempt();
  // Confirmación desde el servidor: borrar la cookie refresca la ruta y perdería el estado del cliente.
  redirect(`${EXAM_PAGE}?enviado=1`);
}

// ── Portal del padre (SCRUM-48, método de ingreso PENDIENTE) ──

export interface ParentSignInState {
  error?: string;
}

export async function parentSignInAction(_prev: ParentSignInState, form: FormData): Promise<ParentSignInState> {
  if (!publicDiagnosticIsMock) return { error: 'El portal del padre aún no está disponible en este entorno.' };
  const limited = await limitBy(entryLimiter, await clientIp());
  if (limited) return { error: limited };
  const email = cleanText(form.get('email'), 254).toLowerCase();
  if (!isEmail(email)) return { error: 'Escribe un correo válido.' };
  const response = await runAction(() => publicDiagnostic.parentSignIn(email));
  if (!response.ok) return { error: response.error };
  // Mensaje genérico a propósito: no revela si el correo está registrado.
  if (!response.data) return { error: 'Si el correo está registrado, podrás entrar. Revísalo e inténtalo de nuevo.' };
  await setParentProspect(response.data);
  redirect(PARENT_PATH);
}

export async function parentSignOutAction(): Promise<void> {
  await clearParentProspect();
  redirect(`${PARENT_PATH}/ingreso`);
}
