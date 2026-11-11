// GET /api/health -> estado del Gateway y de cada microservicio
import type { RequestHandler } from 'express';
import type { ServiceTarget } from './services.js';

async function check(service: ServiceTarget): Promise<'ok' | 'down'> {
  try {
    const res = await fetch(`${service.url}/health`, { signal: AbortSignal.timeout(3000) });
    return res.ok ? 'ok' : 'down';
  } catch {
    return 'down';
  }
}

export function healthHandler(userService: ServiceTarget, gameService: ServiceTarget): RequestHandler {
  return async (_req, res) => {
    const [userLibrary, game] = await Promise.all([check(userService), check(gameService)]);
    const allOk = userLibrary === 'ok' && game === 'ok';
    res.status(allOk ? 200 : 503).json({
      status: allOk ? 'ok' : 'degraded',
      services: { user_library: userLibrary, game },
    });
  };
}
