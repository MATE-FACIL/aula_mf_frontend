import 'server-only';

// Despierta el backend mientras la persona escribe sus datos.
//
// En los planes gratuitos el backend se apaga tras unos minutos sin visitas y tarda en volver. Si recién lo
// llamamos cuando se pulsa «Entrar», todo ese tiempo cae sobre el ingreso. Al mostrar el formulario le pedimos
// su estado (`/health`) en segundo plano: cuando la persona termina de escribir, ya va despertando.
// Es de mejor esfuerzo: nunca bloquea la página ni muestra errores.

/** No más de una llamada por minuto y por proceso, por muchas visitas que haya al formulario. */
const MIN_GAP_MS = 60_000;
/** El arranque en frío puede pasar de dos minutos; la llamada no necesita que la respuesta llegue antes. */
const TIMEOUT_MS = 180_000;

let lastCallAt = 0;

/** `/health` del backend, a partir de API_BASE_URL (…/api/v1 → …/health). */
export function backendHealthUrl(): string | null {
  const base = process.env.API_BASE_URL;
  if (!base) return null;
  try {
    return new URL('/health', base).toString();
  } catch {
    return null;
  }
}

export async function warmBackend(now = Date.now()): Promise<void> {
  if (process.env.API_MODE !== 'http' && process.env.API_MODE !== 'hybrid') return;
  const url = backendHealthUrl();
  if (!url || now - lastCallAt < MIN_GAP_MS) return;
  lastCallAt = now;
  try {
    await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    // Despertarlo es un adelanto, no una condición: si falla, el ingreso lo intentará de todos modos.
  }
}

/** Solo para pruebas. */
export function resetWarmBackendForTests(): void {
  lastCallAt = 0;
}
