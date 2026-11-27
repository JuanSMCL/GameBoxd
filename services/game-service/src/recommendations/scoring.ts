// Algoritmo básico de recomendación. Son funciones PURAS (sin BD ni red):
// reciben datos y devuelven datos, por eso son muy fáciles de testear.
//
// 1. Cada juego del perfil tiene un "peso" según cómo lo valoró el usuario.
// 2. Cada género suma los pesos de los juegos que lo tienen -> géneros favoritos.
// 3. Cada candidato puntúa según sus géneros favoritos, su nota en IGDB y su popularidad.
import type { Candidate, GenreRef, GenreScore, ProfileItem, RankedCandidate, Recommendation } from './types.js';

/** Cuánto dice este juego sobre los gustos del usuario (positivo = le gusta). */
export function itemWeight(item: ProfileItem): number {
  let weight = 0;
  if (item.score !== null) {
    if (item.score >= 4) weight += 2;
    else if (item.score >= 3) weight += 1;
    else weight -= 1.5; // lo valoró mal
  } else if (item.status === 'COMPLETED' || item.status === 'PLAYING') {
    weight += 1;
  } else if (item.status === 'WISHLIST') {
    weight += 0.5; // le interesa, aunque no lo haya jugado
  }
  if (item.status === 'DROPPED') weight -= 1;
  if (item.favourite) weight += 1;
  return weight;
}

/** Puntuación de cada género, de mayor a menor. */
export function genreScores(items: ProfileItem[], genresByGame: Map<number, GenreRef[]>): GenreScore[] {
  const scores = new Map<number, GenreScore>();
  for (const item of items) {
    const weight = itemWeight(item);
    for (const genre of genresByGame.get(item.igdb_id) ?? []) {
      const current = scores.get(genre.igdb_id) ?? { ...genre, score: 0 };
      current.score += weight;
      scores.set(genre.igdb_id, current);
    }
  }
  return [...scores.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

/** Los N géneros favoritos (solo los que tienen puntuación positiva). */
export function topGenres(scores: GenreScore[], n = 3): GenreScore[] {
  return scores.filter((g) => g.score > 0).slice(0, n);
}

/** Ordena los candidatos según encajen con los géneros favoritos. */
export function rankCandidates(candidates: Candidate[], top: GenreScore[], limit: number): RankedCandidate[] {
  const favourite = new Map(top.map((g) => [g.igdb_id, g]));
  const seen = new Set<number>();
  const ranked: RankedCandidate[] = [];

  for (const candidate of candidates) {
    if (seen.has(candidate.igdb_id)) continue;
    seen.add(candidate.igdb_id);

    const matched = candidate.genres.filter((g) => favourite.has(g.igdb_id));
    if (matched.length === 0) continue;

    const affinity = matched.reduce((sum, g) => sum + (favourite.get(g.igdb_id)?.score ?? 0), 0);
    const quality = (candidate.rating ?? 60) / 100; // 0-1; sin nota, un valor neutro
    const popularity = Math.log10((candidate.rating_count ?? 0) + 10) / 4; // ~0.25-1
    const points = affinity * (0.6 + 0.4 * quality) + popularity;

    ranked.push({ ...candidate, matched, points });
  }
  return ranked.sort((a, b) => b.points - a.points).slice(0, limit);
}

/** "A", "A y B", "A, B y C" */
export function joinEs(words: string[]): string {
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} y ${words[words.length - 1]}`;
}

export function basicReason(matched: GenreRef[]): string {
  return `Porque te gustan los juegos de ${joinEs(matched.map((g) => g.name))}.`;
}

export function toRecommendation(candidate: Candidate, reason: string): Recommendation {
  return {
    igdb_id: candidate.igdb_id,
    title: candidate.title,
    cover_url: candidate.cover_url,
    release_date: candidate.release_date,
    rating: candidate.rating,
    genres: candidate.genres.map((g) => g.name),
    reason,
  };
}
