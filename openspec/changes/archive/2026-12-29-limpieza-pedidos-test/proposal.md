# Proposal

## Why

`tests/pedidos.test.ts` y `tests/reportes.test.ts` crean pedidos con `POST /api/pedidos` y no los borran. En cada corrida quedan cuatro de `Pedidos` y uno de `Reportes`; CA-19 y CA-20 ya se limpian solos. Con cada `npm test` la base suma pedidos de prueba: inflan los reportes y los listados del panel, y la barra muestra pedidos que nadie hizo.

## What Changes

- Cada suite anota el `id` de cada pedido que crea, en cuanto la API lo devuelve y antes de cualquier aserción.
- Un `after` del `describe` borra esos pedidos con una consulta parametrizada (`DELETE FROM pedidos WHERE id = ANY($1::int[])`). Los ítems se borran por `ON DELETE CASCADE`.
- La limpieza va al final de la suite y no después de cada test, porque `GET /api/pedidos lista los pedidos de todas las mesas` depende de los pedidos que crean los tests anteriores.
- En los tests existentes solo se agregan el registro de ids y el `after`. No cambia ninguna aserción ni ningún dato enviado.
- CA-1 a CA-3 conservan las comprobaciones de limpieza y propiedad. CA-11 exige la cobertura conjunta del recorrido histórico y el reservado.

Fuera de alcance:
- Borrar los pedidos de prueba que ya se acumularon en la base. Para eso están `docker compose down -v` o el reset de `base-testing` (dec. 56).
- Otras suites que crean pedidos: `crear-pedido.test.ts` y la batería de seguridad.
- Cambiar código de `src/`, el esquema, la base o las dependencias.

## Capabilities

### New Capabilities
- `limpieza-pedidos-test`: las suites funcionales de pedidos y reportes dejan las tablas de pedidos como las encontraron.

### Modified Capabilities

Ninguna.

## Impact

- Tests existentes: `tests/pedidos.test.ts` y `tests/reportes.test.ts`. Solo se agregan el registro de ids y el `after` (ver `design.md`, punto 1).
- Test nuevo: `tests/limpieza-pedidos-test.test.ts`, en `test:node`. Delega los cinco casos históricos de pedidos y la suite completa de reportes a procesos hijos para comparar las filas de antes y de después. La batería ejecuta CA-19 y CA-20 y sus subcasos mediante la reserva exclusiva, con sus propias comprobaciones de restitución.
- Referencia de suites: el test nuevo se agrega a `tests/vitest/fixtures/approved-node-selections.json` en el mismo PR. `functional` pasa de 14 a 15 y `root` de 30 a 31; `security` no cambia.
- No toca validación, permisos ni errores de la API.
