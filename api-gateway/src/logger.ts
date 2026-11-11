// Registro de cada petición en consola: GET /api/library -> 200 (12 ms)
// Muy útil para ver qué llega al Gateway cuando el frontend no hace lo que esperas.
import type { RequestHandler } from 'express';

export const requestLogger: RequestHandler = (req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - start} ms)`);
  });
  next();
};
