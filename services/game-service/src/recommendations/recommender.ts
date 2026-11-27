// Orquesta el sistema de recomendaciones:
//
//   perfil del usuario
//     -> géneros de sus juegos (BD)              -> géneros favoritos (scoring.ts)
//     -> candidatos con esos géneros (BD local; si hay pocos, también IGDB)
//     -> ranking por algoritmo básico
//     -> (opcional) el LLM elige y explica entre los mejores candidatos
//
// Si el usuario aún no tiene datos, se recomiendan los más populares.
import { createHash } from 'node:crypto';
import { config } from '../../../../../Downloads/fase7-recomendaciones/GameBoxd/services/game-service/src/config.js';
import { igdbQuery } from '../igdb/client.js';
import { GAME_FIELDS, toGameDto, type IgdbGame } from '../igdb/mapper.js';
import * as repo from '../../../../../Downloads/fase7-recomendaciones/GameBoxd/services/game-service/src/repositories/recommendations.js';
import { pickWithLlm } from './llm.js';
import { basicReason, genreScores, rankCandidates, toRecommendation, topGenres } from './scoring.js';
import type { Candidate, GenreScore, RecommendationRequest, RecommendationResponse } from './types.js';

const LLM_CANDIDATES = 20; // cuántos candidatos ve el LLM

// ---------- Caché en memoria ----------
// El mismo perfil (mismos juegos, notas y estados) devuelve el mismo resultado durante
// unas horas: evita repetir llamadas al LLM, que son lentas y cuestan dinero.
const cache = new Map<string, { value: RecommendationResponse; expiresAt: number }>();

function cacheKey(req: RecommendationRequest): string {
  const items = [...req.items].sort((a, b) => a.igdb_id - b.igdb_id);
  return createHash('sha1').update(JSON.stringify({ items, limit: req.limit, llm: req.use_llm })).digest('hex');
}

// ---------- Candidatos extra desde IGDB ----------
async function candidatesFromIgdb(top: GenreScore[], exclude: Set<number>): Promise<Candidate[]> {
  try {
    const genreIds = top.map((g) => g.igdb_id).join(',');
    const rows = await igdbQuery<IgdbGame>(
      'games',
      `fields ${GAME_FIELDS}; where genres = (${genreIds}) & total_rating_count > 50 & version_parent = null; ` +
        'sort total_rating_count desc; limit 40;',
    );
    return rows
      .map(toGameDto)
      .filter((g) => !exclude.has(g.igdb_id))
      .map((g) => ({
        igdb_id: g.igdb_id, title: g.title, cover_url: g.cover_url, release_date: g.release_date,
        rating: g.rating, rating_count: g.rating_count, genres: g.genres,
      }));
  } catch {
    return []; // si IGDB falla, se recomienda solo con el catálogo local
  }
}

// ---------- Punto de entrada ----------
export async function recommend(req: RecommendationRequest): Promise<RecommendationResponse> {
  const key = cacheKey(req);
  const cached = cache.get(key);
  if (!req.refresh && cached && Date.now() < cached.expiresAt) return cached.value;

  const owned = new Set(req.items.map((i) => i.igdb_id));
  const genresByGame = await repo.genresOfGames([...owned]);
  const top = topGenres(genreScores(req.items, genresByGame));

  let response: RecommendationResponse;
  if (top.length === 0) {
    // Usuario nuevo o sin juegos que le gusten: los más populares
    const popular = await repo.popularNotOwned([...owned], req.limit);
    response = {
      source: 'popular',
      top_genres: [],
      recommendations: popular.map((c) => toRecommendation(c, 'Uno de los juegos más populares de GameBoxd.')),
      generated_at: new Date().toISOString(),
    };
  } else {
    let candidates = await repo.candidatesByGenres(top.map((g) => g.igdb_id), [...owned], 80);
    if (candidates.length < req.limit * 3) {
      candidates = candidates.concat(await candidatesFromIgdb(top, owned));
    }
    const ranked = rankCandidates(candidates, top, Math.max(req.limit, LLM_CANDIDATES));

    const llmPicks = req.use_llm ? await pickWithLlm(req.items, top, ranked, req.limit) : null;
    response = {
      source: llmPicks ? 'llm' : 'basic',
      top_genres: top.map((g) => ({ name: g.name, score: Math.round(g.score * 10) / 10 })),
      recommendations:
        llmPicks ?? ranked.slice(0, req.limit).map((c) => toRecommendation(c, basicReason(c.matched))),
      generated_at: new Date().toISOString(),
    };
  }

  cache.set(key, { value: response, expiresAt: Date.now() + config.recommendationCacheHours * 3_600_000 });
  return response;
}
