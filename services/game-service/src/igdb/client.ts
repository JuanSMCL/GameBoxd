// Cliente HTTP de IGDB.
// Las consultas son POST con un cuerpo de texto en el lenguaje de IGDB (Apicalypse), p. ej.:
//   search "witcher"; fields name, cover.image_id; limit 10;
import { config } from '../config.js';
import { HttpError, IgdbUnavailableError } from '../errors.js';
import { getAccessToken, invalidateToken } from './auth.js';

const IGDB_URL = 'https://api.igdb.com/v4';

export async function igdbQuery<T>(endpoint: string, body: string, retryOn401 = true): Promise<T[]> {
  const token = await getAccessToken();

  let res: Response;
  try {
    res = await fetch(`${IGDB_URL}/${endpoint}`, {
      method: 'POST',
      headers: {
        'Client-ID': config.twitchClientId,
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'text/plain',
      },
      body,
      signal: AbortSignal.timeout(config.igdbTimeoutMs),
    });
  } catch {
    // Sin red, DNS caído o timeout
    throw new IgdbUnavailableError();
  }

  if (res.status === 401 && retryOn401) {
    // Token caducado o revocado: pedimos otro y reintentamos UNA vez
    invalidateToken();
    return igdbQuery<T>(endpoint, body, false);
  }
  if (res.status === 429) {
    throw new HttpError(429, 'IGDB_RATE_LIMIT', 'Demasiadas peticiones a IGDB; espera un momento');
  }
  if (!res.ok) {
    throw new IgdbUnavailableError(`IGDB respondió con HTTP ${res.status}`);
  }
  return (await res.json()) as T[];
}

/** Quita comillas y barras del texto del usuario para que no rompa la consulta de IGDB. */
export function sanitizeSearch(text: string): string {
  return text.replace(/["\\]/g, '').trim();
}
