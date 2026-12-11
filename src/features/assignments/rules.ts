import { EVALUATION_TIME_ZONE, fromLocalInput } from '@/features/evaluations/rules';
import { formatShortDate, formatShortWeekday, formatTime } from '@/lib/time';
import {
  ASSIGNMENT_FILE_TYPES, ASSIGNMENT_INSTRUCTIONS_MAX, ASSIGNMENT_MAX_FILE_BYTES, ASSIGNMENT_TEXT_MAX, ASSIGNMENT_TITLE_MAX,
  type AssignmentPayload, type StudentAssignmentStatus, type TeacherSubmissionStatus,
} from '@/types/assignments';

// Reglas puras de la entrega de tareas (SCRUM-65/66), sin red: se prueban con Vitest. Son las mismas que valida el backend;
// aquí solo avisan antes de enviar, para no gastar ancho de banda ni llamadas con algo que se va a rechazar.

export const ASSIGNMENT_TIME_ZONE = EVALUATION_TIME_ZONE;

/** El navegador a veces no informa el tipo de un .zip; se completa por la extensión (el backend lo comprueba de todos modos). */
export function guessContentType(name: string, reported: string): string {
  if (reported) return reported;
  return /\.zip$/i.test(name) ? 'application/zip' : '';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

/** null si el archivo se puede subir; si no, el motivo en lenguaje del alumno. */
export function validateFile(file: { name: string; size: number; type: string }): string | null {
  if (file.size <= 0) return 'El archivo está vacío.';
  if (file.size > ASSIGNMENT_MAX_FILE_BYTES) return `«${file.name}» pesa ${formatBytes(file.size)}. El máximo es ${formatBytes(ASSIGNMENT_MAX_FILE_BYTES)}.`;
  const type = guessContentType(file.name, file.type);
  if (!(ASSIGNMENT_FILE_TYPES as readonly string[]).includes(type)) return 'Solo se aceptan PDF, imágenes (PNG, JPG o WebP) y archivos ZIP.';
  return null;
}

/** Al menos texto o archivo; el texto no puede pasar del límite. */
export function validateDelivery(text: string, hasFile: boolean): string | null {
  const trimmed = text.trim();
  if (!trimmed && !hasFile) return 'Escribe tu respuesta o adjunta un archivo.';
  if (trimmed.length > ASSIGNMENT_TEXT_MAX) return `El texto puede tener hasta ${ASSIGNMENT_TEXT_MAX} caracteres.`;
  return null;
}

/** «15,5» o «15.5» → 15.5, con un decimal, entre 0 y 20; null si no es una nota válida. */
export function parseScore(value: string): number | null {
  const text = value.trim().replace(',', '.');
  if (!/^\d{1,2}(\.\d)?$/.test(text)) return null;
  const score = Number(text);
  return score >= 0 && score <= 20 ? score : null;
}

/** «jue 18 dic · 6:00 p. m.» en la zona indicada. */
export const formatDue = (iso: string, timeZone: string) => `${formatShortWeekday(iso, timeZone)} ${formatShortDate(iso, timeZone)} · ${formatTime(iso, timeZone)}`;

export const scoreText = (score: number) => String(score).replace('.', ',');

export interface AssignmentFormState {
  title: string;
  instructions: string;
  /** AAAA-MM-DDTHH:mm en la hora de Perú. */
  dueAt: string;
  isPublished: boolean;
}

export interface AssignmentProblems {
  title?: string;
  instructions?: string;
  dueAt?: string;
}

export function validateAssignment(form: AssignmentFormState): AssignmentProblems {
  const problems: AssignmentProblems = {};
  if (!form.title.trim()) problems.title = 'Escribe un título.';
  else if (form.title.trim().length > ASSIGNMENT_TITLE_MAX) problems.title = `Máximo ${ASSIGNMENT_TITLE_MAX} caracteres.`;
  if (form.instructions.trim().length > ASSIGNMENT_INSTRUCTIONS_MAX) problems.instructions = `Máximo ${ASSIGNMENT_INSTRUCTIONS_MAX} caracteres.`;
  if (!fromLocalInput(form.dueAt)) problems.dueAt = 'Elige la fecha y la hora límite.';
  return problems;
}

export const hasProblems = (problems: AssignmentProblems) => Object.keys(problems).length > 0;

export function toAssignmentPayload(form: AssignmentFormState): AssignmentPayload {
  return {
    title: form.title.trim(),
    instructions: form.instructions.trim(),
    dueAt: fromLocalInput(form.dueAt) ?? '',
    isPublished: form.isPublished,
  };
}

/** El envío del formulario llega como texto JSON: se vuelve a comprobar la forma antes de llamar al backend. */
export function parseAssignmentPayload(raw: unknown): AssignmentPayload | null {
  if (typeof raw !== 'string' || raw.length > 20_000) return null;
  try {
    const value = JSON.parse(raw) as Partial<AssignmentPayload>;
    if (typeof value.title !== 'string' || typeof value.instructions !== 'string' || typeof value.dueAt !== 'string' || typeof value.isPublished !== 'boolean') return null;
    if (Number.isNaN(Date.parse(value.dueAt))) return null;
    return {
      title: value.title.trim().slice(0, ASSIGNMENT_TITLE_MAX),
      instructions: value.instructions.trim().slice(0, ASSIGNMENT_INSTRUCTIONS_MAX),
      dueAt: value.dueAt,
      isPublished: value.isPublished,
    };
  } catch {
    return null;
  }
}

export const STUDENT_STATUS_LABEL: Record<StudentAssignmentStatus, string> = {
  pending: 'Pendiente',
  overdue: 'Plazo vencido',
  submitted: 'Entregada',
  graded: 'Calificada',
};

export const TEACHER_STATUS_LABEL: Record<TeacherSubmissionStatus, string> = {
  not_submitted: 'Sin entregar',
  submitted: 'Entregada',
  graded: 'Calificada',
};
