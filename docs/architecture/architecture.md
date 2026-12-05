# GameBoxd architecture

GameBoxd follows a **microservices** architecture with an **API Gateway** as the
single entry point. Each component is deployed in its own Docker container.

```mermaid
flowchart LR
    U([User<br/>browser]) -->|HTTP :8080| F

    subgraph Docker["Docker Compose network"]
        F["Frontend<br/>nginx + SPA<br/>HTML5 · TypeScript"]
        G["API Gateway<br/>Node.js · Express<br/>:3000"]
        US["User & Library Service<br/>Python · FastAPI<br/>:8000"]
        GS["Game Service<br/>Node.js · Express<br/>:3001"]
        DB[("PostgreSQL 16")]

        F -->|/api/*| G
        G -->|users, library,<br/>ratings, statistics| US
        G -->|catalogue, search,<br/>recommendations| GS
        US -->|users, library, ratings| DB
        GS -->|games, genres, platforms| DB
    end

    GS -->|REST| IGDB[[IGDB API<br/>Twitch]]
    GS -.->|optional| LLM[[OpenAI API]]
```

## Responsibilities

| Component | Technology | Responsibility | Tables it writes |
|---|---|---|---|
| Frontend | HTML5, TypeScript, Vite, nginx | SPA: screens, navigation, calls to `/api` | — |
| API Gateway | Node.js, Express 5, jose | Entry point, JWT verification, routing, orchestration, common error format | — |
| User & Library Service | Python, FastAPI, SQLAlchemy | Users, authentication (issues the JWT), library, ratings, statistics | `users`, `library`, `ratings` |
| Game Service | Node.js, Express 5, pg | Local catalogue, IGDB integration, importing, recommendations | `games`, `genres`, `platforms`, `game_genres`, `game_platforms` |
| PostgreSQL | PostgreSQL 16 | Persistence | — |

## Main flows

### Adding a game from search

The frontend only knows the `igdb_id` (it comes from IGDB); the library needs the local id.

```mermaid
sequenceDiagram
    participant F as Frontend
    participant G as API Gateway
    participant GS as Game Service
    participant US as User & Library
    participant DB as PostgreSQL
    participant I as IGDB

    F->>G: POST /api/library {igdb_id, status} + JWT
    G->>G: Verify the JWT
    G->>GS: POST /games/import {igdb_id}
    alt Game not stored or out of date
        GS->>I: Game details
        GS->>DB: UPSERT games, genres, platforms (transaction)
    end
    GS-->>G: {id: local}
    G->>US: POST /library {game_id, status} + JWT
    US->>DB: INSERT library
    US-->>G: 201 entry
    G-->>F: 201 entry
```

### Recommendations

```mermaid
sequenceDiagram
    participant F as Frontend
    participant G as API Gateway
    participant US as User & Library
    participant GS as Game Service
    participant L as OpenAI (optional)

    F->>G: GET /api/recommendations + JWT
    par
        G->>US: GET /library
    and
        G->>US: GET /ratings/me
    end
    G->>GS: POST /recommendations {items: profile}
    GS->>GS: Favourite genres → candidates → ranking
    opt OPENAI_API_KEY set
        GS->>L: Profile + top 20 candidates
        L-->>GS: Picks + reasons (JSON)
        GS->>GS: Check the games are in the list
    end
    GS-->>G: {source, recommendations}
    G-->>F: recommendations
```

## Design decisions

- **A single entry point.** The frontend does not know the microservices' addresses; in Docker they are not even reachable from outside.
- **Data ownership.** Each service writes only to its own tables. The Game Service does not read user data: the Gateway sends it the profile already assembled.
- **A single PostgreSQL instance**, for simplicity. The foreign keys from `library` and `ratings` to `games` are kept to protect integrity.
- **On-demand IGDB cache.** Only the games users actually use are stored (plus the popular ones preloaded with `seed:popular`); search queries IGDB live.
- **The LLM is optional and does not invent games.** It only picks and explains among real candidates; if it fails, the basic algorithm is used.
- **Uniform errors.** The Gateway converts any error to the format `{ error: { code, message, details? } }`.
