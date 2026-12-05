# GameBoxd

Web application for managing your video game library: search for games, save them with
a status (want to play, playing, completed, dropped), mark favourites, rate them and
write reviews, check your statistics and get personalised recommendations.

Game data comes from the **IGDB** API; each user's library, ratings and activity are
stored in **PostgreSQL**.

**Author:** Juan Salcedo

## Architecture

```mermaid
flowchart LR
    U([Browser]) --> F[Frontend<br/>nginx + SPA]
    F -->|/api| G[API Gateway<br/>Node.js]
    G --> US[User & Library Service<br/>Python · FastAPI]
    G --> GS[Game Service<br/>Node.js]
    US --> DB[(PostgreSQL)]
    GS --> DB
    GS --> IGDB[[IGDB]]
    GS -.-> LLM[[OpenAI<br/>optional]]
```

| Component | Technology | Port |
|---|---|---|
| Frontend | HTML5, TypeScript, Vite (nginx in Docker) | 5173 local · 8080 Docker |
| API Gateway | Node.js, TypeScript, Express 5 | 3000 |
| User & Library Service | Python 3.12, FastAPI, SQLAlchemy | 8000 |
| Game Service | Node.js, TypeScript, Express 5 | 3001 |
| PostgreSQL | 16 | 5433 local · internal in Docker |

More detail: [docs/architecture/architecture.md](docs/architecture/architecture.md) ·
[docs/database/data-model.md](docs/database/data-model.md) ·
[docs/api/gateway.openapi.yaml](docs/api/gateway.openapi.yaml)

## Features

- Sign-up, log-in and JWT authentication.
- Game search on IGDB and a detail page for each game.
- Personal library: statuses, favourites, and start and finish dates.
- Ratings from 0.5 to 5 stars and reviews; community reviews for each game.
- Statistics: games by status, average rating, most-played genres, platforms and games completed per month.
- Recommendations: an algorithm based on favourite genres and, optionally, AI-powered selection and explanation.

## Repository structure

```
GameBoxd/
├── frontend/                     SPA (Vite + TypeScript) + nginx.conf
├── api-gateway/                  Entry point, JWT, routing, orchestration
├── services/
│   ├── user-library-service/     FastAPI: users, library, ratings, statistics
│   └── game-service/             Catalogue, IGDB, recommendations, seed:popular
├── db/
│   ├── init/                     01_schema.sql, 02_seed.sql, 99_migrations.sh
│   ├── migrations/               03_games_popularity.sql, ...
│   └── scripts/                  create_db.sql, reset_local.sh (local development)
├── docs/                         architecture, data model, OpenAPI
├── scripts/smoke-test.sh         end-to-end integration test of the whole system
├── docker-compose.yaml
└── .env.example                  variables for Docker
```

## Prerequisites

- IGDB credentials: create an application at <https://dev.twitch.tv/console/apps>
  (type *Confidential*) and copy the **Client ID** and the **Client Secret**.
- Optional: an OpenAI API key for AI-powered recommendations.

## Option A: run with Docker (recommended)

You need Docker and Docker Compose.

```bash
cp .env.example .env
# Edit .env: JWT_SECRET, TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET (and OPENAI_API_KEY if you want it)
python3 -c "import secrets; print(secrets.token_hex(32))"   # value for JWT_SECRET

docker compose up --build -d
docker compose ps                     # wait until every container is "healthy"
```

Open **http://localhost:8080**.

Preload popular games (used by the home screen and recommendations):

```bash
docker compose exec game-service node dist/scripts/seedPopular.js 300
```

Useful commands:

| Command | Purpose |
|---|---|
| `docker compose logs -f api-gateway` | Follow a service's logs |
| `docker compose down` | Stop (data is kept) |
| `docker compose down -v` | Stop and **delete the database** (it is recreated on the next start) |
| `docker compose up --build -d` | Rebuild after changing code |

## Option B: local development

Requirements: PostgreSQL 16, Python 3.12+ and Node.js 22.

1. **Database**

   ```bash
   sudo -u postgres psql -p 5433 -f db/scripts/create_db.sql
   ./db/scripts/reset_local.sh
   ```

2. **Services**: each one with its own `.env` (copied from its `.env.example`) and in its own terminal.

   ```bash
   # User & Library Service
   cd services/user-library-service
   python3 -m venv venv && source venv/bin/activate
   pip install -r requirements-dev.txt
   uvicorn app.main:app --reload --port 8000

   # Game Service
   cd services/game-service && npm install && npm run dev
   npm run seed:popular            # once, to preload popular games

   # API Gateway
   cd api-gateway && npm install && npm run dev

   # Frontend
   cd frontend && npm install && npm run dev      # http://localhost:5173
   ```

   `JWT_SECRET` must be the same in the User & Library Service and in the API Gateway.

## Environment variables

### Docker (`.env` in the repository root)

| Variable | Required | Description |
|---|---|---|
| `JWT_SECRET` | Yes | Secret used to sign tokens |
| `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET` | Yes | IGDB credentials |
| `OPENAI_API_KEY` | No | Enables AI-powered recommendations |
| `OPENAI_MODEL` | No | OpenAI model (default `gpt-4o-mini`) |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | No | Database (defaults `gameboxd` / `gameboxd_user` / `gameboxd_pass`) |
| `FRONTEND_PORT`, `GATEWAY_PORT` | No | Published ports (8080 and 3000) |

### Local (one `.env` per service)

| Service | Variables |
|---|---|
| User & Library | `DATABASE_URL` (`postgresql+psycopg://...`), `TEST_DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRE_MINUTES`, `SQL_ECHO` |
| Game Service | `PORT`, `DATABASE_URL` (`postgresql://...`), `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `IGDB_TIMEOUT_MS`, `CATALOG_REFRESH_DAYS`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `LLM_TIMEOUT_MS`, `RECOMMENDATION_CACHE_HOURS` |
| API Gateway | `PORT`, `USER_SERVICE_URL`, `GAME_SERVICE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `SERVICE_TIMEOUT_MS` |

Each service has a commented `.env.example`.

## API

- **Public API (Gateway):** [docs/api/gateway.openapi.yaml](docs/api/gateway.openapi.yaml) (OpenAPI 3.0).
  You can view it at <https://editor.swagger.io> by pasting the file.
- **User & Library Service:** interactive documentation generated by FastAPI at `http://localhost:8000/docs` (local).

## Testing

| What | Command |
|---|---|
| User & Library Service (pytest against `gameboxd_test`) | `cd services/user-library-service && pytest -v` |
| Game Service (vitest) | `cd services/game-service && npm test` |
| API Gateway (vitest, with mocked services) | `cd api-gateway && npm test` |
| Frontend types | `cd frontend && npm run typecheck` |
| **Whole-system integration** | `smoke-test.sh` (Docker) or `./scripts/smoke-test.sh http://localhost:5173` (local) |

`smoke-test.sh` walks through the full flow of a new user: sign-up, log-in, IGDB search,
adding to the library, duplicates, statuses, ratings, validation, statistics and recommendations.

## Troubleshooting

| Problem | Solution |
|---|---|
| `port is already allocated` on `docker compose up` | Stop the local services using port 3000 or 8080 (Ctrl+C in their terminals) |
| Tables or new columns are missing in Docker | The database volume is from an older version: run `docker compose down -v` and start again |
| `/api/health` returns `degraded` | Check `docker compose logs <service>`; it is almost always a `.env` variable |
| Every authenticated request returns 401 | `JWT_SECRET` differs between the Gateway and the User & Library Service |
| The home screen shows no popular games | Run the seed (`npm run seed:popular` or the Docker command above) |
| Recommendations come without AI | Expected without `OPENAI_API_KEY`; if it is set, check the Game Service logs |

## Production deployment

For production: the images from this `docker-compose`, a managed cloud PostgreSQL, HTTPS
in front of nginx (for example with a reverse proxy or the provider's load balancer), and secrets
as the provider's environment variables, never in the repository.
