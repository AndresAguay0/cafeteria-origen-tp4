#!/usr/bin/env bash
# Verifica la dec. 38 (introspección por entorno, falla 25) y reemplaza la
# verificación manual de la tarea 4.5 de tasks.md. En cada caso arranca un
# proceso nuevo del servidor dentro del contenedor, en otro puerto y con el
# NODE_ENV del caso, le manda una consulta a __schema y lo apaga. El servidor
# que ya está corriendo en el contenedor no se toca.
#
# Uso: bash scripts/verificar-introspeccion.sh   (con `docker compose up -d`)
set -u

PUERTO="${PUERTO_VERIFICACION:-3101}"
CONSULTA='{ __schema { queryType { name } } }'
fallas=0

echo "Node en el contenedor: $(docker compose exec -T app node -v)"
echo "Puerto de verificación (dentro del contenedor): $PUERTO"
echo

# consultar <NODE_ENV>: imprime "<estado HTTP> <cuerpo>" en una sola línea.
# El script de Node llega por stdin, así que no hay comillas anidadas.
consultar() {
  docker compose exec -T -e NODE_ENV="$1" -e PORT="$PUERTO" -e CONSULTA="$CONSULTA" app sh -c '
    node --import tsx src/server.ts < /dev/null > /tmp/verificar-introspeccion.log 2>&1 &
    pid=$!
    node -
    estado=$?
    kill "$pid" 2> /dev/null
    wait "$pid" 2> /dev/null
    if [ "$estado" -ne 0 ]; then cat /tmp/verificar-introspeccion.log; fi
    exit "$estado"
  ' <<'JS'
const url = `http://localhost:${process.env.PORT}/graphql`;
const esperar = (ms) => new Promise((listo) => setTimeout(listo, ms));
(async () => {
  // Hasta 30 s para que el proceso nuevo empiece a escuchar.
  for (let intento = 0; intento < 60; intento++) {
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: process.env.CONSULTA }),
      });
      console.log(r.status, await r.text());
      return;
    } catch {
      await esperar(500);
    }
  }
  console.error(`el servidor no respondió en ${url}`);
  process.exit(1);
})();
JS
}

# informar <nombre> <ok 0/1> <salida>
informar() {
  if [ "$2" -eq 0 ]; then
    echo "✔ $1"
  else
    echo "✘ $1"
    fallas=$((fallas + 1))
  fi
  echo "  $3"
}

# --- production: la introspección tiene que estar apagada ---
salida="$(consultar production)"
estado="${salida%% *}"
ok=1
if [ "$estado" = "400" ] \
  && grep -q '"code":"BAD_USER_INPUT"' <<< "$salida" \
  && grep -q '"message":"Los datos enviados no son válidos."' <<< "$salida" \
  && ! grep -q 'queryType' <<< "$salida" \
  && ! grep -q 'stacktrace' <<< "$salida"; then
  ok=0
fi
informar "NODE_ENV=production: __schema rechazado con BAD_USER_INPUT" "$ok" "$salida"

# --- development: la introspección tiene que responder ---
salida="$(consultar development)"
estado="${salida%% *}"
ok=1
if [ "$estado" = "200" ] \
  && grep -q '"queryType":{"name":"Query"}' <<< "$salida" \
  && ! grep -q '"errors"' <<< "$salida"; then
  ok=0
fi
informar "NODE_ENV=development: __schema devuelve queryType" "$ok" "$salida"

echo
if [ "$fallas" -eq 0 ]; then
  echo "✔ dec. 38 verificada en el contenedor"
else
  echo "✘ $fallas caso(s) no dan lo esperado: revisar la dec. 38 y la tarea 4.5"
  exit 1
fi
