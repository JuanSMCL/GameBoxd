// Orquestación: peticiones que necesitan a los DOS microservicios.
//
// El frontend solo conoce el igdb_id (viene de la búsqueda en IGDB), pero las
// tablas library y ratings necesitan el id LOCAL del juego. Así que:
//   1. Game Service:        POST /games/import { igdb_id }  -> guarda el juego y devuelve su id
//   2. User & Library:      POST /library { game_id, ... }  (o /ratings)
// Si el frontend ya envía game_id, se salta el paso 1.
import type { RequestHandler } from 'express';
import { HttpError } from './errors.js';
import { callService, sendUpstream, type ServiceTarget } from './services.js';

export function withGameResolution(
  userService: ServiceTarget,
  gameService: ServiceTarget,
  path: '/library' | '/ratings',
): RequestHandler {
  return async (req, res) => {
    const body: unknown = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new HttpError(400, 'INVALID_BODY', 'El cuerpo debe ser un objeto JSON');
    }

    let payload = body as Record<string, unknown>;
    if (payload.game_id === undefined) {
      if (payload.igdb_id === undefined) {
        throw new HttpError(400, 'MISSING_GAME', 'Envía game_id o igdb_id');
      }

      const imported = await callService(gameService, '/games/import', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ igdb_id: payload.igdb_id }),
      });
      if (imported.status >= 400) {
        sendUpstream(res, imported); // p. ej. 404 si el juego no existe en IGDB
        return;
      }

      const { igdb_id: _igdbId, ...rest } = payload;
      payload = { ...rest, game_id: (imported.body as { id: number }).id };
    }

    const result = await callService(userService, path, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: req.headers.authorization ?? '',
      },
      body: JSON.stringify(payload),
    });
    sendUpstream(res, result);
  };
}
