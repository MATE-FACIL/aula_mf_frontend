import type { ExamAttempt, ExamEntry, ExamSession, ParentPortalData, RegistrationInput, RegistrationResult } from './types';

/** Contrato que usan las Server Actions. Mock y HTTP lo cumplen igual. */
export interface PublicDiagnosticApi {
  register(input: RegistrationInput): Promise<RegistrationResult>;
  /** Abre (o retoma) el examen. Código o correo del padre. */
  startSession(entry: ExamEntry): Promise<ExamSession>;
  /** null si el examen no existe. Nunca incluye respuestas correctas. */
  getAttempt(attemptId: string): Promise<ExamAttempt | null>;
  saveAnswer(attemptId: string, questionId: string, optionIndex: number): Promise<void>;
  /** Correo del alumno de 13 años o más. No crea cuenta. */
  saveStudentEmail(attemptId: string, email: string): Promise<void>;
  submit(attemptId: string): Promise<void>;
  /** Acceso del padre a su portal. Mock: devuelve el id del prospecto si el correo existe. */
  parentSignIn(email: string): Promise<string | null>;
  parentPortal(prospectId: string): Promise<ParentPortalData | null>;
}
