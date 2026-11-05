-- Ejecutar como superusuario: psql -h localhost -U postgres -f database/scripts/create_db.sql
CREATE ROLE gameboxd_user WITH LOGIN PASSWORD 'gameboxd_pass';
CREATE DATABASE gameboxd      OWNER gameboxd_user ENCODING 'UTF8' TEMPLATE template0;
CREATE DATABASE gameboxd_test OWNER gameboxd_user ENCODING 'UTF8' TEMPLATE template0;
