// Tests del Gateway contra dos microservicios FALSOS levantados en puertos aleatorios.
// Así se prueba el reenvío real por HTTP sin necesitar FastAPI, Node ni PostgreSQL.
import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { SignJWT } from 'jose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

interface Received {
  method: string;
  url: string;
  authorization?: string;
  contentType?: string;
  body: string;
}

const received: { user: Received[]; game: Received[] } = { user: [], game: [] };
const servers: Server[] = [];

function startFakeService(name: 'user' | 'game'): Promise<string> {
  const app = express();
  app.use(express.text({ type: () => true }));
  app.use((req, _res, next) => {
    received[name].push({
      method: req.method,
      url: req.originalUrl,
      authorization: req.headers.authorization,
      contentType: req.headers['content-type'],
      body: typeof req.body === 'string' ? req.body : '',
    });
    next();
  });

  if (name === 'user') {
    app.post('/library', (req, res) => {
      res.status(201).json({ id: 10, ...JSON.parse(req.body) });
    });
    app.post('/ratings', (_req, res) => {
      res.status(409).json({ detail: 'Ya has valorado este juego; edita tu valoración' });
    });
  } else {
    app.post('/games/import', (req, res) => {
      res.json({ id: 42, igdb_id: JSON.parse(req.body).igdb_id });
    });
  }
  // Cualquier otra ruta: responde quién es y qué ruta le ha llegado
  app.use((req, res) => {
    res.json({ from: name, path: req.originalUrl });
  });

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
  const [userServiceUrl, gameServiceUrl] = await Promise.all([startFakeService('user'), startFakeService('game')]);
  gateway = createApp({ userServiceUrl, gameServiceUrl, logRequests: false });

  // Token firmado con el mismo secreto que usa el Gateway en los tests (vitest.config.ts)
  token = await new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject('1')
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode('test-secret'));
});

afterAll(() => {
  servers.forEach((server) => server.close());
});

beforeEach(() => {
  received.user.length = 0;
  received.game.length = 0;
});

describe('autenticación', () => {
  it('rechaza una ruta protegida sin token y no llega al servicio', async () => {
    const res = await request(gateway).get('/api/library');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(received.user).toHaveLength(0);
  });

  it('rechaza un token inválido', async () => {
    const res = await request(gateway).get('/api/library').set('Authorization', 'Bearer no-es-un-token');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });
});

describe('reenvío', () => {
  it('reenvía al User & Library quitando /api y conservando la query y el token', async () => {
    const res = await request(gateway).get('/api/library?status=PLAYING').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ from: 'user', path: '/library?status=PLAYING' });
    expect(received.user[0].authorization).toBe(`Bearer ${token}`);
  });

  it('reenvía el login como formulario, sin modificarlo', async () => {
    await request(gateway).post('/api/auth/login').type('form').send({ username: 'juan', password: 'secreta' });
    expect(received.user[0].contentType).toContain('application/x-www-form-urlencoded');
    expect(received.user[0].body).toBe('username=juan&password=secreta');
  });

  it('/api/games/:id/ratings va al User & Library; el resto de /api/games al Game Service', async () => {
    const ratings = await request(gateway).get('/api/games/5/ratings');
    expect(ratings.body.from).toBe('user');

    const search = await request(gateway).get('/api/games/search?q=zelda');
    expect(search.body).toEqual({ from: 'game', path: '/games/search?q=zelda' });
  });
});

describe('orquestación', () => {
  it('POST /api/library con igdb_id importa el juego y lo añade con su id local', async () => {
    const res = await request(gateway)
      .post('/api/library')
      .set('Authorization', `Bearer ${token}`)
      .send({ igdb_id: 1905, status: 'PLAYING' });

    expect(res.status).toBe(201);
    expect(JSON.parse(received.game[0].body)).toEqual({ igdb_id: 1905 });
    expect(JSON.parse(received.user[0].body)).toEqual({ status: 'PLAYING', game_id: 42 });
  });

  it('si llega game_id no llama al Game Service', async () => {
    await request(gateway).post('/api/library').set('Authorization', `Bearer ${token}`).send({ game_id: 3 });
    expect(received.game).toHaveLength(0);
    expect(JSON.parse(received.user[0].body)).toEqual({ game_id: 3 });
  });

  it('responde 400 si no llega ni game_id ni igdb_id', async () => {
    const res = await request(gateway).post('/api/library').set('Authorization', `Bearer ${token}`).send({});
    expect(res.status).toBe(400);
  });
});

describe('errores', () => {
  it('convierte el error de FastAPI ({ detail }) al formato común', async () => {
    const res = await request(gateway)
      .post('/api/ratings')
      .set('Authorization', `Bearer ${token}`)
      .send({ game_id: 1, score: 4 });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: { code: 'CONFLICT', message: 'Ya has valorado este juego; edita tu valoración' },
    });
  });

  it('responde 502 si un servicio está apagado', async () => {
    const offline = createApp({
      userServiceUrl: 'http://127.0.0.1:1',
      gameServiceUrl: 'http://127.0.0.1:1',
      logRequests: false,
    });
    const res = await request(offline).post('/api/auth/login').type('form').send({ username: 'a', password: 'b' });
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
  });
});

it('/api/health informa del estado de los servicios', async () => {
  const res = await request(gateway).get('/api/health');
  expect(res.status).toBe(200);
  expect(res.body.services).toEqual({ user_library: 'ok', game: 'ok' });
});
