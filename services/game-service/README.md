# Game Service

GameBoxd microservice (Node.js + TypeScript + Express 5): video game catalogue,
IGDB search and importing games into PostgreSQL.

## Getting started (local)

```bash
cd services/game-service
npm install
cp .env.example .env      # and set your TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET
npm run dev               # http://localhost:3001
```

| Script | What it does |
|---|---|
| `npm run dev` | Starts in development mode and restarts on save |
| `npm run typecheck` | Checks types without compiling |
| `npm test` | Tests (IGDB and the database are mocked; no network or database needed) |
| `npm run build` + `npm start` | Compiles to `dist/` and runs it (production / Docker) |

## Structure

```
src/
├── server.ts               starts the server
├── app.ts                  creates the Express app (routes, /health, errors)
├── config.ts               variables from .env
├── db.ts                   PostgreSQL pool
├── errors.ts               HttpError, error format, parseId
├── igdb/
│   ├── auth.ts             Twitch token (client credentials) with caching
│   ├── client.ts           IGDB requests: timeout, retry on 401
│   └── mapper.ts           IGDB response -> our format (DTO)
├── repositories/
│   └── games.ts            SQL for games, genres, platforms (upsert in a transaction)
├── services/
│   └── catalog.ts          logic: when to use IGDB and when to use the database
└── routes/
    └── games.ts            /games endpoints
tests/                      vitest + supertest
```

Layers: **routes** (HTTP) → **services** (logic) → **igdb** / **repositories** (data).
Each layer only talks to the one below it.

## Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Service and database status |
| GET | `/games/search?q=&limit=` | Search IGDB (stores nothing) |
| GET | `/games/genres` | IGDB genres (24 h cache) |
| GET | `/games/platforms` | IGDB platforms (24 h cache) |
| GET | `/games/igdb/:igdbId` | Details from IGDB |
| POST | `/games/import` | `{ "igdb_id": 1942 }` → saves or updates it in the database and returns the local game with its `id` |
| GET | `/games/:id` | Game stored in the database (with genres and platforms) |
| GET | `/games?page=&page_size=&sort=title\|popular` | Paginated local catalogue |
| POST | `/recommendations` | Recommendations based on the profile sent by the Gateway (Phase 7) |

Errors: always `{ "error": { "code": "...", "message": "..." } }`.
IGDB down → 503 `IGDB_UNAVAILABLE`.

## Design decisions

- This service is the **only** one that writes to `games`, `genres`, `platforms`, `game_genres` and `game_platforms`.
- `/games/import` is idempotent and does not call IGDB again if the game was synced less than `CATALOG_REFRESH_DAYS` ago.
- If IGDB does not respond but the game was already stored, `/games/import` returns the local copy.
- JSON uses `snake_case`, the same as the User & Library Service.
- The Twitch credentials live only in this service's `.env`.
