// Envoltorio de fetch para hablar con el API Gateway.
// - Añade el token automáticamente.
// - Convierte los errores ({ error: { code, message, details } }) en ApiError.
// - Si el token caduca (401 con sesión iniciada), avisa a la app con el evento "auth:expired".
import { clearSession, getToken } from '../auth';

export interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: FieldError[];

  constructor(status: number, code: string, message: string, details: FieldError[] = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type RequestBody = Record<string, unknown> | URLSearchParams;

export async function api<T>(path: string, options: { method?: string; body?: RequestBody } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  let body: BodyInit | undefined;

  if (options.body instanceof URLSearchParams) {
    body = options.body; // formulario (login): fetch pone el Content-Type solo
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method: options.method ?? 'GET', headers, body });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'No se puede conectar con el servidor. ¿Está arrancado el API Gateway?');
  }

  if (res.status === 204) return undefined as T;

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const error = (data as { error?: { code?: string; message?: string; details?: FieldError[] } } | null)?.error;
    if (res.status === 401 && token) {
      clearSession();
      window.dispatchEvent(new CustomEvent('auth:expired'));
    }
    throw new ApiError(
      res.status,
      error?.code ?? `HTTP_${res.status}`,
      error?.message ?? 'Ha ocurrido un error inesperado',
      error?.details ?? [],
    );
  }
  return data as T;
}
