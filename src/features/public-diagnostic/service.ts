import 'server-only';
import { env } from '@/config/env';
import type { PublicDiagnosticApi } from './api';
import { httpPublicDiagnostic } from './http';
import { mockPublicDiagnostic } from './mock';

// Punto único del diagnóstico público: API_MODE=mock usa datos en memoria; http y hybrid llaman a la API .NET.
export const publicDiagnostic: PublicDiagnosticApi = env.apiMode === 'mock' ? mockPublicDiagnostic : httpPublicDiagnostic;

/** El portal del padre solo tiene datos de prueba en modo mock (su método de ingreso aún no está decidido). */
export const publicDiagnosticIsMock = env.apiMode === 'mock';
