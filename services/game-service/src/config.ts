// Lee el .env y comprueba al arrancar que no falta nada.
// En Docker (fase 8) se usan las mismas variables con otros valores.
import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Falta la variable de entorno ${name} (revisa el .env)`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 3001),
  databaseUrl: required('DATABASE_URL'),
  twitchClientId: required('TWITCH_CLIENT_ID'),
  twitchClientSecret: required('TWITCH_CLIENT_SECRET'),
  igdbTimeoutMs: Number(process.env.IGDB_TIMEOUT_MS ?? 8000),
  catalogRefreshDays: Number(process.env.CATALOG_REFRESH_DAYS ?? 7),
};
