#!/usr/bin/env bash
# =====================================================================
# smoke-test.sh - Prueba de integración de TODO el sistema
# =====================================================================
# Recorre el flujo completo de un usuario pasando por el frontend (nginx)
# -> API Gateway -> microservicios -> PostgreSQL / IGDB.
#
#   ./scripts/smoke-test.sh                          (Docker: http://localhost:8080)
#   ./scripts/smoke-test.sh http://localhost:5173    (desarrollo local con Vite)
#
# Crea un usuario nuevo en cada ejecución, así que se puede repetir.
# Necesita: curl y python3.
# =====================================================================
set -u

BASE="${1:-http://localhost:8080}"
API="$BASE/api"
USERNAME="smoke_$(date +%s)"
PASSWORD="password123"
BODY="$(mktemp)"
trap 'rm -f "$BODY"' EXIT

PASSED=0
FAILED=0

green() { printf '\033[32m%s\033[0m\n' "$1"; }
red()   { printf '\033[31m%s\033[0m\n' "$1"; }

# request MÉTODO RUTA [JSON] -> deja el cuerpo en $BODY y el código HTTP en $STATUS
request() {
  local method="$1" path="$2" data="${3:-}"
  local args=(-s -o "$BODY" -w '%{http_code}' -X "$method" "$API$path")
  [ -n "${TOKEN:-}" ] && args+=(-H "Authorization: Bearer $TOKEN")
  [ -n "$data" ] && args+=(-H 'Content-Type: application/json' -d "$data")
  STATUS="$(curl "${args[@]}")"
}

# json 'expresión Python sobre d' -> extrae un valor del último cuerpo
json() {
  python3 -c "import json,sys; d=json.load(open('$BODY')); print($1)" 2>/dev/null
}

# check "descripción" código_esperado [condición_python]
check() {
  local name="$1" expected="$2" condition="${3:-}"
  local result="True"
  [ -n "$condition" ] && result="$(json "$condition")"
  if [ "$STATUS" = "$expected" ] && [ "$result" = "True" ]; then
    green "  ✔ $name"
    PASSED=$((PASSED + 1))
  else
    red "  ✘ $name (HTTP $STATUS, esperado $expected)"
    head -c 300 "$BODY"; echo
    FAILED=$((FAILED + 1))
  fi
}

echo "Probando GameBoxd en $BASE"
echo

echo "1. Infraestructura"
STATUS="$(curl -s -o "$BODY" -w '%{http_code}' "$BASE/")"
if [ "$STATUS" = "200" ] && grep -q 'id="app"' "$BODY"; then green "  ✔ El frontend responde"; PASSED=$((PASSED + 1)); else red "  ✘ El frontend no responde (HTTP $STATUS)"; FAILED=$((FAILED + 1)); fi
request GET /health
check "Gateway y microservicios activos" 200 "d['services'] == {'user_library': 'ok', 'game': 'ok'}"

echo "2. Autenticación"
request POST /auth/register "{\"username\":\"$USERNAME\",\"email\":\"$USERNAME@test.com\",\"password\":\"$PASSWORD\"}"
check "Registro" 201 "d['username'] == '$USERNAME' and 'password' not in d"
STATUS="$(curl -s -o "$BODY" -w '%{http_code}' -X POST "$API/auth/login" -d "username=$USERNAME&password=$PASSWORD")"
check "Login (formulario)" 200 "len(d['access_token']) > 20"
TOKEN="$(json "d['access_token']")"
request GET /users/me
check "Perfil con token" 200 "d['username'] == '$USERNAME'"
SAVED_TOKEN="$TOKEN"; TOKEN=""
request GET /library
check "Biblioteca sin token -> 401" 401 "d['error']['code'] == 'UNAUTHORIZED'"
TOKEN="$SAVED_TOKEN"

echo "3. Catálogo e IGDB"
request GET "/games/search?q=zelda"
check "Búsqueda en IGDB" 200 "len(d) > 0 and 'igdb_id' in d[0]"
IGDB_ID="$(json "d[0]['igdb_id']")"
TITLE="$(json "d[0]['title']")"
echo "     Juego de prueba: $TITLE (igdb_id $IGDB_ID)"

echo "4. Biblioteca (orquestación Gateway -> Game Service -> User & Library)"
request POST /library "{\"igdb_id\":$IGDB_ID,\"status\":\"PLAYING\"}"
check "Añadir con igdb_id (importa el juego)" 201 "d['game']['igdb_id'] == $IGDB_ID and d['started_at'] is not None"
ENTRY_ID="$(json "d['id']")"
GAME_ID="$(json "d['game']['id']")"
request POST /library "{\"igdb_id\":$IGDB_ID}"
check "Añadir dos veces -> 409" 409 "d['error']['code'] == 'CONFLICT'"
request PATCH "/library/$ENTRY_ID" '{"status":"COMPLETED","favourite":true}'
check "Completar y marcar favorito" 200 "d['status'] == 'COMPLETED' and d['favourite'] and d['completed_at'] is not None"

echo "5. Valoraciones"
request POST /ratings "{\"igdb_id\":$IGDB_ID,\"score\":7}"
check "Puntuación fuera de rango -> 422 con detalle" 422 "d['error']['code'] == 'VALIDATION_ERROR' and len(d['error']['details']) > 0"
request POST /ratings "{\"igdb_id\":$IGDB_ID,\"score\":4.5,\"review\":\"Prueba automática\"}"
check "Valorar" 201 "d['score'] == 4.5"
request GET "/games/$GAME_ID/ratings"
check "Reseñas públicas del juego" 200 "d['count'] >= 1"

echo "6. Estadísticas y recomendaciones"
request GET /stats/me
check "Estadísticas" 200 "d['total_games'] == 1 and d['by_status']['COMPLETED'] == 1 and d['average_score'] == 4.5"
request GET "/recommendations?refresh=1"
check "Recomendaciones" 200 "d['source'] in ('llm', 'basic', 'popular') and isinstance(d['recommendations'], list)"
echo "     Fuente: $(json "d['source']") · $(json "len(d['recommendations'])") juegos"

echo "7. Limpieza"
request DELETE "/library/$ENTRY_ID"
check "Quitar de la biblioteca" 204

echo
if [ "$FAILED" -eq 0 ]; then
  green "Todo correcto: $PASSED pruebas superadas."
else
  red "$FAILED pruebas fallidas, $PASSED superadas."
  exit 1
fi
