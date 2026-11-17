// Acceso a las tablas del catálogo: games, genres, platforms, game_genres, game_platforms.
// Este servicio es el ÚNICO que escribe en ellas.
import type { PoolClient } from 'pg';
import { pool } from '../db.js';
import type { GameDto, NamedDto } from '../igdb/mapper.js';

export interface LocalNamed extends NamedDto {
  id: number;
}

export interface LocalGame {
  id: number;
  igdb_id: number;
  title: string;
  description: string | null;
  release_date: string | null;
  cover_url: string | null;
  rating: number | null; // 0-100 (IGDB)
  rating_count: number | null;
  last_synced_at: Date | null;
  genres: LocalNamed[];
  platforms: LocalNamed[];
}

export interface GameListItem {
  id: number;
  igdb_id: number;
  title: string;
  release_date: string | null;
  cover_url: string | null;
  rating: number | null;
}

export type GameSort = 'title' | 'popular';

// Columnas de ORDER BY permitidas. NUNCA se interpola texto del usuario directamente en SQL:
// el usuario elige una clave ('title' | 'popular') y aquí se traduce a SQL fijo.
const ORDER_BY: Record<GameSort, string> = {
  title: 'title',
  popular: 'igdb_rating_count DESC NULLS LAST, title',
};

// Un juego con sus géneros y plataformas en una sola consulta (json_agg los agrupa en arrays)
const SELECT_GAME = `
  SELECT g.id, g.igdb_id, g.title, g.description, g.release_date, g.cover_url,
    g.igdb_rating AS rating, g.igdb_rating_count AS rating_count, g.last_synced_at,
    COALESCE((
      SELECT json_agg(json_build_object('id', ge.id, 'igdb_id', ge.igdb_id, 'name', ge.name) ORDER BY ge.name)
      FROM game_genres gg JOIN genres ge ON ge.id = gg.genre_id
      WHERE gg.game_id = g.id
    ), '[]') AS genres,
    COALESCE((
      SELECT json_agg(json_build_object('id', p.id, 'igdb_id', p.igdb_id, 'name', p.name) ORDER BY p.name)
      FROM game_platforms gp JOIN platforms p ON p.id = gp.platform_id
      WHERE gp.game_id = g.id
    ), '[]') AS platforms
  FROM games g
`;

export async function findById(id: number): Promise<LocalGame | null> {
  const { rows } = await pool.query<LocalGame>(`${SELECT_GAME} WHERE g.id = $1`, [id]);
  return rows[0] ?? null;
}

export async function findByIgdbId(igdbId: number): Promise<LocalGame | null> {
  const { rows } = await pool.query<LocalGame>(`${SELECT_GAME} WHERE g.igdb_id = $1`, [igdbId]);
  return rows[0] ?? null;
}

export async function listGames(
  page: number,
  pageSize: number,
  sort: GameSort = 'title',
): Promise<{ items: GameListItem[]; total: number }> {
  const offset = (page - 1) * pageSize;
  const [items, count] = await Promise.all([
    pool.query<GameListItem>(
      `SELECT id, igdb_id, title, release_date, cover_url, igdb_rating AS rating
       FROM games ORDER BY ${ORDER_BY[sort]} LIMIT $1 OFFSET $2`,
      [pageSize, offset],
    ),
    pool.query<{ total: number }>('SELECT COUNT(*)::int AS total FROM games'),
  ]);
   return { items: items.rows, total: count.rows[0]?.total ?? 0 };
}

/**
 * Inserta o actualiza un juego con sus géneros y plataformas, en UNA transacción:
 * o se guarda todo, o nada. Es idempotente: importar dos veces el mismo juego lo actualiza.
 * Devuelve el id local del juego.
 */
export async function upsertGame(game: GameDto): Promise<number> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO games (igdb_id, title, description, release_date, cover_url,
                          igdb_rating, igdb_rating_count, last_synced_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, now())
       ON CONFLICT (igdb_id) DO UPDATE SET
         title = EXCLUDED.title,
         description = EXCLUDED.description,
         release_date = EXCLUDED.release_date,
         cover_url = EXCLUDED.cover_url,
         igdb_rating = EXCLUDED.igdb_rating,
         igdb_rating_count = EXCLUDED.igdb_rating_count,
         last_synced_at = now()
       RETURNING id`,
      [
        game.igdb_id, game.title, game.description, game.release_date, game.cover_url,
        game.rating, game.rating_count,
      ],
    );
    const gameId = rows[0]?.id;
    if (gameId === undefined) throw new Error(`No se pudo guardar el juego ${game.igdb_id}`)

    await replaceLinks(client, gameId, game.genres, 'genres', 'game_genres', 'genre_id');
    await replaceLinks(client, gameId, game.platforms, 'platforms', 'game_platforms', 'platform_id');

    await client.query('COMMIT');
    return gameId;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Los nombres de tabla vienen de nuestro propio código (nunca del usuario), por eso se pueden interpolar
async function replaceLinks(
  client: PoolClient,
  gameId: number,
  items: NamedDto[],
  table: 'genres' | 'platforms',
  linkTable: 'game_genres' | 'game_platforms',
  linkColumn: 'genre_id' | 'platform_id',
): Promise<void> {
  await client.query(`DELETE FROM ${linkTable} WHERE game_id = $1`, [gameId]);
  for (const item of items) {
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO ${table} (igdb_id, name) VALUES ($1, $2)
       ON CONFLICT (igdb_id) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [item.igdb_id, item.name],
    );

    const linkedId = rows[0]?.id;
    if (linkedId === undefined) throw new Error(`No se pudo guardar ${table}: ${item.name}`);
    await client.query(
      `INSERT INTO ${linkTable} (game_id, ${linkColumn}) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [gameId, linkedId],
    );
  }
}
