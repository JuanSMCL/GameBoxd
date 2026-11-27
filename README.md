# GameBoxd

Aplicación web para gestionar tu biblioteca de videojuegos: buscar juegos, guardarlos con
su estado (quiero jugarlo, jugando, completado, abandonado), marcar favoritos, valorarlos
y escribir reseñas, consultar tus estadísticas y recibir recomendaciones personalizadas.

Los datos de los juegos vienen de la API de **IGDB**; la biblioteca, valoraciones y
actividad de cada usuario se guardan en **PostgreSQL**.

**Autor:** Juan Salcedo

## Arquitectura

```mermaid
flowchart LR
    U([Navegador]) --> F[Frontend<br/>nginx + SPA]
    F -->|/api| G[API Gateway<br/>Node.js]
    G --> US[User & Library Service<br/>Python · FastAPI]
    G --> GS[Game Service<br/>Node.js]
    US --> DB[(PostgreSQL)]
    GS --> DB
    GS --> IGDB[[IGDB]]
    GS -.-> LLM[[OpenAI<br/>opcional]]
```

| Componente | Tecnología | Puerto |
|---|---|---|
| Frontend | HTML5, TypeScript, Vite (nginx en Docker) | 5173 local · 8080 Docker |
| API Gateway | Node.js, TypeScript, Express 5 | 3000 |
| User & Library Service | Python 3.12, FastAPI, SQLAlchemy | 8000 |
| Game Service | Node.js, TypeScript, Express 5 | 3001 |
| PostgreSQL | 16 | 5433 local · interno en Docker |

Más detalle: [docs/architecture/arquitectura.md](docs/architecture/arquitectura.md) ·
[docs/database/modelo-datos.md](docs/database/modelo-datos.md) ·
[docs/api/gateway.openapi.yaml](docs/api/gateway.openapi.yaml)

## Funcionalidades

- Registro, inicio de sesión y autenticación con JWT.
- Búsqueda de juegos en IGDB y ficha de cada juego.
- Biblioteca personal: estados, favoritos y fechas de inicio y fin.
- Valoraciones de 0,5 a 5 estrellas y reseñas; reseñas de la comunidad por juego.
- Estadísticas: juegos por estado, media, géneros más jugados, plataformas y completados por mes.
- Recomendaciones: algoritmo por géneros favoritos y, opcionalmente, selección y explicación con IA.

## Estructura del repositorio

```
GameBoxd/
├── frontend/                     SPA (Vite + TypeScript) + nginx.conf
├── api-gateway/                  Punto de entrada, JWT, enrutado, orquestación
├── services/
│   ├── user-library-service/     FastAPI: usuarios, biblioteca, valoraciones, estadísticas
│   └── game-service/             Catálogo, IGDB, recomendaciones, seed:popular
├── db/
│   ├── init/                     01_schema.sql, 02_seed.sql, 99_migrations.sh
│   ├── migrations/               03_games_popularity.sql, ...
│   └── scripts/                  create_db.sql, reset_local.sh (desarrollo local)
├── docs/                         arquitectura, modelo de datos, OpenAPI
├── scripts/smoke-test.sh         prueba de integración de todo el sistema
├── docker-compose.yaml
└── .env.example                  variables para Docker
```

## Requisitos previos

- Credenciales de IGDB: crea una aplicación en <https://dev.twitch.tv/console/apps>
  (tipo *Confidential*) y copia el **Client ID** y el **Client Secret**.
- Opcional: una API key de OpenAI para las recomendaciones con IA.

## Opción A: arrancar con Docker (recomendado)

Necesitas Docker y Docker Compose.

```bash
cp .env.example .env
# Edita .env: JWT_SECRET, TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET (y OPENAI_API_KEY si quieres)
python3 -c "import secrets; print(secrets.token_hex(32))"   # valor para JWT_SECRET

docker compose up --build -d
docker compose ps                     # espera a que todos estén "healthy"
```

Abre **http://localhost:8080**.

Precarga los juegos populares (pantalla de inicio y recomendaciones):

```bash
docker compose exec game-service node dist/scripts/seedPopular.js 300
```

Comandos útiles:

| Comando | Para qué |
|---|---|
| `docker compose logs -f api-gateway` | Ver los logs de un servicio |
| `docker compose down` | Parar (los datos se conservan) |
| `docker compose down -v` | Parar y **borrar la base de datos** (se recrea al volver a arrancar) |
| `docker compose up --build -d` | Reconstruir tras cambiar código |

## Opción B: desarrollo en local

Requisitos: PostgreSQL 16, Python 3.12+ y Node.js 22.

1. **Base de datos**

   ```bash
   sudo -u postgres psql -p 5433 -f db/scripts/create_db.sql
   ./db/scripts/reset_local.sh
   ```

2. **Servicios**: cada uno con su `.env` (copiado de su `.env.example`) y en su propia terminal.

   ```bash
   # User & Library Service
   cd services/user-library-service
   python3 -m venv venv && source venv/bin/activate
   pip install -r requirements-dev.txt
   uvicorn app.main:app --reload --port 8000

   # Game Service
   cd services/game-service && npm install && npm run dev
   npm run seed:popular            # una vez, para precargar juegos populares

   # API Gateway
   cd api-gateway && npm install && npm run dev

   # Frontend
   cd frontend && npm install && npm run dev      # http://localhost:5173
   ```

   El `JWT_SECRET` debe ser el mismo en el User & Library Service y en el API Gateway.

## Variables de entorno

### Docker (`.env` en la raíz)

| Variable | Obligatoria | Descripción |
|---|---|---|
| `JWT_SECRET` | Sí | Secreto de firma de los tokens |
| `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET` | Sí | Credenciales de IGDB |
| `OPENAI_API_KEY` | No | Activa las recomendaciones con IA |
| `OPENAI_MODEL` | No | Modelo de OpenAI (por defecto `gpt-4o-mini`) |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | No | Base de datos (por defecto `gameboxd` / `gameboxd_user` / `gameboxd_pass`) |
| `FRONTEND_PORT`, `GATEWAY_PORT` | No | Puertos publicados (8080 y 3000) |

### Local (un `.env` por servicio)

| Servicio | Variables |
|---|---|
| User & Library | `DATABASE_URL` (`postgresql+psycopg://...`), `TEST_DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRE_MINUTES`, `SQL_ECHO` |
| Game Service | `PORT`, `DATABASE_URL` (`postgresql://...`), `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `IGDB_TIMEOUT_MS`, `CATALOG_REFRESH_DAYS`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `LLM_TIMEOUT_MS`, `RECOMMENDATION_CACHE_HOURS` |
| API Gateway | `PORT`, `USER_SERVICE_URL`, `GAME_SERVICE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `SERVICE_TIMEOUT_MS` |

Cada servicio tiene su `.env.example` comentado.

## API

- **API pública (Gateway):** [docs/api/gateway.openapi.yaml](docs/api/gateway.openapi.yaml) (OpenAPI 3.0).
  Se puede ver en <https://editor.swagger.io> pegando el fichero.
- **User & Library Service:** documentación interactiva generada por FastAPI en `http://localhost:8000/docs` (en local).

## Pruebas

| Qué | Comando |
|---|---|
| User & Library Service (pytest contra `gameboxd_test`) | `cd services/user-library-service && pytest -v` |
| Game Service (vitest) | `cd services/game-service && npm test` |
| API Gateway (vitest, con servicios simulados) | `cd api-gateway && npm test` |
| Tipos del frontend | `cd frontend && npm run typecheck` |
| **Integración de todo el sistema** | `smoke-test.sh` (Docker) o `./scripts/smoke-test.sh http://localhost:5173` (local) |

`smoke-test.sh` recorre el flujo completo de un usuario nuevo: registro, login, búsqueda en IGDB,
añadir a la biblioteca, duplicados, estados, valoraciones, validaciones, estadísticas y recomendaciones.

## Solución de problemas

| Problema | Solución |
|---|---|
| `port is already allocated` al hacer `docker compose up` | Para los servicios locales que usan el 3000 o el 8080 (Ctrl+C en sus terminales) |
| En Docker faltan tablas o columnas nuevas | El volumen de la BD es de una versión anterior: `docker compose down -v` y vuelve a arrancar |
| `/api/health` responde `degraded` | Mira `docker compose logs <servicio>`; casi siempre es una variable del `.env` |
| Todas las peticiones con sesión dan 401 | `JWT_SECRET` distinto en el Gateway y en el User & Library Service |
| La pantalla de inicio no muestra populares | Ejecuta el seed (`npm run seed:popular` o el comando de Docker de arriba) |
| Las recomendaciones salen sin IA | Normal sin `OPENAI_API_KEY`; con ella, revisa los logs del Game Service |

## Despliegue real

Para producción: imágenes de este `docker-compose`, PostgreSQL gestionado en la nube, HTTPS
delante de nginx (por ejemplo con un proxy inverso o el balanceador del proveedor) y los secretos
como variables de entorno del proveedor, nunca en el repositorio.
