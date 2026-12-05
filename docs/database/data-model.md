# Data model

PostgreSQL 16 database. The schema is created by `db/init/01_schema.sql` and
extended by the migrations in `db/migrations/`.

```mermaid
erDiagram
    users ||--o{ library : "has"
    users ||--o{ ratings : "writes"
    games ||--o{ library : "appears in"
    games ||--o{ ratings : "receives"
    games ||--o{ game_genres : ""
    genres ||--o{ game_genres : ""
    games ||--o{ game_platforms : ""
    platforms ||--o{ game_platforms : ""
    platforms |o--o{ library : "played on"

    users {
        bigint id PK
        varchar username UK
        varchar email UK
        varchar password "bcrypt hash"
        timestamp created_at
    }
    games {
        bigint id PK
        bigint igdb_id UK
        varchar title
        text description
        date release_date
        varchar cover_url
        smallint igdb_rating "0-100 (migration 03)"
        int igdb_rating_count "migration 03"
        timestamp last_synced_at
    }
    genres {
        bigint id PK
        bigint igdb_id UK
        varchar name
    }
    platforms {
        bigint id PK
        bigint igdb_id UK
        varchar name
    }
    game_genres {
        bigint game_id PK,FK
        bigint genre_id PK,FK
    }
    game_platforms {
        bigint game_id PK,FK
        bigint platform_id PK,FK
    }
    library {
        bigint id PK
        bigint user_id FK
        bigint game_id FK
        bigint platform_id FK "optional"
        varchar status "WISHLIST | PLAYING | COMPLETED | DROPPED"
        boolean favourite
        timestamp date_added
        timestamp started_at
        timestamp completed_at
        timestamp updated_at
    }
    ratings {
        bigint id PK
        bigint user_id FK
        bigint game_id FK
        numeric score "0.5 - 5.0"
        text review "optional"
        timestamp created_at
        timestamp updated_at
    }
```

## Key constraints

| Constraint | Purpose |
|---|---|
| `UNIQUE (user_id, game_id)` on `library` | A user cannot add the same game twice (the service responds 409) |
| `UNIQUE (user_id, game_id)` on `ratings` | One rating per user and game; it is edited afterwards |
| `CHECK status IN (...)` | The database rejects invalid statuses even if the backend fails |
| `CHECK score BETWEEN 0.5 AND 5.0` | Letterboxd-style score |
| `UNIQUE igdb_id` on `games`, `genres`, `platforms` | Enables `INSERT ... ON CONFLICT DO UPDATE` when importing from IGDB |
| `ON DELETE CASCADE` | Deleting a user or a game leaves no orphan rows |

## Table ownership

| Service | Writes | Reads only |
|---|---|---|
| User & Library Service | `users`, `library`, `ratings` | `games`, `genres`, `platforms` (statistics) |
| Game Service | `games`, `genres`, `platforms`, `game_genres`, `game_platforms` | — |

## Indexes

- `idx_library_game_id`, `idx_ratings_game_id`: per-game queries (reviews, average).
- `idx_games_popularity` (`igdb_rating_count DESC`): home screen and recommendation candidates.
