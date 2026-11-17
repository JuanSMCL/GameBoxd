// Endpoints /games.
// IMPORTANTE: el orden importa. Las rutas fijas (/search, /genres, /platforms, /igdb/...)
// van ANTES que /:id; si no, Express trataría "search" como si fuera un id.
// Express 5 pasa automáticamente al errorHandler los errores lanzados en funciones async.
import { Router } from 'express';
import { HttpError, parseId } from '../errors.js';
import * as catalog from '../services/catalog.js';

export const gamesRouter = Router();

function parseLimit(value: unknown, fallback: number, max: number): number {
  if (value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > max) {
    throw new HttpError(400, 'INVALID_PARAM', `Debe ser un entero entre 1 y ${max}`);
  }
  return n;
}

// GET /games/search?q=witcher&limit=20  -> busca en IGDB
gamesRouter.get('/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (q.length < 2) {
    throw new HttpError(400, 'INVALID_QUERY', 'El parámetro q debe tener al menos 2 caracteres');
  }
  const limit = parseLimit(req.query.limit, 20, 50);
  res.json(await catalog.searchGames(q, limit));
});

// GET /games/genres
gamesRouter.get('/genres', async (_req, res) => {
  res.json(await catalog.listGenres());
});

// GET /games/platforms
gamesRouter.get('/platforms', async (_req, res) => {
  res.json(await catalog.listPlatforms());
});

// GET /games/igdb/1942  -> detalle directamente desde IGDB (no guarda)
// Incluye local_id: el id en nuestra BD si ya está guardado (o null). El frontend lo
// necesita para pedir las reseñas del juego (/api/games/:local_id/ratings).
gamesRouter.get('/igdb/:igdbId', async (req, res) => {
  const igdbId = parseId(req.params.igdbId, 'igdbId');
  const [game, local] = await Promise.all([
    catalog.getIgdbGame(igdbId),
    catalog.findLocalByIgdbId(igdbId),
  ]);
  if (!game) throw new HttpError(404, 'GAME_NOT_FOUND', 'Juego no encontrado en IGDB');
  res.json({ ...game, local_id: local?.id ?? null });
});

// POST /games/import  { "igdb_id": 1942 }  -> guarda/actualiza en la BD y devuelve el juego local
gamesRouter.post('/import', async (req, res) => {
  const igdbId = parseId(req.body?.igdb_id, 'igdb_id');
  res.json(await catalog.importGame(igdbId));
});

// GET /games/5  -> juego guardado en la BD local
gamesRouter.get('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const game = await catalog.getLocalGame(id);
  if (!game) throw new HttpError(404, 'GAME_NOT_FOUND', 'Juego no encontrado');
  res.json(game);
});

// GET /games?page=1&page_size=20&sort=popular  -> catálogo local paginado
// sort: 'title' (por defecto) o 'popular' (más valorados en IGDB primero)
gamesRouter.get('/', async (req, res) => {
  const page = parseLimit(req.query.page, 1, 100000);
  const pageSize = parseLimit(req.query.page_size, 20, 100);
  const sort = req.query.sort ?? 'title';
  if (sort !== 'title' && sort !== 'popular') {
    throw new HttpError(400, 'INVALID_PARAM', "sort debe ser 'title' o 'popular'");
  }
  const { items, total } = await catalog.listLocalGames(page, pageSize, sort);
  res.json({ items, total, page, page_size: pageSize });
});
