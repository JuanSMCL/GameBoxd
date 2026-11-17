import { describe, expect, it } from 'vitest';
import { normalizeError } from '../src/errors.js';

describe('normalizeError', () => {
  it('deja igual los errores que ya tienen el formato común (Game Service)', () => {
    const body = { error: { code: 'IGDB_UNAVAILABLE', message: 'IGDB no responde' } };
    expect(normalizeError(503, body)).toBe(body);
  });

  it('convierte { detail: "texto" } de FastAPI', () => {
    expect(normalizeError(404, { detail: 'Juego no encontrado' })).toEqual({
      error: { code: 'NOT_FOUND', message: 'Juego no encontrado' },
    });
  });

  it('convierte los errores de validación 422 de FastAPI indicando el campo', () => {
    const fastapi = { detail: [{ loc: ['body', 'score'], msg: 'Input should be less than or equal to 5' }] };
    expect(normalizeError(422, fastapi)).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Los datos enviados no son válidos',
        details: [{ field: 'score', message: 'Input should be less than or equal to 5' }],
      },
    });
  });
});
