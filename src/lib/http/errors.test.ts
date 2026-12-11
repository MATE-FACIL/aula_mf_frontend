import { describe, expect, it } from 'vitest';
import { ApiError, loginErrorMessage, toUserMessage } from './errors';

describe('loginErrorMessage', () => {
  it('si el backend no respondió a tiempo, dice que el aula está despertando', () => {
    for (const code of ['timeout', 'network', 'unavailable'] as const) {
      expect(loginErrorMessage(new ApiError(code, 'x'))).toMatch(/despertando/);
    }
  });

  it('el resto de errores sigue con su mensaje de siempre', () => {
    const limited = new ApiError('rate_limited', 'x', 429);
    expect(loginErrorMessage(limited)).toBe(toUserMessage(limited));
    expect(loginErrorMessage(new Error('boom'))).toBe(toUserMessage(new Error('boom')));
    expect(loginErrorMessage(new ApiError('server', 'x', 500))).not.toMatch(/despertando/);
  });
});
