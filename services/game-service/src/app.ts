// Crea la aplicación Express sin arrancarla.
// Separarla de server.ts permite que los tests (supertest) la usen sin abrir un puerto.
import express from 'express';
import { pool } from './db.js';
import { errorHandler, notFoundHandler } from './errors.js';
import { gamesRouter } from './routes/games.js';
import { recommendationsRouter } from '../../../../Downloads/fase7-recomendaciones/GameBoxd/services/game-service/src/routes/recommendations.js';

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok', database: 'ok' });
    } catch {
      res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Base de datos no disponible' } });
    }
  });

  app.use('/games', gamesRouter);
  app.use('/recommendations', recommendationsRouter);

  // Siempre al final: primero rutas inexistentes, luego errores
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
