// Verificación del JWT en el Gateway.
// El token lo crea el User & Library Service (PyJWT, HS256) al hacer login;
// aquí se comprueba con el MISMO JWT_SECRET. Así una petición sin token válido
// se rechaza antes de llegar a ningún microservicio.
import type { RequestHandler } from 'express';
import { jwtVerify } from 'jose';
import { config } from './config.js';
import { HttpError } from './errors.js';

const secretKey = new TextEncoder().encode(config.jwtSecret);

export const requireAuth: RequestHandler = async (req, res, next) => {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : null;
  if (!token) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Falta el token de autenticación');
  }

  try {
    const { payload } = await jwtVerify(token, secretKey, { algorithms: [config.jwtAlgorithm] });
    res.locals.userId = Number(payload.sub);
  } catch {
    throw new HttpError(401, 'INVALID_TOKEN', 'Token inválido o caducado');
  }
  next();
};
