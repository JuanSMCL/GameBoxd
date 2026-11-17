// Lógica del catálogo: decide cuándo preguntar a IGDB y cuándo usar la base de datos.
// Las rutas solo hablan con este archivo (así en los tests basta con simular este módulo).
import { config } from '../config.js';
import { HttpError, IgdbUnavailableError } from '../errors.js';
import { igdbQuery, sanitizeSearch } from '../igdb/client.js';
import { GAME_FIELDS, toGameDto, toNamed, type GameDto, type IgdbGame, type IgdbNamed, type NamedDto } from '../igdb/mapper.js';
import * as games from '../repositories/games.js';
import type { GameSort, LocalGame } from '../repositories/games.js';

// ---------- Consultas a IGDB (no guardan nada) ----------

export async function searchGames(query: string, limit = 20): Promise<GameDto[]> {
  const term = sanitizeSearch(query);
  const rows = await igdbQuery<IgdbGame>('games', `search "${term}"; fields ${GAME_FIELDS}; limit ${limit};`);
  return rows.map(toGameDto);
}

export async function getIgdbGame(igdbId: number): Promise<GameDto | null> {
  const rows = await igdbQuery<IgdbGame>('games', `fields ${GAME_FIELDS}; where id = ${igdbId};`);
  return rows[0] ? toGameDto(rows[0]) : null;
}

// Géneros y plataformas casi nunca cambian: se guardan 24 h en memoria para no gastar peticiones
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const listCache = new Map<string, { data: NamedDto[]; expiresAt: number }>();

async function cachedList(endpoint: 'genres' | 'platforms'): Promise<NamedDto[]> {
  const hit = listCache.get(endpoint);
  if (hit && Date.now() < hit.expiresAt) return hit.data;

  const rows = await igdbQuery<IgdbNamed>(endpoint, 'fields name; sort name asc; limit 500;');
  const data = toNamed(rows);
  listCache.set(endpoint, { data, expiresAt: Date.now() + ONE_DAY_MS });
  return data;
}

export const listGenres = () => cachedList('genres');
export const listPlatforms = () => cachedList('platforms');

// ---------- Catálogo local ----------

export const getLocalGame = (id: number) => games.findById(id);
export const findLocalByIgdbId = (igdbId: number) => games.findByIgdbId(igdbId);
export const listLocalGames = (page: number, pageSize: number, sort: GameSort = 'title') =>
  games.listGames(page, pageSize, sort);

/**
 * Juegos más populares de IGDB (por número de valoraciones), sin ediciones ni versiones.
 * Lo usa el script seed:popular. IGDB devuelve como máximo 500 por petición.
 */
export async function fetchPopularFromIgdb(limit: number, offset: number): Promise<GameDto[]> {
  const rows = await igdbQuery<IgdbGame>(
    'games',
    `fields ${GAME_FIELDS}; where total_rating_count > 0 & version_parent = null; ` +
      `sort total_rating_count desc; limit ${limit}; offset ${offset};`,
  );
  return rows.map(toGameDto);
}

function isFresh(lastSyncedAt: Date | null): boolean {
  if (!lastSyncedAt) return false;
  const maxAgeMs = config.catalogRefreshDays * ONE_DAY_MS;
  return Date.now() - new Date(lastSyncedAt).getTime() < maxAgeMs;
}

/**
 * Garantiza que un juego de IGDB existe en la base de datos y lo devuelve.
 * Lo llama el API Gateway antes de añadir un juego a la biblioteca de un usuario.
 *
 * - Si ya está guardado y se sincronizó hace poco -> se devuelve sin llamar a IGDB.
 * - Si no, se pide a IGDB y se guarda (o actualiza).
 * - Si IGDB no responde pero el juego ya estaba guardado -> se devuelve lo que hay.
 */
export async function importGame(igdbId: number): Promise<LocalGame> {
  const existing = await games.findByIgdbId(igdbId);
  if (existing && isFresh(existing.last_synced_at)) {
    return existing;
  }

  let dto: GameDto | null;
  try {
    dto = await getIgdbGame(igdbId);
  } catch (err) {
    if (existing && err instanceof IgdbUnavailableError) return existing;
    throw err;
  }

  if (!dto) {
    if (existing) return existing;
    throw new HttpError(404, 'GAME_NOT_FOUND', `No existe ningún juego con igdb_id ${igdbId} en IGDB`);
  }

  const id = await games.upsertGame(dto);
  const saved = await games.findById(id);
  if (!saved) throw new Error(`El juego ${id} no se encontró justo después de guardarlo`);
  return saved;
}
