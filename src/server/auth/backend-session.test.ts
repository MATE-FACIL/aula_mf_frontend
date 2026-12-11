import { afterEach, describe, expect, it, vi } from 'vitest';
import { callAuth, jwtExpiresAt, loginTimeoutMs, needsRenewal, refreshTokenFrom, renewBackendSession } from './backend-session';

const jwt = (exp: number) => `x.${Buffer.from(JSON.stringify({ exp })).toString('base64url')}.y`;

describe('needsRenewal', () => {
  it('renueva cuando falta menos de un minuto o ya venció', () => {
    const now = 1_000_000_000_000;
    expect(needsRenewal(jwt(now / 1000 + 600), now)).toBe(false);
    expect(needsRenewal(jwt(now / 1000 + 30), now)).toBe(true);
    expect(needsRenewal(jwt(now / 1000 - 5), now)).toBe(true);
  });

  it('ignora tokens que no son JWT (modo mock)', () => {
    expect(jwtExpiresAt('mock.abc.def')).toBeNull();
    expect(needsRenewal('no-es-jwt')).toBe(false);
  });
});

describe('refreshTokenFrom', () => {
  it('lee solo la cookie de renovación del backend', () => {
    const headers = new Headers();
    headers.append('Set-Cookie', 'otra=1; Path=/');
    headers.append('Set-Cookie', 'aula_virtual_refresh=abc%2B123; Path=/api/v1/auth; HttpOnly');
    expect(refreshTokenFrom(new Response(null, { headers }))).toBe('abc+123');
    expect(refreshTokenFrom(new Response(null))).toBeNull();
  });
});

describe('renewBackendSession', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('peticiones simultáneas con el mismo token hacen UNA sola renovación (el backend rota y revoca reusos)', async () => {
    const fetchMock = vi.fn(async () => {
      const headers = new Headers({ 'Content-Type': 'application/json' });
      headers.append('Set-Cookie', 'aula_virtual_refresh=nuevo; Path=/api/v1/auth; HttpOnly');
      return new Response(JSON.stringify({ accessToken: 'acceso', expiresIn: 900 }), { status: 200, headers });
    });
    vi.stubGlobal('fetch', fetchMock);

    const results = await Promise.all([1, 2, 3, 4].map(() => renewBackendSession('token-unico-1')));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    for (const result of results) expect(result).toEqual({ accessToken: 'acceso', expiresIn: 900, refreshToken: 'nuevo' });
  });

  it('distingue sesión terminada (401) de backend caído', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 401 })));
    expect(await renewBackendSession('token-401')).toBeNull();

    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
    expect(await renewBackendSession('token-caido')).toBe('unavailable');
  });
});

describe('loginTimeoutMs', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('por defecto da 30 s al ingreso (más que los 8 s de las demás llamadas)', () => {
    vi.stubEnv('AUTH_TIMEOUT_MS', '');
    expect(loginTimeoutMs()).toBe(30_000);
  });

  it('se configura con AUTH_TIMEOUT_MS y se acota a 1 s – 120 s', () => {
    vi.stubEnv('AUTH_TIMEOUT_MS', '45000');
    expect(loginTimeoutMs()).toBe(45_000);
    vi.stubEnv('AUTH_TIMEOUT_MS', '999999');
    expect(loginTimeoutMs()).toBe(120_000);
    vi.stubEnv('AUTH_TIMEOUT_MS', '50');
    expect(loginTimeoutMs()).toBe(30_000);
    vi.stubEnv('AUTH_TIMEOUT_MS', 'mucho');
    expect(loginTimeoutMs()).toBe(30_000);
  });
});

describe('callAuth', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('un corte por tiempo sale como error de timeout, no como un fallo genérico', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new DOMException('The operation timed out.', 'TimeoutError'); }));
    await expect(callAuth('/auth/student/login', { body: {} })).rejects.toMatchObject({ name: 'ApiError', code: 'timeout' });
  });

  it('una caída de red sale como error de red', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
    await expect(callAuth('/auth/student/login', { body: {} })).rejects.toMatchObject({ name: 'ApiError', code: 'network' });
  });

  it('usa el límite que pide quien llama y 8 s si no pide ninguno', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200 })));
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    await callAuth('/auth/student/login', { body: {}, timeoutMs: 30_000 });
    await callAuth('/auth/refresh', { refreshToken: 'x' });
    expect(timeout.mock.calls.map(([ms]) => ms)).toEqual([30_000, 8000]);
  });
});
