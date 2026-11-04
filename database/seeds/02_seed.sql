-- =====================================================================
-- 02_seed.sql - Datos de prueba para GameBoxd
-- =====================================================================
-- Se ejecuta después de 01_schema.sql (orden alfabético).
-- Son datos FICTICIOS/de ejemplo solo para desarrollo: sirven para probar
-- consultas y, más adelante, los endpoints de los servicios.
-- =====================================================================


-- ---------------------------------------------------------------------
-- USERS
-- Las contraseñas de ejemplo NO son reales: son marcadores con formato de
-- hash BCrypt. Cuando el servicio de usuarios exista, los usuarios de
-- prueba se registrarán desde la API para generar hashes válidos.
-- No es necesario indicar "id" ni "created_at": se generan solos.
-- ---------------------------------------------------------------------
INSERT INTO users (username, email, password) VALUES
    ('juan',  'juan@example.com',  '$2a$10$placeholderHashJuan.................................'),
    ('maria', 'maria@example.com', '$2a$10$placeholderHashMaria................................'),
    ('carlos','carlos@example.com','$2a$10$placeholderHashCarlos...............................');


-- ---------------------------------------------------------------------
-- GAMES
-- Juegos reales con su ID de IGDB aproximado (valores de ejemplo; el
-- servicio de juegos los sincronizará con IGDB más adelante).
-- cover_url apunta a un placeholder para no depender de URLs externas.
-- ---------------------------------------------------------------------
INSERT INTO games (igdb_id, title, description, release_date, cover_url) VALUES
    (1942, 'The Witcher 3: Wild Hunt',
     'RPG de mundo abierto en el que encarnas a Geralt de Rivia, cazador de monstruos.',
     '2015-05-19', 'https://example.com/covers/witcher3.jpg'),
    (7346, 'The Legend of Zelda: Breath of the Wild',
     'Aventura de mundo abierto en el reino de Hyrule con total libertad de exploración.',
     '2017-03-03', 'https://example.com/covers/botw.jpg'),
    (1020, 'Grand Theft Auto V',
     'Acción en mundo abierto con tres protagonistas en la ciudad de Los Santos.',
     '2013-09-17', 'https://example.com/covers/gtav.jpg'),
    (119133, 'Elden Ring',
     'Action RPG de FromSoftware ambientado en las Tierras Intermedias.',
     '2022-02-25', 'https://example.com/covers/eldenring.jpg'),
    (1905, 'Hollow Knight',
     'Metroidvania 2D en el reino subterráneo de Hallownest.',
     '2017-02-24', 'https://example.com/covers/hollowknight.jpg');


-- ---------------------------------------------------------------------
-- LIBRARY
-- Para no depender de los números de id generados, usamos subconsultas
-- que buscan el id por username / igdb_id (más legible y robusto).
-- Se ve la utilidad de "favourite": juan marca Elden Ring como favorito
-- y eso no afecta a maria, que tiene el mismo juego sin marcarlo.
-- ---------------------------------------------------------------------
INSERT INTO library (user_id, game_id, status, favourite) VALUES
    ((SELECT id FROM users WHERE username = 'juan'),
     (SELECT id FROM games WHERE igdb_id = 119133), 'PLAYING',   TRUE),
    ((SELECT id FROM users WHERE username = 'juan'),
     (SELECT id FROM games WHERE igdb_id = 1942),   'COMPLETED', TRUE),
    ((SELECT id FROM users WHERE username = 'juan'),
     (SELECT id FROM games WHERE igdb_id = 1905),   'WISHLIST',  FALSE),
    ((SELECT id FROM users WHERE username = 'maria'),
     (SELECT id FROM games WHERE igdb_id = 119133), 'COMPLETED', FALSE),
    ((SELECT id FROM users WHERE username = 'maria'),
     (SELECT id FROM games WHERE igdb_id = 7346),   'COMPLETED', TRUE),
    ((SELECT id FROM users WHERE username = 'carlos'),
     (SELECT id FROM games WHERE igdb_id = 1020),   'DROPPED',   FALSE);


-- ---------------------------------------------------------------------
-- RATINGS
-- Valoraciones de 0.5 a 5.0. Una de ellas sin reseña (NULL) para probar
-- que ese campo es opcional.
-- ---------------------------------------------------------------------
INSERT INTO ratings (user_id, game_id, score, review) VALUES
    ((SELECT id FROM users WHERE username = 'juan'),
     (SELECT id FROM games WHERE igdb_id = 1942),   5.0,
     'Una obra maestra: historia, misiones secundarias y ambientación sobresalientes.'),
    ((SELECT id FROM users WHERE username = 'maria'),
     (SELECT id FROM games WHERE igdb_id = 119133), 4.5,
     'Difícil pero muy gratificante. El diseño del mundo es espectacular.'),
    ((SELECT id FROM users WHERE username = 'maria'),
     (SELECT id FROM games WHERE igdb_id = 7346),   5.0,
     NULL),
    ((SELECT id FROM users WHERE username = 'carlos'),
     (SELECT id FROM games WHERE igdb_id = 1020),   3.0,
     'Muy divertido al principio, pero lo abandoné a mitad de la historia.');
