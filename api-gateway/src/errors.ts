// Errores HTTP y manejadores comunes.
// El frontend recibe SIEMPRE el mismo formato: { "error": { "code", "message", "details"? } }
import type { ErrorRequestHandler, RequestHandler } from 'express';

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'VALIDATION_ERROR',
  429: 'TOO_MANY_REQUESTS',
};

/**
 * Traduce los errores de los microservicios al formato común.
 * - El Game Service ya responde { error: { code, message } } -> se deja igual.
 * - FastAPI responde { detail: "texto" } o, en errores de validación (422),
 *   { detail: [{ loc: [...], msg: "..." }] } -> se convierte.
 */
export function normalizeError(status: number, body: unknown): unknown {
  if (body && typeof body === 'object' && 'error' in body) return body;

  const code = CODES[status] ?? `HTTP_${status}`;
  if (body && typeof body === 'object' && 'detail' in body) {
    const detail = (body as { detail: unknown }).detail;
    if (typeof detail === 'string') {
      return { error: { code, message: detail } };
    }
    if (Array.isArray(detail)) {
      return {
        error: {
          code,
          message: 'Los datos enviados no son válidos',
          details: detail.map((d: { loc?: unknown[]; msg?: string }) => ({
            field: (d.loc ?? []).filter((part) => part !== 'body').join('.'),
            message: d.msg ?? '',
          })),
        },
      };
    }
  }
  return { error: { code, message: typeof body === 'string' && body ? body : 'Error en el servicio' } };
}

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: `Ruta no encontrada: ${req.method} ${req.originalUrl}` } });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: { code: 'INVALID_JSON', message: 'El cuerpo de la petición no es JSON válido' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Error interno del Gateway' } });
};
