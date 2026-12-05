import cors from 'cors';
import express from 'express';
import { requireAuth } from './auth.js';
import { config } from './config.js';
import { errorHandler, notFoundHandler } from './errors.js';
import { healthHandler } from './health.js';
import { requestLogger } from './logger.js';
import { withGameResolution } from './orchestration.js';
import { proxyTo } from './proxy.js';
import { recommendationsHandler } from './recommendations.js';
import type { ServiceTarget } from './services.js';

export interface AppOptions {
  userServiceUrl: string;
  gameServiceUrl: string;
  logRequests: boolean;
}

export function createApp(options: Partial<AppOptions> = {}) {
  const userService: ServiceTarget = {
    name: 'User & Library Service',
    url: options.userServiceUrl ?? config.userServiceUrl,
  };
  const gameService: ServiceTarget = {
    name: 'Game Service',
    url: options.gameServiceUrl ?? config.gameServiceUrl,
  };

  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  if (options.logRequests ?? true) app.use(requestLogger);

  // json: para las rutas que el Gateway necesita leer y modificar
  // raw:  para las que solo reenvía (así el cuerpo llega intacto, sea JSON o formulario)
  const json = express.json();
  const raw = express.raw({ type: () => true, limit: '1mb' });
  const toUser = proxyTo(userService);
  const toGame = proxyTo(gameService);

  app.get('/api/health', healthHandler(userService, gameService));

  // Orquestación (necesitan los dos servicios)
  app.post('/api/library', requireAuth, json, withGameResolution(userService, gameService, '/library'));
  app.post('/api/ratings', requireAuth, json, withGameResolution(userService, gameService, '/ratings'));
  app.get('/api/recommendations', requireAuth, recommendationsHandler(userService, gameService));

  // User & Library Service: rutas públicas
  app.use('/api/auth', raw, toUser);
  app.get('/api/games/:id/ratings', toUser);

  // User & Library Service: rutas protegidas
  app.use(['/api/users', '/api/library', '/api/ratings', '/api/stats'], requireAuth, raw, toUser);

  // Game Service (catálogo público)
  app.use('/api/games', raw, toGame);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
