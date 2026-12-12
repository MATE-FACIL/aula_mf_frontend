// Tipos del diagnóstico público (SCRUM-47/48/49). El alumno NO tiene cuenta: entra solo al examen con el código
// del padre o con el correo del padre. El padre entra después a su portal con su correo (rol padre, aparte).

export type Stage = 'primary' | 'secondary';
export type SchoolType = 'private' | 'national';
export type DiagnosticLevel = 'prebasico' | 'basico' | 'intermedio' | 'avanzado';

export const LEVEL_ORDER: readonly DiagnosticLevel[] = ['prebasico', 'basico', 'intermedio', 'avanzado'];
export const LEVEL_LABEL: Record<DiagnosticLevel, string> = {
  prebasico: 'Prebásico',
  basico: 'Básico',
  intermedio: 'Intermedio',
  avanzado: 'Avanzado',
};

export const STAGE_LABEL: Record<Stage, string> = { primary: 'Primaria', secondary: 'Secundaria' };
export const SCHOOL_TYPE_LABEL: Record<SchoolType, string> = { private: 'Particular', national: 'Nacional' };

export type ExamMaterial =
  | { kind: 'text'; body: string }
  | { kind: 'chart'; title: string; labels: string[]; values: number[] }
  | { kind: 'image'; url: string; alt: string }
  | { kind: 'video'; url: string; title: string };

/** Pregunta tal como la ve el alumno: nunca incluye la alternativa correcta. */
export interface ExamQuestion {
  id: string;
  level: DiagnosticLevel;
  statement: string;
  material: ExamMaterial | null;
  options: string[];
  /** Índice de la alternativa elegida hasta ahora (null si aún no responde). */
  selectedOption: number | null;
}

export interface RegistrationInput {
  guardian: { name: string; email: string; dni: string };
  student: { name: string; stage: Stage; grade: number; schoolType: SchoolType; schoolName: string };
}

export interface RegistrationResult {
  prospectId: string;
  accessCode: string;
}

/** Entrada al examen: correo del padre o código de acceso. */
export type ExamEntry = { email: string } | { accessCode: string };

export interface ExamSession {
  attemptId: string;
  student: { name: string };
  school: { name: string };
  startedAt: string;
  endsAt: string;
}

export interface ExamAttempt extends ExamSession {
  studentEmail: string | null;
  submitted: boolean;
  questions: ExamQuestion[];
}

export type ExamStatus = 'registrado' | 'iniciado' | 'enviado';

/** Lo que ve el padre en su portal. El resultado solo aparece cuando el administrador lo libera (SCRUM-87). */
export interface ParentPortalData {
  guardian: { name: string; email: string };
  student: { name: string; stage: Stage; grade: number; schoolType: SchoolType; schoolName: string };
  examStatus: ExamStatus;
  result: null | { level: string; topics: { name: string; percent: number }[] };
  catalog: { area: string; name: string; note: string }[];
}
