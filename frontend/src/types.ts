// Tipos que reflejan las respuestas JSON de la API (a través del Gateway).
// Si cambias un endpoint en el backend, actualiza aquí su tipo y TypeScript
// te señalará todo el código del frontend que hay que adaptar.

export type Status = 'WISHLIST' | 'PLAYING' | 'COMPLETED' | 'DROPPED';

export interface User {
  id: number;
  username: string;
  email: string;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface Named {
  igdb_id: number;
  name: string;
}

/** Juego tal como lo devuelve IGDB (búsqueda y detalle). */
export interface IgdbGame {
  igdb_id: number;
  title: string;
  description: string | null;
  release_date: string | null;
  cover_url: string | null;
  genres: Named[];
  platforms: Named[];
  rating: number | null; // 0-100
  rating_count: number | null;
  local_id?: number | null; // solo en /games/igdb/:id
}

/** Juego guardado en nuestra BD, en listados. */
export interface LocalGameListItem {
  id: number;
  igdb_id: number;
  title: string;
  release_date: string | null;
  cover_url: string | null;
  rating: number | null;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

/** Datos básicos del juego que acompañan a biblioteca y valoraciones. */
export interface GameSummary {
  id: number;
  igdb_id: number;
  title: string;
  cover_url: string | null;
  release_date: string | null;
}

export interface LibraryEntry {
  id: number;
  status: Status;
  favourite: boolean;
  date_added: string;
  started_at: string | null;
  completed_at: string | null;
  updated_at: string;
  game: GameSummary;
  platform: { id: number; name: string } | null;
}

export interface Rating {
  id: number;
  score: number;
  review: string | null;
  created_at: string;
  updated_at: string;
  game: GameSummary;
}

export interface GameRatings {
  game_id: number;
  average: number | null;
  count: number;
  ratings: { id: number; username: string; score: number; review: string | null; created_at: string }[];
}

export interface NameCount {
  name: string;
  count: number;
}

export interface Stats {
  total_games: number;
  by_status: Record<Status, number>;
  favourites: number;
  ratings_count: number;
  average_score: number | null;
  top_genres: NameCount[];
  by_platform: NameCount[];
  completed_per_month: { month: string; count: number }[];
}

export interface Recommendation {
  igdb_id: number;
  title: string;
  cover_url: string | null;
  release_date: string | null;
  rating: number | null;
  genres: string[];
  reason: string;
}

export interface RecommendationResponse {
  source: 'llm' | 'basic' | 'popular';
  top_genres: { name: string; score: number }[];
  recommendations: Recommendation[];
  generated_at: string;
}
