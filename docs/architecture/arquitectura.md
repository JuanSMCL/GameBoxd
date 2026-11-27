# Arquitectura de GameBoxd

GameBoxd sigue una arquitectura de **microservicios** con un **API Gateway** como
único punto de entrada. Cada componente se despliega en su propio contenedor Docker.

```mermaid
flowchart LR
    U([Usuario<br/>navegador]) -->|HTTP :8080| F

    subgraph Docker["Red de Docker Compose"]
        F["Frontend<br/>nginx + SPA<br/>HTML5 · TypeScript"]
        G["API Gateway<br/>Node.js · Express<br/>:3000"]
        US["User & Library Service<br/>Python · FastAPI<br/>:8000"]
        GS["Game Service<br/>Node.js · Express<br/>:3001"]
        DB[("PostgreSQL 16")]

        F -->|/api/*| G
        G -->|usuarios, biblioteca,<br/>valoraciones, estadísticas| US
        G -->|catálogo, búsqueda,<br/>recomendaciones| GS
        US -->|users, library, ratings| DB
        GS -->|games, genres, platforms| DB
    end

    GS -->|REST| IGDB[[IGDB API<br/>Twitch]]
    GS -.->|opcional| LLM[[OpenAI API]]
```

## Responsabilidades

| Componente | Tecnología | Responsabilidad | Tablas que escribe |
|---|---|---|---|
| Frontend | HTML5, TypeScript, Vite, nginx | SPA: pantallas, navegación, llamadas a `/api` | — |
| API Gateway | Node.js, Express 5, jose | Punto de entrada, verificación JWT, enrutado, orquestación, formato común de errores | — |
| User & Library Service | Python, FastAPI, SQLAlchemy | Usuarios, autenticación (emite el JWT), biblioteca, valoraciones, estadísticas | `users`, `library`, `ratings` |
| Game Service | Node.js, Express 5, pg | Catálogo local, integración con IGDB, importación, recomendaciones | `games`, `genres`, `platforms`, `game_genres`, `game_platforms` |
| PostgreSQL | PostgreSQL 16 | Persistencia | — |

## Flujos principales

### Añadir un juego desde la búsqueda

El frontend solo conoce el `igdb_id` (viene de IGDB); la biblioteca necesita el id local.

```mermaid
sequenceDiagram
    participant F as Frontend
    participant G as API Gateway
    participant GS as Game Service
    participant US as User & Library
    participant DB as PostgreSQL
    participant I as IGDB

    F->>G: POST /api/library {igdb_id, status} + JWT
    G->>G: Verifica el JWT
    G->>GS: POST /games/import {igdb_id}
    alt Juego no guardado o desactualizado
        GS->>I: Detalle del juego
        GS->>DB: UPSERT games, genres, platforms (transacción)
    end
    GS-->>G: {id: local}
    G->>US: POST /library {game_id, status} + JWT
    US->>DB: INSERT library
    US-->>G: 201 entrada
    G-->>F: 201 entrada
```

### Recomendaciones

```mermaid
sequenceDiagram
    participant F as Frontend
    participant G as API Gateway
    participant US as User & Library
    participant GS as Game Service
    participant L as OpenAI (opcional)

    F->>G: GET /api/recommendations + JWT
    par
        G->>US: GET /library
    and
        G->>US: GET /ratings/me
    end
    G->>GS: POST /recommendations {items: perfil}
    GS->>GS: Géneros favoritos → candidatos → ranking
    opt OPENAI_API_KEY configurada
        GS->>L: Perfil + 20 mejores candidatos
        L-->>GS: Elección + razones (JSON)
        GS->>GS: Valida que los juegos están en la lista
    end
    GS-->>G: {source, recommendations}
    G-->>F: recomendaciones
```

## Decisiones de diseño

- **Un solo punto de entrada.** El frontend no conoce las direcciones de los microservicios; en Docker ni siquiera son accesibles desde fuera.
- **Propiedad de los datos.** Cada servicio escribe solo en sus tablas. El Game Service no lee datos de usuarios: el Gateway le envía el perfil ya montado.
- **Una única instancia de PostgreSQL**, por simplicidad. Las claves foráneas de `library` y `ratings` hacia `games` se mantienen para proteger la integridad.
- **Caché de IGDB bajo demanda.** Solo se guardan los juegos que los usuarios usan (más los populares precargados con `seed:popular`); la búsqueda consulta IGDB en directo.
- **El LLM es opcional y no inventa juegos.** Solo elige y explica entre candidatos reales; si falla, se usa el algoritmo básico.
- **Errores uniformes.** El Gateway convierte cualquier error al formato `{ error: { code, message, details? } }`.
