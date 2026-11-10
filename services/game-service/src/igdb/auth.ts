// Token de acceso a IGDB con el flujo "client credentials" de Twitch.
// El token dura semanas: se guarda en memoria y solo se pide otro cuando caduca
// (o cuando IGDB responde 401, ver client.ts).
import { config } from '../config.js';
import { IgdbUnavailableError } from '../errors.js';

interface TokenResponse {
  access_token: string;
  expires_in: number; // segundos
  token_type: string;
}

let cached: { token: string; expiresAt: number } | null = null;

export async function getAccessToken(): Promise<string> {
  if (cached && Date.now() < cached.expiresAt) {
    return cached.token;
  }

  const url = new URL('https://id.twitch.tv/oauth2/token');
  url.search = new URLSearchParams({
    client_id: config.twitchClientId,
    client_secret: config.twitchClientSecret,
    grant_type: 'client_credentials',
  }).toString();

  let res: Response;
  try {
    res = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(config.igdbTimeoutMs) });
  } catch {
    throw new IgdbUnavailableError('No se pudo conectar con Twitch para obtener el token');
  }
  if (!res.ok) {
    throw new IgdbUnavailableError(
      `Twitch rechazó las credenciales (HTTP ${res.status}). Revisa TWITCH_CLIENT_ID y TWITCH_CLIENT_SECRET`,
    );
  }

  const data = (await res.json()) as TokenResponse;
  // Se renueva 1 minuto antes de que caduque, por margen
  cached = { token: data.access_token, expiresAt: Date.now() + (data.expires_in - 60) * 1000 };
  return cached.token;
}

export function invalidateToken(): void {
  cached = null;
}
