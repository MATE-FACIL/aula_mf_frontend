import 'server-only';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { EXAM_DURATION_MINUTES } from './config';

// Cookies de las dos sesiones públicas, separadas de la sesión de la plataforma (SESSION_COOKIE):
// - Examen: solo guarda el id del intento. Nunca da acceso a panel, datos generales ni otras rutas.
// - Padre: portal de padre. Rol distinto del alumno.

/** Ruta de la cookie del examen: cubre todo el flujo público del alumno. */
export const EXAM_PATH = '/prueba-de-entrada';
/** Página de ingreso y examen (destino de los redirects). */
export const EXAM_PAGE = '/prueba-de-entrada/examen';
export const PARENT_PATH = '/padre';
const EXAM_COOKIE = 'pd_examen';
const PARENT_COOKIE = 'pd_padre';

const base = (path: string, maxAge: number) => ({ httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path, maxAge });

/** Hora del servidor para el reloj del examen (la página se renderiza en cada petición). */
export async function currentServerTime(): Promise<number> {
  await connection();
  return Date.now();
}

export async function examAttemptId(): Promise<string | undefined> {
  return (await cookies()).get(EXAM_COOKIE)?.value;
}

export async function setExamAttempt(attemptId: string) {
  // Un poco más que la prueba: si el alumno recarga, sigue dentro del mismo examen.
  (await cookies()).set(EXAM_COOKIE, attemptId, base(EXAM_PATH, (EXAM_DURATION_MINUTES + 30) * 60));
}

export async function clearExamAttempt() {
  (await cookies()).delete({ name: EXAM_COOKIE, path: EXAM_PATH });
}

export async function parentProspectId(): Promise<string | undefined> {
  return (await cookies()).get(PARENT_COOKIE)?.value;
}

export async function setParentProspect(prospectId: string) {
  (await cookies()).set(PARENT_COOKIE, prospectId, base(PARENT_PATH, 8 * 60 * 60));
}

export async function clearParentProspect() {
  (await cookies()).delete({ name: PARENT_COOKIE, path: PARENT_PATH });
}
