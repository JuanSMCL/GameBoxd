# Game Service

Microservicio de GameBoxd (Node.js + TypeScript + Express 5): catálogo de
videojuegos, búsqueda en IGDB e importación de juegos a PostgreSQL.

## Puesta en marcha (local)

```bash
cd services/game-service
npm install
cp .env.example .env      # y pon tu TWITCH_CLIENT_ID y TWITCH_CLIENT_SECRET
npm run dev               # http://localhost:3001
```

| Script | Qué hace |
|---|---|
| `npm run dev` | Arranca en modo desarrollo y se reinicia al guardar |
| `npm run typecheck` | Comprueba los tipos sin compilar |
| `npm test` | Tests (IGDB y la BD simulados; no necesitan red ni BD) |
| `npm run build` + `npm start` | Compila a `dist/` y ejecuta (producción / Docker) |

## Estructura

```
src/
├── server.ts               arranca el servidor
├── app.ts                  crea la app Express (rutas, /health, errores)
├── config.ts               variables del .env
├── db.ts                   pool de PostgreSQL
├── errors.ts               HttpError, formato de errores, parseId
├── igdb/
│   ├── auth.ts             token de Twitch (client credentials) con caché
│   ├── client.ts           peticiones a IGDB: timeout, reintento en 401
│   └── mapper.ts           respuesta de IGDB -> nuestro formato (DTO)
├── repositories/
│   └── games.ts            SQL de games, genres, platforms (upsert en transacción)
├── services/
│   └── catalog.ts          lógica: cuándo usar IGDB y cuándo la BD
└── routes/
    └── games.ts            endpoints /games
tests/                      vitest + supertest
```

Capas: **routes** (HTTP) → **services** (lógica) → **igdb** / **repositories** (datos).
Cada capa solo habla con la de debajo.

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/health` | Estado del servicio y la BD |
| GET | `/games/search?q=&limit=` | Buscar en IGDB (no guarda nada) |
| GET | `/games/genres` | Géneros de IGDB (caché 24 h) |
| GET | `/games/platforms` | Plataformas de IGDB (caché 24 h) |
| GET | `/games/igdb/:igdbId` | Detalle desde IGDB |
| POST | `/games/import` | `{ "igdb_id": 1942 }` → guarda o actualiza en la BD y devuelve el juego local con su `id` |
| GET | `/games/:id` | Juego guardado en la BD (con géneros y plataformas) |
| GET | `/games?page=&page_size=&sort=title\|popular` | Catálogo local paginado |
| POST | `/recommendations` | Recomendaciones a partir del perfil que envía el Gateway (Fase 7) |

Errores: siempre `{ "error": { "code": "...", "message": "..." } }`.
IGDB caído → 503 `IGDB_UNAVAILABLE`.

## Decisiones

- Este servicio es el **único** que escribe en `games`, `genres`, `platforms`, `game_genres` y `game_platforms`.
- `/games/import` es idempotente y no vuelve a llamar a IGDB si el juego se sincronizó hace menos de `CATALOG_REFRESH_DAYS`.
- Si IGDB no responde pero el juego ya estaba guardado, `/games/import` devuelve la copia local.
- El JSON usa `snake_case`, igual que el User & Library Service.
- Las credenciales de Twitch solo están en el `.env` de este servicio.
