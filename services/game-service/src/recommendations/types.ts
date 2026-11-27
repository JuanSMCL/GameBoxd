// Tipos del sistema de recomendaciones.

export type Status = 'WISHLIST' | 'PLAYING' | 'COMPLETED' | 'DROPPED';

/** Un juego del perfil del usuario (lo construye el Gateway con su biblioteca y valoraciones). */
export interface ProfileItem {
  igdb_id: number;
  title: string;
  status: Status | null; // null = valorado pero no está en la biblioteca
  favourite: boolean;
  score: number | null; // 0.5-5, o null si no lo ha valorado
}

export interface RecommendationRequest {
  items: ProfileItem[];
  limit: number;
  refresh: boolean; // true = ignorar la caché
  use_llm: boolean;
}

export interface GenreRef {
  igdb_id: number;
  name: string;
}

export interface GenreScore extends GenreRef {
  score: number;
}

/** Juego que se puede recomendar. */
export interface Candidate {
  igdb_id: number;
  title: string;
  cover_url: string | null;
  release_date: string | null;
  rating: number | null; // 0-100 (IGDB)
  rating_count: number | null;
  genres: GenreRef[];
}

export interface RankedCandidate extends Candidate {
  matched: GenreRef[]; // géneros favoritos del usuario que tiene este juego
  points: number;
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
  // llm = elegidas por la IA · basic = algoritmo por géneros · popular = usuario sin datos aún
  source: 'llm' | 'basic' | 'popular';
  top_genres: { name: string; score: number }[];
  recommendations: Recommendation[];
  generated_at: string;
}
