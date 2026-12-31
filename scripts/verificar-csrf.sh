#!/usr/bin/env bash
# Verifica la dec. 34 (CSRF y batching de Apollo) en Node 22, dentro del
# contenedor. Los CA-5, CA-6, CA-7, CA-12 y CA-16 de test:seguridad cubren lo
# mismo. Se corre después de la tarea 4.2 de tasks.md y en la verificación
# final (tarea 5.5).
#
# Uso: bash scripts/verificar-csrf.sh   (con `docker compose up -d --build`)
set -u

URL="http://localhost:${APP_PORT:-8080}/graphql"
MUTACION='mutation { logout }'
fallas=0

echo "Node en el contenedor: $(docker compose exec -T app node -v)"
echo "@apollo/server: $(docker compose exec -T app npm ls @apollo/server --depth=0 | grep -o '@apollo/server@[0-9.]*')"
echo

# verificar <nombre> <estado esperado> <argumentos de curl...>
verificar() {
  local nombre="$1" esperado="$2"
  shift 2
  local cuerpo estado
  cuerpo="$(mktemp)"
  estado="$(curl -s -o "$cuerpo" -w '%{http_code}' "$@")"
  if [ "$estado" = "$esperado" ] \
    && grep -q '"code":"BAD_USER_INPUT"' "$cuerpo" \
    && grep -q '"message":"Los datos enviados no son válidos."' "$cuerpo" \
    && ! grep -q 'stacktrace' "$cuerpo"; then
    echo "✔ $nombre ($estado)"
  else
    echo "✘ $nombre: estado $estado, esperado $esperado"
    cat "$cuerpo"
    echo
    fallas=$((fallas + 1))
  fi
  rm -f "$cuerpo"
}

verificar "POST text/plain" 400 \
  -X POST "$URL" -H 'Content-Type: text/plain' \
  --data "{\"query\":\"$MUTACION\"}"

verificar "POST application/x-www-form-urlencoded" 400 \
  -X POST "$URL" -H 'Content-Type: application/x-www-form-urlencoded' \
  --data-urlencode "query=$MUTACION"

verificar "POST multipart/form-data" 400 \
  -X POST "$URL" -F "query=$MUTACION"

verificar "GET sin cabecera de preflight" 400 \
  -G "$URL" --data-urlencode "query=$MUTACION"

verificar "GET con cabecera de preflight (mutación solo por POST)" 405 \
  -G "$URL" -H 'apollo-require-preflight: true' \
  --data-urlencode "query=$MUTACION"

verificar "POST con un array de operaciones (batching)" 400 \
  -X POST "$URL" -H 'Content-Type: application/json' \
  --data '[{"query":"{ __typename }"},{"query":"{ __typename }"}]'

echo
if [ "$fallas" -eq 0 ]; then
  echo "✔ dec. 34 verificada en el contenedor"
else
  echo "✘ $fallas caso(s) no dan lo esperado: revisar la dec. 34 con el grupo antes de implementar"
  exit 1
fi
