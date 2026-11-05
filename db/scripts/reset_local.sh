#!/usr/bin/env bash
set -e
export PGCLIENTENCODING=UTF8
psql -h localhost -U postgres -c "DROP DATABASE IF EXISTS gameboxd;"
psql -h localhost -U postgres -c "CREATE DATABASE gameboxd OWNER gameboxd_user ENCODING 'UTF8' TEMPLATE template0;"
for f in database/init/*.sql database/migrations/*.sql; do
  [ -f "$f" ] && psql -h localhost -U gameboxd_user -d gameboxd -v ON_ERROR_STOP=1 -f "$f"
done
