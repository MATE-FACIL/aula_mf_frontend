// Entrega de tareas (SCRUM-65/66). Mismas formas que la API .NET (camelCase). Las notas son sobre 20.

/** pending: sin entregar y a tiempo · overdue: sin entregar, plazo vencido (aún se acepta, marcada tardía) · submitted · graded. */
export type StudentAssignmentStatus = 'pending' | 'overdue' | 'submitted' | 'graded';

export type TeacherSubmissionStatus = 'not_submitted' | 'submitted' | 'graded';

/** Tipos de archivo y tamaño que acepta el backend; el navegador los comprueba antes de subir para no gastar ancho de banda. */
export const ASSIGNMENT_MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ASSIGNMENT_FILE_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'application/zip', 'application/x-zip-compressed'] as const;
export const ASSIGNMENT_TEXT_MAX = 5000;
export const ASSIGNMENT_TITLE_MAX = 150;
export const ASSIGNMENT_INSTRUCTIONS_MAX = 4000;
export const ASSIGNMENT_FEEDBACK_MAX = 2000;

export interface SubmissionFile {
  /** Para conservar el archivo al editar solo el texto (se reenvía tal cual); no es una credencial. */
  fileId: string;
  name: string;
  contentType: string;
  size: number;
  /** Enlace firmado que vence en 15 minutos; null si el almacenamiento no está disponible. */
  url: string | null;
}

export interface Submission {
  version: number;
  text: string | null;
  file: SubmissionFile | null;
  firstSubmittedAt: string;
  submittedAt: string;
  isLate: boolean;
  score: number | null;
  feedback: string | null;
  gradedAt: string | null;
}

export interface SubmissionVersion {
  version: number;
  text: string | null;
  file: SubmissionFile | null;
  submittedAt: string;
  isLate: boolean;
}

/** Una fila de la lista del alumno. */
export interface StudentAssignment {
  id: string;
  title: string;
  courseTitle: string;
  offeringName: string;
  dueAt: string;
  status: StudentAssignmentStatus;
  isLate: boolean;
  score: number | null;
}

export interface StudentAssignmentDetail {
  id: string;
  title: string;
  instructions: string;
  courseTitle: string;
  offeringName: string;
  dueAt: string;
  status: StudentAssignmentStatus;
  /** El backend decide si todavía puede entregar o cambiar su entrega (por plazo y calificación). */
  canSubmit: boolean;
  /** Explica por qué no puede (calificada, plazo vencido…); texto pensado para el alumno. */
  notice: string | null;
  submission: Submission | null;
}

/** Permiso de corta vida para subir UN archivo directo al almacenamiento (no pasa por el aula ni por la API). */
export interface AssignmentUploadGrant {
  fileId: string;
  url: string;
  method: string;
  headers: Record<string, string>;
  expiresAt: string;
  maxBytes: number;
}

export interface SubmitPayload {
  text: string;
  fileId: string | null;
  fileName: string | null;
}

/** Una tarea de un grupo, tal como la ve su profesor. */
export interface TeacherAssignment {
  id: string;
  offeringId: string;
  courseId: string;
  title: string;
  instructions: string;
  dueAt: string;
  isPublished: boolean;
  submitted: number;
  graded: number;
  enrolled: number;
}

export interface AssignmentPayload {
  title: string;
  instructions: string;
  dueAt: string;
  isPublished: boolean;
}

export interface TeacherSubmissionRow {
  studentUserId: string;
  fullName: string;
  status: TeacherSubmissionStatus;
  submittedAt: string | null;
  isLate: boolean;
  score: number | null;
  fileName: string | null;
}

export interface TeacherSubmissions {
  assignment: TeacherAssignment;
  averageScore: number | null;
  students: TeacherSubmissionRow[];
}

export interface TeacherSubmissionDetail {
  studentUserId: string;
  fullName: string;
  submission: Submission;
  versions: SubmissionVersion[];
}

export interface GradePayload {
  score: number;
  feedback: string;
}
