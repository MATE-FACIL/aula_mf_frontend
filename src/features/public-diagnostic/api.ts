import type { ExamAttempt, ExamEntry, ExamFicha, ExamSession, ParentPortal, RegistrationInput, RegistrationResult } from './types';

/** Credenciales de un examen abierto: id del intento y, si el backend la envía, la cookie pd_examen. */
export interface ExamCredentials {
  attemptId: string;
  token: string | null;
}

/** Contrato que usan las Server Actions. Mock y HTTP lo cumplen igual. */
export interface PublicDiagnosticApi {
  register(input: RegistrationInput): Promise<RegistrationResult>;
  /** Abre (o retoma) el examen. Devuelve la sesión y, si la hay, el token de la cookie pd_examen. */
  startSession(entry: ExamEntry): Promise<{ session: ExamSession; token: string | null }>;
  /** null si el examen no existe. Nunca incluye respuestas correctas. */
  getAttempt(creds: ExamCredentials, ficha: ExamFicha): Promise<ExamAttempt | null>;
  saveAnswer(creds: ExamCredentials, questionId: string, option: number): Promise<void>;
  /** Correo del alumno de 13 años o más. No crea cuenta. */
  saveStudentEmail(creds: ExamCredentials, email: string): Promise<void>;
  /** Envía el examen. Si el tiempo ya venció, el backend lo cierra igual. */
  submit(creds: ExamCredentials): Promise<void>;
  /** Ingreso del padre con su correo y el código de acceso. Devuelve el token del portal, o null si no coincide. */
  parentSignIn(email: string, accessCode: string): Promise<string | null>;
  /** Portal del padre con su token. null si el token venció o no es válido. */
  parentPortal(token: string): Promise<ParentPortal | null>;
}
