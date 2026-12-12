import { NextResponse } from 'next/server';
import { buildQuestionTemplate } from '@/features/diagnostic/xlsx-template';
import { getSession } from '@/server/auth/dal';

// Plantilla Excel vacía para cargar preguntas (SCRUM-85). Es un Route Handler de solo lectura y solo para el administrador.

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Tu sesión terminó. Vuelve a ingresar.' }, { status: 401 });
  if (session.user.role !== 'admin') return NextResponse.json({ error: 'No tienes permiso para hacer esto.' }, { status: 403 });

  return new NextResponse(Buffer.from(buildQuestionTemplate()), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="plantilla-preguntas-diagnostico.xlsx"',
      'Cache-Control': 'no-store',
    },
  });
}
