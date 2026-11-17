// Tipos de IGDB y conversión a nuestro propio formato (DTO).
// Nunca reenviamos la respuesta de IGDB tal cual: si IGDB cambia, solo se toca este archivo.
// Usamos snake_case en el JSON, igual que el User & Library Service.

/** Campos que pedimos a IGDB para cada juego. */
export const GAME_FIELDS =
  'name, summary, first_release_date, cover.image_id, genres.name, platforms.name, total_rating, total_rating_count';

export interface IgdbNamed {
  id: number;
  name: string;
}

export interface IgdbGame {
  id: number;
  name: string;
  summary?: string;
  first_release_date?: number; // timestamp Unix en segundos
  cover?: { id: number; image_id: string };
  genres?: IgdbNamed[];
  platforms?: IgdbNamed[];
  total_rating?: number; // 0-100
  total_rating_count?: number; // nº de valoraciones (sirve como medida de popularidad)
}

export interface NamedDto {
  igdb_id: number;
  name: string;
}

export interface GameDto {
  igdb_id: number;
  title: string;
  description: string | null;
  release_date: string | null; // YYYY-MM-DD
  cover_url: string | null;
  genres: NamedDto[];
  platforms: NamedDto[];
  rating: number | null; // 0-100, media de crítica y usuarios de IGDB
  rating_count: number | null; // nº de valoraciones en IGDB
}

export function coverUrl(imageId: string | undefined, size = 't_cover_big'): string | null {
  return imageId ? `https://images.igdb.com/igdb/image/upload/${size}/${imageId}.jpg` : null;
}

export function unixToDate(seconds: number | undefined): string | null {
  return seconds === undefined ? null : new Date(seconds * 1000).toISOString().slice(0, 10);
}

export function toNamed(items: IgdbNamed[] | undefined): NamedDto[] {
  return (items ?? []).map((item) => ({ igdb_id: item.id, name: item.name }));
}

export function toGameDto(game: IgdbGame): GameDto {
  return {
    igdb_id: game.id,
    title: game.name,
    description: game.summary ?? null,
    release_date: unixToDate(game.first_release_date),
    cover_url: coverUrl(game.cover?.image_id),
    genres: toNamed(game.genres),
    platforms: toNamed(game.platforms),
    rating: game.total_rating === undefined ? null : Math.round(game.total_rating),
    rating_count: game.total_rating_count ?? null,
  };
}
