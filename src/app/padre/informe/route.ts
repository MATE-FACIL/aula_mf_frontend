import 'server-only';
import { env } from '@/config/env';
import { parentToken } from '@/features/public-diagnostic/session';

// Informe en PDF para el padre. Solo se entrega si el administrador ya liberó el resultado.
export async function GET() {
  const token = await parentToken();
  if (!token) return new Response('Tu sesión venció. Vuelve a entrar.', { status: 401 });
  const upstream = await fetch(`${env.apiBaseUrl}/public/diagnostics/guardian/portal/report.pdf`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!upstream.ok || !upstream.body) {
    return new Response('El resultado todavía no está disponible.', { status: upstream.status === 404 ? 404 : 502 });
  }
  return new Response(upstream.body, {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline; filename="informe-diagnostico.pdf"' },
  });
}