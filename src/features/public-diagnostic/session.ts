import 'server-only';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { EXAM_DURATION_MINUTES } from './config';
import type { ExamCredentials } from './api';
import type { ExamFicha } from './types';

// Cookies de las dos sesiones públicas, separadas de la sesión de la plataforma (SESSION_COOKIE):
// - Examen (solo ruta /prueba-de-entrada, httpOnly, nunca se leen desde JavaScript):
//   pd_examen = token que devuelve el backend (si lo envía); pd_examen_id = id del intento; pd_examen_ficha = nombre,
//   colegio y correo del alumno, para pintar las pantallas (el backend no los repite en cada lectura).
// - Padre: portal de padre (rol distinto del alumno).

export const EXAM_PATH = '/prueba-de-entrada';
/** Página de ingreso y examen (destino de los redirects). */
export const EXAM_PAGE = '/prueba-de-entrada/examen';
export const PARENT_PATH = '/padre';
const TOKEN_COOKIE = 'pd_examen';
const ID_COOKIE = 'pd_examen_id';
const FICHA_COOKIE = 'pd_examen_ficha';
const PARENT_COOKIE = 'pd_padre';

const base = (path: string, maxAge: number) => ({ httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path, maxAge });
const EXAM_MAX_AGE = (EXAM_DURATION_MINUTES + 30) * 60;

/** Hora del servidor para el reloj del examen (la página se renderiza en cada petición). */
export async function currentServerTime(): Promise<number> {
  await connection();
  return Date.now();
}

export interface ExamSessionCookie extends ExamCredentials {
  ficha: ExamFicha;
}

export async function readExamSession(): Promise<ExamSessionCookie | undefined> {
  const store = await cookies();
  const attemptId = store.get(ID_COOKIE)?.value;
  if (!attemptId) return undefined;
  const token = store.get(TOKEN_COOKIE)?.value || null;
  const raw = store.get(FICHA_COOKIE)?.value;
  let ficha: ExamFicha = { studentName: '', schoolName: '', studentEmail: null };
  if (raw) {
    try {
      ficha = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as ExamFicha;
    } catch {
      // Cookie dañada: se usa una ficha vacía y el examen sigue; el alumno ve el nombre al reingresar.
    }
  }
  return { attemptId, token, ficha };
}

export async function writeExamSession(session: ExamSessionCookie) {
  const store = await cookies();
  if (session.token) store.set(TOKEN_COOKIE, session.token, base(EXAM_PATH, EXAM_MAX_AGE));
  store.set(ID_COOKIE, session.attemptId, base(EXAM_PATH, EXAM_MAX_AGE));
  store.set(FICHA_COOKIE, Buffer.from(JSON.stringify(session.ficha), 'utf8').toString('base64url'), base(EXAM_PATH, EXAM_MAX_AGE));
}

export async function updateExamStudentEmail(email: string) {
  const current = await readExamSession();
  if (!current) return;
  await writeExamSession({ ...current, ficha: { ...current.ficha, studentEmail: email } });
}

export async function clearExamSession() {
  const store = await cookies();
  for (const name of [TOKEN_COOKIE, ID_COOKIE, FICHA_COOKIE]) store.delete({ name, path: EXAM_PATH });
}

/** Token del portal del padre (httpOnly, solo /padre, 8 horas). Nunca llega al navegador como texto. */
export async function parentToken(): Promise<string | undefined> {
  return (await cookies()).get(PARENT_COOKIE)?.value;
}

export async function setParentToken(token: string) {
  (await cookies()).set(PARENT_COOKIE, token, base(PARENT_PATH, 8 * 60 * 60));
}

export async function clearParentToken() {
  (await cookies()).delete({ name: PARENT_COOKIE, path: PARENT_PATH });
}