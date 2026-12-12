import { NextResponse } from 'next/server';
import { env } from '@/config/env';
import { isUuid } from '@/features/admin/validation';
import { getSession } from '@/server/auth/dal';

// Abre el PDF del resultado de un prospecto (SCRUM-87). La API lo entrega solo con la sesión del administrador, así que
// el navegador llega aquí (con su cookie) y el servidor lo pide a la API con el token. Solo lectura.

const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET(_request: Request, ctx: RouteContext<'/admin/prospectos/[prospectId]/pdf'>) {
  const session = await getSession();
  if (!session) return fail(401, 'Tu sesión terminó. Vuelve a ingresar.');
  if (session.user.role !== 'admin') return fail(403, 'No tienes permiso para hacer esto.');

  const { prospectId } = await ctx.params;
  if (!isUuid(prospectId)) return fail(400, 'Prospecto no válido.');
  if (env.apiMode === 'mock') return fail(404, 'En modo de prueba no hay PDF real: el enlace de la ficha es de ejemplo.');

  try {
    const upstream = await fetch(`${env.apiBaseUrl}/admin/prospects/${encodeURIComponent(prospectId)}/report/pdf`, {
      headers: { Authorization: `Bearer ${session.token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(env.apiTimeoutMs),
    });
    if (!upstream.ok) return fail(upstream.status === 404 ? 404 : 502, upstream.status === 404 ? 'Todavía no hay PDF generado para este alumno.' : 'No pudimos abrir el PDF. Inténtalo otra vez.');
    return new NextResponse(upstream.body, {
      headers: {
        'Content-Type': upstream.headers.get('content-type') ?? 'application/pdf',
        'Content-Disposition': 'inline; filename="resultado-diagnostico.pdf"',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return fail(502, 'No pudimos conectarnos con el aula para abrir el PDF.');
  }
}
