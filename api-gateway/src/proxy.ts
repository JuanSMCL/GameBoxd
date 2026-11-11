// Reenvío "transparente" de peticiones: /api/xxx -> <servicio>/xxx
// Se reenvían el método, la query (?status=...), el cuerpo y las cabeceras necesarias.
import type { RequestHandler } from 'express';
import { callService, sendUpstream, type ServiceTarget } from './services.js';

const FORWARDED_HEADERS = ['content-type', 'authorization', 'accept'];

export function proxyTo(service: ServiceTarget): RequestHandler {
  return async (req, res) => {
    // originalUrl conserva la ruta completa y la query: /api/library?status=PLAYING
    const path = req.originalUrl.replace(/^\/api/, '');

    const headers: Record<string, string> = {};
    for (const name of FORWARDED_HEADERS) {
      const value = req.headers[name];
      if (typeof value === 'string') headers[name] = value;
    }

    // El cuerpo llega sin procesar (express.raw) para reenviarlo tal cual,
    // sea JSON o formulario (el login de FastAPI usa formulario)
    const body = Buffer.isBuffer(req.body) && req.body.length > 0 ? req.body.toString('utf8') : undefined;

    const upstream = await callService(service, path, { method: req.method, headers, body });
    sendUpstream(res, upstream);
  };
}
