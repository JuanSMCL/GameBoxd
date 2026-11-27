# Modelo de datos

Base de datos PostgreSQL 16. El esquema se crea con `db/init/01_schema.sql` y se
amplía con las migraciones de `db/migrations/`.

```mermaid
erDiagram
    users ||--o{ library : "tiene"
    users ||--o{ ratings : "escribe"
    games ||--o{ library : "aparece en"
    games ||--o{ ratings : "recibe"
    games ||--o{ game_genres : ""
    genres ||--o{ game_genres : ""
    games ||--o{ game_platforms : ""
    platforms ||--o{ game_platforms : ""
    platforms |o--o{ library : "se juega en"

    users {
        bigint id PK
        varchar username UK
        varchar email UK
        varchar password "hash bcrypt"
        timestamp created_at
    }
    games {
        bigint id PK
        bigint igdb_id UK
        varchar title
        text description
        date release_date
        varchar cover_url
        smallint igdb_rating "0-100 (migración 03)"
        int igdb_rating_count "migración 03"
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
        bigint platform_id FK "opcional"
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
        text review "opcional"
        timestamp created_at
        timestamp updated_at
    }
```

## Restricciones importantes

| Restricción | Para qué |
|---|---|
| `UNIQUE (user_id, game_id)` en `library` | Un usuario no puede añadir dos veces el mismo juego (el servicio responde 409) |
| `UNIQUE (user_id, game_id)` en `ratings` | Una valoración por usuario y juego; después se edita |
| `CHECK status IN (...)` | La BD rechaza estados inválidos aunque el backend falle |
| `CHECK score BETWEEN 0.5 AND 5.0` | Puntuación estilo Letterboxd |
| `UNIQUE igdb_id` en `games`, `genres`, `platforms` | Permite el `INSERT ... ON CONFLICT DO UPDATE` al importar desde IGDB |
| `ON DELETE CASCADE` | Al borrar un usuario o un juego no quedan filas huérfanas |

## Propiedad de las tablas

| Servicio | Escribe | Solo lee |
|---|---|---|
| User & Library Service | `users`, `library`, `ratings` | `games`, `genres`, `platforms` (estadísticas) |
| Game Service | `games`, `genres`, `platforms`, `game_genres`, `game_platforms` | — |

## Índices

- `idx_library_game_id`, `idx_ratings_game_id`: consultas por juego (reseñas, media).
- `idx_games_popularity` (`igdb_rating_count DESC`): pantalla de inicio y candidatos de recomendación.
