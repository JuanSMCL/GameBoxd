// Recomendaciones con LLM (OpenAI). Es OPCIONAL: si no hay API key, falla o tarda
// demasiado, devuelve null y se usa el algoritmo básico.
//
// Clave del diseño: el LLM NO inventa juegos. Recibe una lista de candidatos (que ya
// existen en IGDB, elegidos por el algoritmo básico) y solo puede ELEGIR de esa lista y
// EXPLICAR por qué. Después se comprueba que cada juego elegido está en la lista.
import { config } from '../../../../../Downloads/fase7-recomendaciones/GameBoxd/services/game-service/src/config.js';
import { toRecommendation } from './scoring.js';
import type { GenreScore, ProfileItem, RankedCandidate, Recommendation } from './types.js';

export function llmEnabled(): boolean {
  return config.openaiApiKey.length > 0;
}

/** Construye el mensaje para el LLM con lo justo: gustos del usuario y candidatos. */
export function buildPrompt(items: ProfileItem[], top: GenreScore[], candidates: RankedCandidate[], limit: number): string {
  const liked = items
    .filter((i) => (i.score !== null && i.score >= 4) || i.favourite)
    .slice(0, 15)
    .map((i) => ({ title: i.title, score: i.score, favourite: i.favourite }));
  const disliked = items
    .filter((i) => (i.score !== null && i.score <= 2.5) || i.status === 'DROPPED')
    .slice(0, 10)
    .map((i) => i.title);

  return JSON.stringify({
    instrucciones:
      `Elige los ${limit} juegos de "candidatos" que más encajen con este usuario. ` +
      'SOLO puedes elegir juegos de la lista de candidatos, identificados por su igdb_id. ' +
      'Para cada uno escribe una razón breve (máximo 25 palabras), en español y hablando al usuario de tú; ' +
      'cuando puedas, menciona juegos que le gustaron. ' +
      'Responde únicamente con este JSON: {"recommendations":[{"igdb_id":123,"reason":"..."}]}',
    le_gustaron: liked,
    no_le_gustaron: disliked,
    generos_favoritos: top.map((g) => g.name),
    candidatos: candidates.map((c) => ({
      igdb_id: c.igdb_id,
      title: c.title,
      genres: c.genres.map((g) => g.name),
      rating: c.rating,
    })),
  });
}

/**
 * Comprueba la respuesta del LLM: JSON válido, juegos que están en la lista, sin repetidos.
 * Si no hay al menos 3 elecciones válidas (o las que se pidieron, si son menos), devuelve null.
 */
export function validateLlmPicks(
  content: string,
  candidates: RankedCandidate[],
  limit: number,
): Recommendation[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return null;
  }
  const picks = (parsed as { recommendations?: unknown })?.recommendations;
  if (!Array.isArray(picks)) return null;

  const byId = new Map(candidates.map((c) => [c.igdb_id, c]));
  const used = new Set<number>();
  const result: Recommendation[] = [];

  for (const pick of picks) {
    const id = Number((pick as { igdb_id?: unknown })?.igdb_id);
    const reason = (pick as { reason?: unknown })?.reason;
    const candidate = byId.get(id);
    if (!candidate || used.has(id) || typeof reason !== 'string' || !reason.trim()) continue;
    used.add(id);
    result.push(toRecommendation(candidate, reason.trim().slice(0, 300)));
    if (result.length === limit) break;
  }
  return result.length >= Math.min(3, limit) ? result : null;
}

/** Pide al LLM que elija y explique. Devuelve null ante cualquier problema. */
export async function pickWithLlm(
  items: ProfileItem[],
  top: GenreScore[],
  candidates: RankedCandidate[],
  limit: number,
): Promise<Recommendation[] | null> {
  if (!llmEnabled() || candidates.length === 0) return null;

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: config.openaiModel,
        response_format: { type: 'json_object' }, // obliga a responder JSON
        messages: [
          {
            role: 'system',
            content: 'Eres un experto en videojuegos que recomienda juegos a los usuarios de GameBoxd. Respondes solo con JSON válido.',
          },
          { role: 'user', content: buildPrompt(items, top, candidates, limit) },
        ],
      }),
      signal: AbortSignal.timeout(config.llmTimeoutMs),
    });

    if (!res.ok) {
      console.warn(`[recomendaciones] OpenAI respondió HTTP ${res.status}; se usa el algoritmo básico`);
      return null;
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;

    const picks = validateLlmPicks(content, candidates, limit);
    if (!picks) console.warn('[recomendaciones] Respuesta del LLM no válida; se usa el algoritmo básico');
    return picks;
  } catch (err) {
    console.warn('[recomendaciones] Error llamando al LLM:', err instanceof Error ? err.message : err);
    return null;
  }
}
