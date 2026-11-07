-- =====================================================================
-- 01_schema.sql - Esquema de la base de datos "gameboxd"
-- =====================================================================
-- Se ejecuta automáticamente la primera vez que arranca el contenedor.
-- La base de datos "gameboxd" ya existe (la crea POSTGRES_DB en el
-- docker-compose.yml), por lo que aquí solo creamos las tablas.
--
-- Orden de creación: primero las tablas "independientes" (users, games)
-- y después las que dependen de ellas mediante claves foráneas
-- (library, ratings).
-- =====================================================================


-- ---------------------------------------------------------------------
-- TABLA users
-- Guarda las cuentas de los usuarios de la aplicación.
-- ---------------------------------------------------------------------
CREATE TABLE users (
    -- Identificador autogenerado. GENERATED ALWAYS AS IDENTITY es la forma
    -- moderna (estándar SQL) de hacer un autoincremental en PostgreSQL;
    -- BIGINT evita quedarse sin números en el futuro.
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    -- Nombre público del usuario. UNIQUE impide dos usuarios con el mismo nombre.
    username   VARCHAR(50)  NOT NULL UNIQUE,

    -- Correo electrónico. UNIQUE impide registrar dos cuentas con el mismo email.
    email      VARCHAR(255) NOT NULL UNIQUE,

    -- IMPORTANTE: aquí NUNCA se guarda la contraseña en texto plano, sino su
    -- HASH (por ejemplo con BCrypt, que genera ~60 caracteres; dejamos 255
    -- por si se cambia de algoritmo). El hash lo calculará el servicio de usuarios.
    password   VARCHAR(255) NOT NULL,

    -- Fecha de registro; se rellena sola con la fecha/hora actual.
    created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- ---------------------------------------------------------------------
-- TABLA games
-- Catálogo de videojuegos. Los datos provienen de la API de IGDB, pero
-- los guardamos aquí para no depender de ella en cada consulta.
-- ---------------------------------------------------------------------
CREATE TABLE games (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    -- ID del juego en IGDB. UNIQUE evita importar el mismo juego dos veces
    -- y permite sincronizar/actualizar datos desde IGDB sin duplicados.
    igdb_id      BIGINT       NOT NULL UNIQUE,

    title        VARCHAR(255) NOT NULL,

    -- TEXT permite descripciones largas sin límite fijo de caracteres.
    -- Puede ser NULL porque algunos juegos de IGDB no tienen descripción.
    description  TEXT,

    -- DATE (sin hora) es suficiente para una fecha de lanzamiento.
    -- Puede ser NULL para juegos aún sin fecha confirmada.
    release_date DATE,
    last_synced_at TIMESTAMP,

    -- URL de la imagen de portada (almacenamos el enlace, no la imagen).
    cover_url    VARCHAR(500)
);


-- ---------------------------------------------------------------------
-- TABLA library
-- Biblioteca personal: relación entre un usuario y un videojuego.
-- Cada fila significa "el usuario X tiene el juego Y en su biblioteca".
-- ---------------------------------------------------------------------
CREATE TABLE genres (
    id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    igdb_id BIGINT       NOT NULL UNIQUE,
    name    VARCHAR(100) NOT NULL
);

CREATE TABLE platforms (
    id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    igdb_id BIGINT       NOT NULL UNIQUE,
    name    VARCHAR(100) NOT NULL
);
CREATE TABLE game_genres (
    game_id  BIGINT NOT NULL REFERENCES games(id)  ON DELETE CASCADE,
    genre_id BIGINT NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
    PRIMARY KEY (game_id, genre_id)
);
CREATE TABLE game_platforms (
    game_id     BIGINT NOT NULL REFERENCES games(id)     ON DELETE CASCADE,
    platform_id BIGINT NOT NULL REFERENCES platforms(id) ON DELETE CASCADE,
    PRIMARY KEY (game_id, platform_id)
);


CREATE TABLE library (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    -- Clave foránea hacia users. ON DELETE CASCADE: si se borra un usuario,
    -- se borran automáticamente las entradas de su biblioteca (no quedan
    -- registros huérfanos).
    user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    -- Clave foránea hacia games. Mismo comportamiento en cascada.
    game_id    BIGINT NOT NULL REFERENCES games(id) ON DELETE CASCADE,

    -- Estado del juego para este usuario. El CHECK limita los valores
    -- permitidos, así la base de datos rechaza estados inválidos aunque
    -- el backend tenga un error. Valores:
    --   WISHLIST  = lo quiero jugar / lista de deseos
    --   PLAYING   = jugando actualmente
    --   COMPLETED = terminado
    --   DROPPED   = abandonado
    status     VARCHAR(20) NOT NULL DEFAULT 'WISHLIST'
               CHECK (status IN ('WISHLIST', 'PLAYING', 'COMPLETED', 'DROPPED')),

    -- Favorito como booleano POR ENTRADA de biblioteca: como cada fila une
    -- un usuario con un juego, cada usuario marca sus favoritos sin afectar
    -- a los demás. Por defecto, no es favorito.
    favourite  BOOLEAN NOT NULL DEFAULT FALSE,

    -- Cuándo añadió el usuario el juego a su biblioteca.
    date_added TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    platform_id  BIGINT REFERENCES platforms(id) ON DELETE SET NULL,
    started_at   TIMESTAMP,          -- se rellena al pasar a PLAYING
    completed_at TIMESTAMP,          -- se rellena al pasar a COMPLETED
    updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,


    -- Restricción clave: un usuario no puede añadir dos veces el mismo juego.
    -- Además, PostgreSQL crea un índice sobre (user_id, game_id), lo que
    -- acelera las consultas del tipo "dame la biblioteca del usuario X".
    CONSTRAINT uq_library_user_game UNIQUE (user_id, game_id)
);

-- Índice extra para buscar rápido "qué usuarios tienen el juego Y".
-- (El índice del UNIQUE solo ayuda cuando se filtra por user_id primero.)
CREATE INDEX idx_library_game_id ON library(game_id);


-- ---------------------------------------------------------------------
-- TABLA ratings
-- Valoraciones y reseñas de los usuarios sobre los juegos.
-- ---------------------------------------------------------------------
CREATE TABLE ratings (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    game_id    BIGINT NOT NULL REFERENCES games(id) ON DELETE CASCADE,

    -- Puntuación estilo Letterboxd: de 0.5 a 5.0 estrellas (con medias).
    -- NUMERIC(2,1) = 2 dígitos en total, 1 decimal (p. ej. 4.5).
    -- Si prefieres escala 1-10, cambia a SMALLINT y el CHECK a BETWEEN 1 AND 10.
    score      NUMERIC(2,1) NOT NULL
               CHECK (score >= 0.5 AND score <= 5.0),

    -- Texto de la reseña. Es opcional (NULL): un usuario puede puntuar
    -- sin escribir nada.
    review     TEXT,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,


    -- Un usuario solo puede valorar un juego una vez (después podrá editarla).
    CONSTRAINT uq_ratings_user_game UNIQUE (user_id, game_id)
);

-- Índice para calcular rápido la media y listar reseñas de un juego.
CREATE INDEX idx_ratings_game_id ON ratings(game_id);

