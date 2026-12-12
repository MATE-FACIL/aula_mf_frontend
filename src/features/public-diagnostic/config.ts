// Reglas configurables del diagnóstico público. Cambiar aquí, no en las pantallas.

/** Duración máxima de la prueba (SCRUM-49). */
export const EXAM_DURATION_MINUTES = 60;

/** Vigencia del código de acceso que muestra el registro (SCRUM-48). */
export const ACCESS_CODE_VALID_DAYS = 30;

/** Edad a partir de la cual se pide correo al alumno antes de empezar (SCRUM-47). Pendiente: revisión legal. */
export const STUDENT_EMAIL_MIN_AGE = 13;

/**
 * Qué pasa cuando el tiempo llega a cero (SCRUM-47, PROPUESTA pendiente de confirmar):
 * - true: el examen se envía solo al llegar a cero.
 * - false: se bloquean las respuestas y el alumno debe pulsar «Terminar prueba».
 */
export const AUTO_SUBMIT_ON_TIMEOUT = true;
