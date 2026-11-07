#!/usr/bin/env bash
set -e
# Carpeta de la BD (la que contiene init/ y scripts/), sea db/ o database/
DB_DIR="$(cd "$(dirname "$0")/.." && pwd)"
export PGCLIENTENCODING=UTF8
export PGPORT=5433
# Tareas de superusuario por socket (sin contraseña)
# WITH (FORCE) cierra las conexiones abiertas, por ejemplo si DBeaver está conectado
sudo -u postgres psql -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS gameboxd WITH (FORCE);"
sudo -u postgres psql -v ON_ERROR_STOP=1 -c "CREATE DATABASE gameboxd OWNER gameboxd_user ENCODING 'UTF8' TEMPLATE template0;"

# Esquema, seed y migraciones, en orden, como gameboxd_user
for f in "$DB_DIR"/init/*.sql "$DB_DIR"/migrations/*.sql; do
  [ -f "$f" ] || continue
  echo "-> $f"
  PGPASSWORD=gameboxd_pass psql -h localhost -U gameboxd_user -d gameboxd -v ON_ERROR_STOP=1 -f "$f"
done

echo "Base de datos gameboxd recreada."