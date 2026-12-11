import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backendHealthUrl, resetWarmBackendForTests, warmBackend } from './warm-backend';

describe('backendHealthUrl', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('saca /health de la raíz del backend, no de /api/v1', () => {
    vi.stubEnv('API_BASE_URL', 'https://aula-mf-backend.onrender.com/api/v1');
    expect(backendHealthUrl()).toBe('https://aula-mf-backend.onrender.com/health');
  });

  it('sin URL o con una URL inválida no hace nada', () => {
    vi.stubEnv('API_BASE_URL', '');
    expect(backendHealthUrl()).toBeNull();
    vi.stubEnv('API_BASE_URL', 'no es una url');
    expect(backendHealthUrl()).toBeNull();
  });
});

describe('warmBackend', () => {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response('Healthy'));

  beforeEach(() => {
    resetWarmBackendForTests();
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('API_BASE_URL', 'https://aula-mf-backend.onrender.com/api/v1');
    vi.stubEnv('API_MODE', 'hybrid');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('pide /health al backend', async () => {
    await warmBackend();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://aula-mf-backend.onrender.com/health');
  });

  it('no repite la llamada dentro del mismo minuto, y sí pasado el minuto', async () => {
    await warmBackend(1_000_000);
    await warmBackend(1_000_000 + 30_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await warmBackend(1_000_000 + 61_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('en modo mock no llama a nadie', async () => {
    vi.stubEnv('API_MODE', 'mock');
    await warmBackend();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('si el backend no responde, no lanza error', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(warmBackend()).resolves.toBeUndefined();
  });
});
