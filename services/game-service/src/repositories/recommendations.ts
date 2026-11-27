// Consultas SQL para las recomendaciones (solo lectura).
import { pool } from '../db.js';
import type { Candidate, GenreRef } from '../recommendations/types.js';

/** Géneros de cada juego del perfil, agrupados por igdb_id del juego. */
export async function genresOfGames(gameIgdbIds: number[]): Promise<Map<number, GenreRef[]>> {
  const result = new Map<number, GenreRef[]>();
  if (gameIgdbIds.length === 0) return result;

  const { rows } = await pool.query<{ game_igdb_id: number; igdb_id: number; name: string }>(
    `SELECT g.igdb_id AS game_igdb_id, ge.igdb_id, ge.name
     FROM games g
     JOIN game_genres gg ON gg.game_id = g.id
     JOIN genres ge      ON ge.id = gg.genre_id
     WHERE g.igdb_id = ANY($1::bigint[])`,
    [gameIgdbIds],
  );
  for (const row of rows) {
    const list = result.get(row.game_igdb_id) ?? [];
    list.push({ igdb_id: row.igdb_id, name: row.name });
    result.set(row.game_igdb_id, list);
  }
  return result;
}

// Columnas comunes de un candidato, con sus géneros en un array JSON
const CANDIDATE_COLUMNS = `
  g.igdb_id, g.title, g.cover_url, g.release_date,
  g.igdb_rating AS rating, g.igdb_rating_count AS rating_count,
  COALESCE(
    json_agg(json_build_object('igdb_id', ge.igdb_id, 'name', ge.name) ORDER BY ge.name)
      FILTER (WHERE ge.id IS NOT NULL),
    '[]'
  ) AS genres`;

/**
 * Juegos del catálogo local que tienen al menos uno de los géneros indicados,
 * sin los que el usuario ya tiene. El catálogo local se llena con seed:popular
 * y con los juegos que importan todos los usuarios.
 */
export async function candidatesByGenres(
  genreIgdbIds: number[],
  excludeGameIgdbIds: number[],
  limit: number,
): Promise<Candidate[]> {
  const { rows } = await pool.query<Candidate>(
    `SELECT ${CANDIDATE_COLUMNS}
     FROM games g
     JOIN game_genres gg ON gg.game_id = g.id
     JOIN genres ge      ON ge.id = gg.genre_id
     WHERE NOT (g.igdb_id = ANY($2::bigint[]))
     GROUP BY g.id
     HAVING bool_or(ge.igdb_id = ANY($1::bigint[]))
     ORDER BY g.igdb_rating_count DESC NULLS LAST
     LIMIT $3`,
    [genreIgdbIds, excludeGameIgdbIds, limit],
  );
  return rows;
}

/** Los más populares que el usuario no tiene (para usuarios sin datos todavía). */
export async function popularNotOwned(excludeGameIgdbIds: number[], limit: number): Promise<Candidate[]> {
  const { rows } = await pool.query<Candidate>(
    `SELECT ${CANDIDATE_COLUMNS}
     FROM games g
     LEFT JOIN game_genres gg ON gg.game_id = g.id
     LEFT JOIN genres ge      ON ge.id = gg.genre_id
     WHERE NOT (g.igdb_id = ANY($1::bigint[]))
     GROUP BY g.id
     ORDER BY g.igdb_rating_count DESC NULLS LAST, g.title
     LIMIT $2`,
    [excludeGameIgdbIds, limit],
  );
  return rows;
}
