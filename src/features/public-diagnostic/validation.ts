import { ACCESS_CODE_VALID_DAYS } from './config';
import type { ExamEntry, RegistrationInput, SchoolType, Stage } from './types';

// Validaciones puras (sin servidor) compartidas por el formulario y las Server Actions.

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Código de 6 caracteres sin 0, O, 1, I, L para no confundirlos al leerlos (igual que el backend). */
export const ACCESS_CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
export const ACCESS_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export const GRADES_BY_STAGE: Record<Stage, number> = { primary: 6, secondary: 5 };

export const isEmail = (value: string) => value.length <= 254 && EMAIL_RE.test(value);

/** Quita espacios y guiones y pasa a mayúsculas: «ab-cd 2345» → «ABCD2345». */
export const normalizeAccessCode = (value: string) => value.replace(/[\s-]/g, '').toUpperCase();

/** Interpreta lo que escribió el padre o el alumno: si trae «@» es correo; si no, código. */
export function parseExamEntry(raw: string): ExamEntry | null {
  const value = raw.trim();
  if (!value) return null;
  if (value.includes('@')) {
    const email = value.toLowerCase();
    return isEmail(email) ? { email } : null;
  }
  const accessCode = normalizeAccessCode(value);
  return ACCESS_CODE_RE.test(accessCode) ? { accessCode } : null;
}

/** Fecha de vencimiento del código (un mes por defecto). */
export function accessCodeExpiry(from: Date): Date {
  const until = new Date(from);
  until.setDate(until.getDate() + ACCESS_CODE_VALID_DAYS);
  return until;
}

/** Formato del reloj: «59:03» o «1:00:00». */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export type RegistrationErrors = Partial<Record<'guardianName' | 'guardianEmail' | 'guardianDni' | 'guardianPhone' | 'studentName' | 'stage' | 'grade' | 'schoolType' | 'schoolName', string>>;

/** Valida el formulario de registro. Devuelve errores por campo o el valor listo para la API. */
export function validateRegistration(form: Record<string, string>): { errors: RegistrationErrors; value?: RegistrationInput } {
  const errors: RegistrationErrors = {};
  const guardianName = form.guardianName?.trim() ?? '';
  const guardianEmail = (form.guardianEmail ?? '').trim().toLowerCase();
  const guardianDni = (form.guardianDni ?? '').trim();
  const guardianPhone = (form.guardianPhone ?? '').replace(/[\s-]/g, '');
  const studentName = form.studentName?.trim() ?? '';
  const schoolName = form.schoolName?.trim() ?? '';
  const stage = form.stage as Stage;
  const schoolType = form.schoolType as SchoolType;
  const grade = Number(form.grade);

  if (guardianName.length < 3 || guardianName.length > 120) errors.guardianName = 'Escribe el nombre completo del padre o tutor.';
  if (!isEmail(guardianEmail)) errors.guardianEmail = 'Escribe un correo válido.';
  if (!/^\d{8}$/.test(guardianDni)) errors.guardianDni = 'El DNI tiene 8 números.';
  if (!/^\+?\d{7,15}$/.test(guardianPhone)) errors.guardianPhone = 'Escribe el teléfono del padre: entre 7 y 15 números.';
  if (studentName.length < 3 || studentName.length > 120) errors.studentName = 'Escribe el nombre completo del alumno.';
  if (stage !== 'primary' && stage !== 'secondary') errors.stage = 'Elige primaria o secundaria.';
  const maxGrade = stage === 'primary' || stage === 'secondary' ? GRADES_BY_STAGE[stage] : 0;
  if (!Number.isInteger(grade) || grade < 1 || grade > maxGrade) errors.grade = 'Elige el grado.';
  if (schoolType !== 'private' && schoolType !== 'national') errors.schoolType = 'Elige particular o nacional.';
  if (schoolName.length < 2 || schoolName.length > 120) errors.schoolName = 'Escribe el nombre del colegio.';

  if (Object.keys(errors).length > 0) return { errors };
  return {
    errors,
    value: {
      guardian: { name: guardianName, email: guardianEmail, dni: guardianDni, phone: guardianPhone },
      student: { name: studentName, stage, grade, schoolType, schoolName },
    },
  };
}
