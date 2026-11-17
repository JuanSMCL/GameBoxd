-- =====================================================================
-- 03_games_popularity.sql - Popularidad de los juegos (datos de IGDB)
-- =====================================================================
-- Guarda la valoración media de IGDB y el número de valoraciones, para
-- poder ordenar el catálogo local por popularidad (pantalla de inicio).
-- Lo rellena el Game Service al importar juegos y con "npm run seed:popular".
-- =====================================================================

ALTER TABLE games
    ADD COLUMN IF NOT EXISTS igdb_rating       SMALLINT,  -- 0-100
    ADD COLUMN IF NOT EXISTS igdb_rating_count INTEGER;   -- nº de valoraciones en IGDB

-- Índice para "dame los juegos más populares" sin recorrer toda la tabla
CREATE INDEX IF NOT EXISTS idx_games_popularity
    ON games (igdb_rating_count DESC NULLS LAST);
