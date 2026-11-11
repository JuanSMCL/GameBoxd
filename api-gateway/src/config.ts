// Lee el .env y comprueba al arrancar que no falta nada.
import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Falta la variable de entorno ${name} (revisa el .env)`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  userServiceUrl: process.env.USER_SERVICE_URL ?? 'http://localhost:8000',
  gameServiceUrl: process.env.GAME_SERVICE_URL ?? 'http://localhost:3001',
  jwtSecret: required('JWT_SECRET'),
  jwtAlgorithm: process.env.JWT_ALGORITHM ?? 'HS256',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  serviceTimeoutMs: Number(process.env.SERVICE_TIMEOUT_MS ?? 10000),
};
