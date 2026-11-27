// GET /api/recommendations contra microservicios falsos
import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { SignJWT } from 'jose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { buildProfile } from '../src/recommendations.js';

const servers: Server[] = [];
let sentToGameService: unknown = null;
let ratingsStatus = 200;

function listen(app: express.Express): Promise<string> {
  return new Promise((resolve) => {
    const server = app.listen(0, () => {
      servers.push(server);
      resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
    });
  });
}

let gateway: ReturnType<typeof createApp>;
let token: string;

beforeAll(async () => {
  const user = express();
  user.get('/library', (_req, res) => {
    res.json([
      { status: 'COMPLETED', favourite: true, game: { igdb_id: 1942, title: 'The Witcher 3' } },
      { status: 'DROPPED', favourite: false, game: { igdb_id: 1020, title: 'GTA V' } },
    ]);
  });
  user.get('/ratings/me', (_req, res) => {
    if (ratingsStatus !== 200) {
      res.status(ratingsStatus).json({ detail: 'Token inválido o caducado' });
      return;
    }
    res.json([{ score: 5, game: { igdb_id: 1942, title: 'The Witcher 3' } }]);
  });

  const game = express();
  game.use(express.json());
  game.post('/recommendations', (req, res) => {
    sentToGameService = req.body;
    res.json({ source: 'basic', top_genres: [], recommendations: [], generated_at: 'x' });
  });

  const [userServiceUrl, gameServiceUrl] = await Promise.all([listen(user), listen(game)]);
  gateway = createApp({ userServiceUrl, gameServiceUrl, logRequests: false });
  token = await new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject('1')
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode('test-secret'));
});

afterAll(() => {
  servers.forEach((server) => server.close());
});

describe('GET /api/recommendations', () => {
  it('requiere token', async () => {
    const res = await request(gateway).get('/api/recommendations');
    expect(res.status).toBe(401);
  });

  it('monta el perfil con biblioteca y valoraciones y lo envía al Game Service', async () => {
    const res = await request(gateway).get('/api/recommendations?refresh=1').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.source).toBe('basic');
    expect(sentToGameService).toEqual({
      items: [
        { igdb_id: 1942, title: 'The Witcher 3', status: 'COMPLETED', favourite: true, score: 5 },
        { igdb_id: 1020, title: 'GTA V', status: 'DROPPED', favourite: false, score: null },
      ],
      limit: 8,
      refresh: true,
      use_llm: true,
    });
  });

  it('si falla el User & Library Service, devuelve su error', async () => {
    ratingsStatus = 401;
    const res = await request(gateway).get('/api/recommendations').set('Authorization', `Bearer ${token}`);
    ratingsStatus = 200;
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Token inválido o caducado');
  });
});

describe('buildProfile', () => {
  it('incluye juegos valorados que no están en la biblioteca', () => {
    const items = buildProfile([], [{ score: 4, game: { igdb_id: 7, title: 'Celeste' } }]);
    expect(items).toEqual([{ igdb_id: 7, title: 'Celeste', status: null, favourite: false, score: 4 }]);
  });
});
