import { NextResponse, type NextRequest } from 'next/server';
import { ApiError, toUserMessage } from '@/lib/http/errors';
import { enforceLimit, limiters, RateLimitedError } from '@/server/action-utils';
import { getSession } from '@/server/auth/dal';
import { services } from '@/services';
import type { ImportGroup } from '@/types/diagnostic-admin';

// Subida del Excel de preguntas (SCRUM-85). Route Handler, no Server Action, por el mismo motivo que la portada: las
// Server Actions tienen un límite global de 1 MB. Aquí el límite es de 2 MB y se revisa ANTES de leer el cuerpo.
// Devuelve la VISTA PREVIA: nada se publica hasta confirmar con publishImportAction.

const MAX_BYTES = 2 * 1024 * 1024;
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  const host = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || request.headers.get('host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const MAX_GRADE: Record<string, number> = { primary: 6, secondary: 5 };
const SCHOOL_TYPES = ['private', 'national'] as const;

/** Lee y valida el grupo elegido en la pantalla (etapa, grado y tipo de colegio). Null si falta algo o no es válido. */
function readGroup(form: FormData): ImportGroup | null {
  const stage = String(form.get('stage') ?? '');
  const schoolType = String(form.get('schoolType') ?? '');
  const grade = Number(form.get('grade'));
  const maxGrade = MAX_GRADE[stage];
  if (!maxGrade || !Number.isInteger(grade) || grade < 1 || grade > maxGrade) return null;
  if (!(SCHOOL_TYPES as readonly string[]).includes(schoolType)) return null;
  return { stage: stage as ImportGroup['stage'], grade, schoolType: schoolType as ImportGroup['schoolType'] };
}

const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: NextRequest) {
  // Un Route Handler debe comprobar el origen a mano (CSRF); las Server Actions lo hacen solas.
  if (!sameOrigin(request)) return fail(403, 'Origen no permitido.');

  const session = await getSession();
  if (!session) return fail(401, 'Tu sesión terminó. Vuelve a ingresar.');
  if (session.user.role !== 'admin') return fail(403, 'No tienes permiso para hacer esto.');

  const declared = Number(request.headers.get('content-length'));
  if (!declared || declared > MAX_BYTES + MULTIPART_OVERHEAD_BYTES) return fail(413, 'El Excel pesa más de 2 MB.');

  try {
    enforceLimit(limiters.admin, session.user.id);
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File) || file.size === 0) return fail(400, 'Elige un archivo Excel.');
    if (file.size > MAX_BYTES) return fail(413, 'El Excel pesa más de 2 MB.');
    if (!file.name.toLowerCase().endsWith('.xlsx') || (file.type && file.type !== XLSX_TYPE)) return fail(400, 'Sube un archivo .xlsx (Excel).');

    // Option A: antes de subir se elige el grupo (tipo de colegio, etapa y grado). El archivo es solo de ese grupo.
    const group = readGroup(form);
    if (!group) return fail(400, 'Elige el tipo de colegio, la etapa y el grado antes de subir el archivo.');

    const preview = await services.diagnosticAdmin.uploadImport(session, file, group);
    return NextResponse.json(preview, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof RateLimitedError) return fail(429, `Vas muy rápido. Espera ${error.retryAfterSec} s.`);
    if (!(error instanceof ApiError)) console.error('[importar-preguntas]', error);
    const status = error instanceof ApiError && error.status ? error.status : 500;
    return fail(status, toUserMessage(error));
  }
}
