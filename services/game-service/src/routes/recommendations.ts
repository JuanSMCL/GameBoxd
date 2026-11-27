// POST /recommendations
// Lo llama SOLO el API Gateway, que envía el perfil del usuario (biblioteca + valoraciones).
// Así el Game Service no necesita acceder a las tablas de usuarios, que no son suyas.
//
// Cuerpo:
// {
//   "items": [{ "igdb_id": 1942, "title": "The Witcher 3", "status": "COMPLETED", "favourite": true, "score": 5 }],
//   "limit": 8,          (opcional, 1-20)
//   "refresh": false,    (opcional: true = ignorar caché)
//   "use_llm": true      (opcional: false = solo algoritmo básico)
// }
import { Router } from 'express';
import { HttpError } from '../errors.js';
import { recommend } from '../recommendations/recommender.js';
import type { ProfileItem, RecommendationRequest, Status } from '../recommendations/types.js';

export const recommendationsRouter = Router();

const STATUSES: Status[] = ['WISHLIST', 'PLAYING', 'COMPLETED', 'DROPPED'];

function invalid(message: string): never {
  throw new HttpError(400, 'INVALID_PROFILE', message);
}

/** Valida el cuerpo y lo convierte en un RecommendationRequest con valores por defecto. */
export function parseRequest(body: unknown): RecommendationRequest {
  if (!body || typeof body !== 'object') invalid('El cuerpo debe ser un objeto JSON');
  const raw = body as Record<string, unknown>;

  if (!Array.isArray(raw.items)) invalid('items debe ser un array');
  if (raw.items.length > 2000) invalid('Demasiados juegos en el perfil');

  const items: ProfileItem[] = raw.items.map((value, index) => {
    const item = (value ?? {}) as Record<string, unknown>;
    const igdbId = Number(item.igdb_id);
    if (!Number.isInteger(igdbId) || igdbId <= 0) invalid(`items[${index}].igdb_id no es válido`);

    const status = item.status ?? null;
    if (status !== null && !STATUSES.includes(status as Status)) invalid(`items[${index}].status no es válido`);

    const score = item.score ?? null;
    if (score !== null && (typeof score !== 'number' || score < 0.5 || score > 5)) {
      invalid(`items[${index}].score debe estar entre 0.5 y 5`);
    }

    return {
      igdb_id: igdbId,
      title: typeof item.title === 'string' ? item.title : '',
      status: status as Status | null,
      favourite: item.favourite === true,
      score: score as number | null,
    };
  });

  const limit = raw.limit === undefined ? 8 : Number(raw.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) invalid('limit debe ser un entero entre 1 y 20');

  return { items, limit, refresh: raw.refresh === true, use_llm: raw.use_llm !== false };
}

recommendationsRouter.post('/', async (req, res) => {
  res.json(await recommend(parseRequest(req.body)));
});
