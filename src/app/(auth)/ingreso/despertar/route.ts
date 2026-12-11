import { NextResponse } from 'next/server';
import { warmBackend } from '@/server/auth/warm-backend';

// El formulario de ingreso llama aquí al abrirse (ver `WakeBackend`). Despierta el backend en segundo plano y
// responde al instante: no espera al backend. Es un POST para que nunca se prerenderice ni se guarde en caché.
export async function POST() {
  void warmBackend();
  return new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
