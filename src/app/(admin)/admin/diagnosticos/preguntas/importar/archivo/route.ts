import { NextResponse, type NextRequest } from 'next/server';
import { ApiError, toUserMessage } from '@/lib/http/errors';
import { enforceLimit, limiters, RateLimitedError } from '@/server/action-utils';
import { getSession } from '@/server/auth/dal';
import { services } from '@/services';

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
    const file = (await request.formData()).get('file');
    if (!(file instanceof File) || file.size === 0) return fail(400, 'Elige un archivo Excel.');
    if (file.size > MAX_BYTES) return fail(413, 'El Excel pesa más de 2 MB.');
    if (!file.name.toLowerCase().endsWith('.xlsx') || (file.type && file.type !== XLSX_TYPE)) return fail(400, 'Sube un archivo .xlsx (Excel).');

    const preview = await services.diagnosticAdmin.uploadImport(session, file);
    return NextResponse.json(preview, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof RateLimitedError) return fail(429, `Vas muy rápido. Espera ${error.retryAfterSec} s.`);
    if (!(error instanceof ApiError)) console.error('[importar-preguntas]', error);
    const status = error instanceof ApiError && error.status ? error.status : 500;
    return fail(status, toUserMessage(error));
  }
}
