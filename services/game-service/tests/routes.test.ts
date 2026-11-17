// Tests de las rutas con el módulo catalog simulado (mock):
// no se llama a IGDB ni a la base de datos.
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/catalog.js', () => ({
  searchGames: vi.fn(),
  getIgdbGame: vi.fn(),
  listGenres: vi.fn(),
  listPlatforms: vi.fn(),
  importGame: vi.fn(),
  getLocalGame: vi.fn(),
  findLocalByIgdbId: vi.fn(),
  listLocalGames: vi.fn(),
}));

import { createApp } from '../src/app.js';
import { IgdbUnavailableError } from '../src/errors.js';
import * as catalog from '../src/services/catalog.js';

const app = createApp();
const mocked = vi.mocked(catalog);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('GET /games/search', () => {
  it('busca en IGDB y devuelve los resultados', async () => {
    mocked.searchGames.mockResolvedValue([]);
    const res = await request(app).get('/games/search').query({ q: 'witcher' });
    expect(res.status).toBe(200);
    expect(mocked.searchGames).toHaveBeenCalledWith('witcher', 20);
  });

  it('responde 400 si falta q', async () => {
    const res = await request(app).get('/games/search');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_QUERY');
  });

  it('responde 503 si IGDB no está disponible', async () => {
    mocked.searchGames.mockRejectedValue(new IgdbUnavailableError());
    const res = await request(app).get('/games/search').query({ q: 'witcher' });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('IGDB_UNAVAILABLE');
  });
});

describe('orden de las rutas', () => {
  it('/games/genres no se confunde con /games/:id', async () => {
    mocked.listGenres.mockResolvedValue([{ igdb_id: 12, name: 'RPG' }]);
    const res = await request(app).get('/games/genres');
    expect(res.status).toBe(200);
    expect(mocked.getLocalGame).not.toHaveBeenCalled();
  });
});

describe('GET /games/:id', () => {
  it('responde 400 si el id no es numérico', async () => {
    const res = await request(app).get('/games/abc');
    expect(res.status).toBe(400);
  });

  it('responde 404 si el juego no existe', async () => {
    mocked.getLocalGame.mockResolvedValue(null);
    const res = await request(app).get('/games/99');
    expect(res.status).toBe(404);
  });
});

describe('POST /games/import', () => {
  it('responde 400 si falta igdb_id', async () => {
    const res = await request(app).post('/games/import').send({});
    expect(res.status).toBe(400);
  });

  it('importa el juego y lo devuelve', async () => {
    mocked.importGame.mockResolvedValue({
      id: 1, igdb_id: 1942, title: 'The Witcher 3', description: null, release_date: null,
      cover_url: null, rating: null, rating_count: null, last_synced_at: null, genres: [], platforms: [],
    });
    const res = await request(app).post('/games/import').send({ igdb_id: 1942 });
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(1);
    expect(mocked.importGame).toHaveBeenCalledWith(1942);
  });
});

describe('GET /games/igdb/:igdbId', () => {
  it('incluye local_id si el juego ya está guardado', async () => {
    mocked.getIgdbGame.mockResolvedValue({
      igdb_id: 1942, title: 'The Witcher 3', description: null, release_date: null, cover_url: null,
      genres: [], platforms: [], rating: null, rating_count: null,
    });
    mocked.findLocalByIgdbId.mockResolvedValue({
      id: 7, igdb_id: 1942, title: 'The Witcher 3', description: null, release_date: null, cover_url: null,
      rating: null, rating_count: null, last_synced_at: null, genres: [], platforms: [],
    });
    const res = await request(app).get('/games/igdb/1942');
    expect(res.status).toBe(200);
    expect(res.body.local_id).toBe(7);
  });
});

describe('GET /games', () => {
  it('ordena por popularidad con sort=popular', async () => {
    mocked.listLocalGames.mockResolvedValue({ items: [], total: 0 });
    const res = await request(app).get('/games').query({ sort: 'popular', page_size: 12 });
    expect(res.status).toBe(200);
    expect(mocked.listLocalGames).toHaveBeenCalledWith(1, 12, 'popular');
  });

  it('responde 400 con un sort no válido', async () => {
    const res = await request(app).get('/games').query({ sort: 'drop table' });
    expect(res.status).toBe(400);
  });
});

it('una ruta inexistente devuelve 404 en formato JSON', async () => {
  const res = await request(app).get('/no-existe');
  expect(res.status).toBe(404);
  expect(res.body.error.code).toBe('NOT_FOUND');
});
