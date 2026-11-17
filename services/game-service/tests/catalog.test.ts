// Tests de la lógica de importGame con IGDB y la base de datos simuladas.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/igdb/client.js', () => ({
  igdbQuery: vi.fn(),
  sanitizeSearch: (s: string) => s,
}));
vi.mock('../src/repositories/games.js', () => ({
  findById: vi.fn(),
  findByIgdbId: vi.fn(),
  listGames: vi.fn(),
  upsertGame: vi.fn(),
}));

import { IgdbUnavailableError } from '../src/errors.js';
import { igdbQuery } from '../src/igdb/client.js';
import * as games from '../src/repositories/games.js';
import { importGame } from '../src/services/catalog.js';

const repo = vi.mocked(games);
const igdb = vi.mocked(igdbQuery);

const localGame = (lastSyncedAt: Date | null) => ({
  id: 1, igdb_id: 1942, title: 'The Witcher 3', description: null, release_date: null,
  cover_url: null, rating: null, rating_count: null, last_synced_at: lastSyncedAt, genres: [], platforms: [],
});

beforeEach(() => {
  vi.resetAllMocks();
});

describe('importGame', () => {
  it('si el juego está guardado y es reciente, no llama a IGDB', async () => {
    repo.findByIgdbId.mockResolvedValue(localGame(new Date()));
    const game = await importGame(1942);
    expect(game.id).toBe(1);
    expect(igdb).not.toHaveBeenCalled();
  });

  it('si no está guardado, lo pide a IGDB y lo guarda', async () => {
    repo.findByIgdbId.mockResolvedValue(null);
    igdb.mockResolvedValue([{ id: 1942, name: 'The Witcher 3' }]);
    repo.upsertGame.mockResolvedValue(1);
    repo.findById.mockResolvedValue(localGame(new Date()));

    const game = await importGame(1942);
    expect(repo.upsertGame).toHaveBeenCalledOnce();
    expect(game.igdb_id).toBe(1942);
  });

  it('si IGDB está caído pero el juego ya estaba guardado, devuelve el guardado', async () => {
    repo.findByIgdbId.mockResolvedValue(localGame(null)); // nunca sincronizado = no reciente
    igdb.mockRejectedValue(new IgdbUnavailableError());

    const game = await importGame(1942);
    expect(game.id).toBe(1);
    expect(repo.upsertGame).not.toHaveBeenCalled();
  });

  it('si el juego no existe en IGDB ni en local, responde 404', async () => {
    repo.findByIgdbId.mockResolvedValue(null);
    igdb.mockResolvedValue([]);
    await expect(importGame(999999999)).rejects.toMatchObject({ status: 404 });
  });
});
