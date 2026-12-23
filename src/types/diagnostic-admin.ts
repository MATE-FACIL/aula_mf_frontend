// Administración del diagnóstico de entrada (SCRUM-85 carga de exámenes, SCRUM-86 prospectos, SCRUM-87 reporte PDF).
// Formas tomadas de la API .NET real (camelCase). Lo que aquí se muestra es solo para el administrador: el alumno del
// diagnóstico no tiene cuenta y los prospectos se consultan desde el panel de administración.

import type { DiagnosticLevelCode, DiagnosticStage } from './diagnostic';

export const DIAGNOSTIC_LEVEL_ORDER: DiagnosticLevelCode[] = ['prebasic', 'basic', 'intermediate', 'advanced'];

export const LEVEL_NAME: Record<DiagnosticLevelCode, string> = {
  prebasic: 'Prebásico',
  basic: 'Básico',
  intermediate: 'Intermedio',
  advanced: 'Avanzado',
};

export const STAGE_NAME: Record<DiagnosticStage, string> = { primary: 'Primaria', secondary: 'Secundaria' };

/** Grados válidos por etapa (número de grado, como en la API). */
export const GRADES: Record<DiagnosticStage, number[]> = {
  primary: [1, 2, 3, 4, 5, 6],
  secondary: [1, 2, 3, 4, 5],
};

/** Tipo de colegio con el código de la API. */
export const SCHOOL_TYPES = ['national', 'private'] as const;
export type SchoolType = (typeof SCHOOL_TYPES)[number];
export const SCHOOL_TYPE_NAME: Record<SchoolType, string> = { national: 'Estatal', private: 'Privado' };

/** Grupo elegido antes de subir el Excel: un archivo = un solo grupo (tipo de colegio, etapa y grado). */
export interface ImportGroup { schoolType: SchoolType; stage: DiagnosticStage; grade: number }

export const MATERIAL_KINDS = ['text', 'chart', 'image', 'video'] as const;
export type MaterialKind = (typeof MATERIAL_KINDS)[number];
export const MATERIAL_NAME: Record<MaterialKind, string> = {
  text: 'Texto',
  chart: 'Gráfica (enlace)',
  image: 'Imagen (enlace)',
  video: 'Video (enlace)',
};

/** Material opcional: texto escrito, o un enlace https (gráfica, imagen o video). */
export interface QuestionMaterial {
  kind: MaterialKind;
  value: string;
}

export interface DiagnosticQuestionAdmin {
  id: string;
  stage: DiagnosticStage;
  grade: number;
  schoolType: SchoolType;
  level: DiagnosticLevelCode;
  prompt: string;
  /** Exactamente 4 alternativas. */
  options: [string, string, string, string];
  /** Posición de la respuesta correcta: 0 = A, 1 = B, 2 = C, 3 = D. */
  correctOption: number;
  material: QuestionMaterial | null;
}

/** Lo que el formulario envía: sin id en el alta, con id en la edición. */
export type DiagnosticQuestionInput = Omit<DiagnosticQuestionAdmin, 'id'> & { id?: string };

// ─── SCRUM-85: carga por Excel ─────────────────────────────────────────

export interface ImportRowError {
  /** Número de fila del Excel (la primera fila de datos es la 2). */
  row: number;
  message: string;
}

export interface ImportPreview {
  /** null mientras haya errores: sin importación no hay nada que publicar. */
  importId: string | null;
  fileName: string;
  /** Filas leídas del Excel (sin encabezado). */
  totalRows: number;
  /** Errores por fila: cada uno dice qué corregir. */
  errors: ImportRowError[];
  /** Preguntas listas para publicar (filas sin error). */
  questions: DiagnosticQuestionInput[];
}

// ─── SCRUM-86 / SCRUM-87: prospectos y reporte ─────────────────────────

export const PROSPECT_STATUSES = [
  'registered',
  'in_test',
  'with_result',
  'pdf_generated',
  'pdf_sent',
  'result_released',
  'enrolled',
] as const;
export type ProspectStatus = (typeof PROSPECT_STATUSES)[number];

export const PROSPECT_STATUS_NAME: Record<ProspectStatus, string> = {
  registered: 'Registrado',
  in_test: 'En prueba',
  with_result: 'Con resultado',
  pdf_generated: 'PDF generado',
  pdf_sent: 'PDF enviado al padre',
  result_released: 'Resultado liberado',
  enrolled: 'Matriculado',
};

export interface ProspectFilters {
  estado?: string;
  etapa?: string;
  grado?: string;
  colegio?: string;
}

export interface ProspectListItem {
  id: string;
  studentName: string;
  /** La API actual no envía la edad ni el DNI: quedan en null. */
  age: number | null;
  stage: DiagnosticStage;
  grade: number;
  schoolType: SchoolType;
  schoolName: string;
  parentName: string;
  dni: string | null;
  email: string;
  phone: string;
  registeredAt: string;
  status: ProspectStatus;
  score: number | null;
}

export interface ProspectAnswer {
  number: number;
  prompt: string;
  levelLabel: string;
  /** Texto de la alternativa elegida; null si no respondió. */
  answer: string | null;
  correctAnswer: string;
  isCorrect: boolean;
}

export interface ProspectLevelScore {
  level: DiagnosticLevelCode;
  label: string;
  correct: number;
  total: number;
}

export interface ProspectExam {
  attemptId: string;
  answers: ProspectAnswer[];
  /** Puntaje total 0 a 100. */
  score: number;
  /** Nivel según el puntaje total (0–25, 26–50, 51–75, 76–100). */
  level: { code: DiagnosticLevelCode; label: string };
  levels: ProspectLevelScore[];
}

export interface ProspectReport {
  /** true si el PDF ya fue generado. */
  generated: boolean;
  generatedAt: string | null;
  /** Enlace local para abrir el PDF (pasa por el servidor del panel, con la sesión del administrador). */
  pdfUrl: string | null;
  /** Correo enviado al padre, si ya se envió. */
  sentTo: string | null;
  sentAt: string | null;
  /** true cuando el administrador liberó el resultado en el portal del padre. */
  released: boolean;
  releasedAt: string | null;
}

export interface ProspectHistoryEntry {
  at: string;
  event: string;
  detail: string | null;
}

export interface ProspectDetail extends ProspectListItem {
  /** null mientras el alumno no ha terminado el examen. */
  exam: ProspectExam | null;
  strengths: string[];
  weaknesses: string[];
  report: ProspectReport;
  history: ProspectHistoryEntry[];
}
