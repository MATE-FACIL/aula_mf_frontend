// Administración del diagnóstico de entrada (SCRUM-85 carga de exámenes, SCRUM-86 prospectos, SCRUM-87 reporte PDF).
// Formas en camelCase, como la API .NET. Lo que aquí se muestra al administrador NUNCA llega al alumno: el alumno del
// diagnóstico no tiene cuenta y los prospectos se consultan solo desde el panel de administración.

import type { DiagnosticLevelCode, DiagnosticStage, LevelRef } from './diagnostic';

export const DIAGNOSTIC_LEVEL_ORDER: DiagnosticLevelCode[] = ['prebasic', 'basic', 'intermediate', 'advanced'];

export const LEVEL_NAME: Record<DiagnosticLevelCode, string> = {
  prebasic: 'Prebásico',
  basic: 'Básico',
  intermediate: 'Intermedio',
  advanced: 'Avanzado',
};

export const STAGE_NAME: Record<DiagnosticStage, string> = { primary: 'Primaria', secondary: 'Secundaria' };

/** Grados válidos por etapa. */
export const GRADES: Record<DiagnosticStage, string[]> = {
  primary: ['1°', '2°', '3°', '4°', '5°', '6°'],
  secondary: ['1°', '2°', '3°', '4°', '5°'],
};

export const SCHOOL_TYPES = ['estatal', 'privado'] as const;
export type SchoolType = (typeof SCHOOL_TYPES)[number];
export const SCHOOL_TYPE_NAME: Record<SchoolType, string> = { estatal: 'Estatal', privado: 'Privado' };

export const MATERIAL_KINDS = ['text', 'chart', 'image', 'video'] as const;
export type MaterialKind = (typeof MATERIAL_KINDS)[number];
export const MATERIAL_NAME: Record<MaterialKind, string> = {
  text: 'Texto',
  chart: 'Gráfica (enlace)',
  image: 'Imagen (enlace)',
  video: 'Video (enlace)',
};

/** Material opcional: texto escrito o un enlace https (gráfica, imagen o video). */
export interface QuestionMaterial {
  kind: MaterialKind;
  value: string;
}

export interface DiagnosticQuestionAdmin {
  id: string;
  stage: DiagnosticStage;
  grade: string;
  schoolType: SchoolType;
  level: DiagnosticLevelCode;
  prompt: string;
  /** Exactamente 4 alternativas. */
  options: [string, string, string, string];
  /** Respuesta correcta: 1 a 4 (posición de la alternativa). */
  correctOption: number;
  material: QuestionMaterial | null;
}

/** Lo que el formulario envía (sin id: el servidor lo asigna al publicar o guardar). */
export type DiagnosticQuestionInput = Omit<DiagnosticQuestionAdmin, 'id'> & { id?: string };

// ─── SCRUM-85: carga por Excel ─────────────────────────────────────────

export interface ImportRowError {
  /** Número de fila del Excel (la primera fila de datos es la 2). */
  row: number;
  column: string;
  message: string;
}

export interface ImportPreviewRow {
  row: number;
  question: DiagnosticQuestionInput | null;
  errors: ImportRowError[];
}

export interface ImportPreview {
  importId: string;
  fileName: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  rows: ImportPreviewRow[];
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
  age: number;
  stage: DiagnosticStage;
  grade: string;
  schoolType: SchoolType;
  schoolName: string;
  parentName: string;
  dni: string;
  email: string;
  registeredAt: string;
  status: ProspectStatus;
}

export interface ProspectAnswer {
  number: number;
  prompt: string;
  topic: string;
  levelLabel: string;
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
  /** Puntaje 0 a 100. */
  score: number;
  level: LevelRef;
  levels: ProspectLevelScore[];
}

export interface ProspectReport {
  /** true si el PDF ya fue generado. */
  generated: boolean;
  generatedAt: string | null;
  /** Enlace para abrir el PDF en el panel (lo entrega el backend). */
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
