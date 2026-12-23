// Tipos del diagnóstico público (SCRUM-47/48/49), alineados con el backend (feature/diagnostico-backend, rama c69552d).
// El alumno NO tiene cuenta: entra solo al examen con el código o el correo del padre.
// El padre entra después a su portal con su correo (rol aparte; método de ingreso pendiente).

export type Stage = 'primary' | 'secondary';
export type SchoolType = 'private' | 'national';
/** Valores que devuelve el backend, en orden de la prueba. */
export type DiagnosticLevel = 'prebasic' | 'basic' | 'intermediate' | 'advanced';

export const LEVEL_ORDER: readonly DiagnosticLevel[] = ['prebasic', 'basic', 'intermediate', 'advanced'];
export const LEVEL_LABEL: Record<DiagnosticLevel, string> = {
  prebasic: 'Prebásico',
  basic: 'Básico',
  intermediate: 'Intermedio',
  advanced: 'Avanzado',
};

export const STAGE_LABEL: Record<Stage, string> = { primary: 'Primaria', secondary: 'Secundaria' };
export const SCHOOL_TYPE_LABEL: Record<SchoolType, string> = { private: 'Particular', national: 'Nacional' };

/** Material de una pregunta, como lo envía el backend. `kind` = none | text | chart | image | video. */
export interface MaterialView {
  kind: 'none' | 'text' | 'chart' | 'image' | 'video';
  text: string | null;
  url: string | null;
}

/** Pregunta tal como la ve el alumno: nunca incluye la alternativa correcta. */
export interface ExamQuestion {
  id: string;
  number: number;
  level: DiagnosticLevel;
  statement: string;
  material: MaterialView;
  options: string[];
  /** Alternativa elegida (0 a 3), o null si aún no responde. */
  selectedOption: number | null;
}

export interface RegistrationInput {
  guardian: { name: string; email: string; dni: string; phone: string };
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

/** Datos del alumno que el examen necesita en cada pantalla (el backend no los repite en cada lectura). */
export interface ExamFicha {
  studentName: string;
  schoolName: string;
  studentEmail: string | null;
}

export interface ExamAttempt {
  attemptId: string;
  submitted: boolean;
  startedAt: string;
  endsAt: string;
  student: { name: string };
  school: { name: string };
  studentEmail: string | null;
  questions: ExamQuestion[];
}

export type ExamStatus = 'registrado' | 'iniciado' | 'enviado';

/** Lo que ve el padre en su portal (GET /public/diagnostics/guardian/portal). El resultado solo aparece cuando el administrador lo libera. */
export interface ParentPortal {
  child: { name: string; stage: Stage; stageLabel: string; grade: number; schoolName: string };
  status: string;
  statusLabel: string;
  exam: { state: 'pending' | 'in_progress' | 'finished'; stateLabel: string; startedAt: string | null; endsAt: string | null; submittedAt: string | null };
  result: { score: number; level: DiagnosticLevel; levelLabel: string; releasedAt: string; pdfAvailable: boolean } | null;
  enrolled: boolean;
}
