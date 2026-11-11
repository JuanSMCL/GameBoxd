// Cliente HTTP para hablar con los microservicios.
import type { Response as ExpressResponse } from 'express';
import { config } from './config.js';
import { HttpError, normalizeError } from './errors.js';

export interface ServiceTarget {
  name: string; // para los mensajes de error
  url: string; // p. ej. http://localhost:8000
}

export interface UpstreamResponse {
  status: number;
  contentType: string | null;
  body: unknown; // JSON ya convertido, texto, o null si no hay cuerpo
}

/**
 * Hace una petición a un microservicio.
 * - Servicio apagado o inaccesible -> 502 SERVICE_UNAVAILABLE
 * - Servicio que no responde a tiempo -> 504 SERVICE_TIMEOUT
 * - Errores 4xx/5xx del servicio -> se devuelven con el formato común
 */
export async function callService(
  service: ServiceTarget,
  path: string,
  init: { method: string; headers?: Record<string, string>; body?: string },
): Promise<UpstreamResponse> {
  let res: Response;
  try {
    res = await fetch(`${service.url}${path}`, {
      method: init.method,
      headers: init.headers,
      body: init.body,
      signal: AbortSignal.timeout(config.serviceTimeoutMs),
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'TimeoutError') {
      throw new HttpError(504, 'SERVICE_TIMEOUT', `${service.name} no ha respondido a tiempo`);
    }
    throw new HttpError(502, 'SERVICE_UNAVAILABLE', `${service.name} no está disponible`);
  }

  const contentType = res.headers.get('content-type');
  const text = res.status === 204 ? '' : await res.text();
  let body: unknown = null;
  if (text) {
    if (contentType?.includes('application/json')) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    } else {
      body = text;
    }
  }

  if (res.status >= 400) {
    body = normalizeError(res.status, body);
  }
  return { status: res.status, contentType, body };
}

/** Devuelve al frontend la respuesta de un microservicio tal cual (estado + cuerpo). */
export function sendUpstream(res: ExpressResponse, upstream: UpstreamResponse): void {
  res.status(upstream.status);
  if (upstream.body === null) {
    res.end();
  } else if (typeof upstream.body === 'string') {
    res.type(upstream.contentType ?? 'text/plain').send(upstream.body);
  } else {
    res.json(upstream.body);
  }
}
