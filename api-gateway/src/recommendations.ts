// GET /api/recommendations
//
// Orquestación de 3 llamadas:
//   1. User & Library: GET /library      (biblioteca del usuario)
//   2. User & Library: GET /ratings/me   (sus valoraciones)        <- 1 y 2 en paralelo
//   3. Game Service:   POST /recommendations { items: perfil }
//
// El Game Service recibe el perfil ya montado: así nunca accede a datos de usuarios.
// Query opcional: ?refresh=1 (ignorar caché) · ?llm=0 (solo algoritmo básico)
import type { RequestHandler } from 'express';
import { callService, sendUpstream, type ServiceTarget } from './services.js';

type Status = 'WISHLIST' | 'PLAYING' | 'COMPLETED' | 'DROPPED';

interface LibraryEntry {
  status: Status;
  favourite: boolean;
  game: { igdb_id: number; title: string };
}

interface Rating {
  score: number;
  game: { igdb_id: number; title: string };
}

export interface ProfileItem {
  igdb_id: number;
  title: string;
  status: Status | null;
  favourite: boolean;
  score: number | null;
}

/** Une biblioteca y valoraciones en una lista de juegos (uno por igdb_id). */
export function buildProfile(library: LibraryEntry[], ratings: Rating[]): ProfileItem[] {
  const items = new Map<number, ProfileItem>();
  for (const entry of library) {
    items.set(entry.game.igdb_id, {
      igdb_id: entry.game.igdb_id,
      title: entry.game.title,
      status: entry.status,
      favourite: entry.favourite,
      score: null,
    });
  }
  for (const rating of ratings) {
    const item = items.get(rating.game.igdb_id);
    if (item) {
      item.score = rating.score;
    } else {
      // Juego valorado que no está en la biblioteca
      items.set(rating.game.igdb_id, {
        igdb_id: rating.game.igdb_id,
        title: rating.game.title,
        status: null,
        favourite: false,
        score: rating.score,
      });
    }
  }
  return [...items.values()];
}

export function recommendationsHandler(userService: ServiceTarget, gameService: ServiceTarget): RequestHandler {
  return async (req, res) => {
    const headers = { authorization: req.headers.authorization ?? '', accept: 'application/json' };
    const [library, ratings] = await Promise.all([
      callService(userService, '/library', { method: 'GET', headers }),
      callService(userService, '/ratings/me', { method: 'GET', headers }),
    ]);
    for (const upstream of [library, ratings]) {
      if (upstream.status >= 400) {
        sendUpstream(res, upstream);
        return;
      }
    }

    const items = buildProfile(
      Array.isArray(library.body) ? (library.body as LibraryEntry[]) : [],
      Array.isArray(ratings.body) ? (ratings.body as Rating[]) : [],
    );

    const result = await callService(gameService, '/recommendations', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        items,
        limit: 8,
        refresh: req.query.refresh === '1',
        use_llm: req.query.llm !== '0',
      }),
    });
    sendUpstream(res, result);
  };
}
