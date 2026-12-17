# Proposal

## Why

El panel necesita la facturación, las unidades por tipo, el producto más vendido y el ticket promedio por GraphQL. El esquema ya declara las cuatro operaciones, pero sin resolver responden `INTERNAL_SERVER_ERROR`. El REST las ofrece sin filtro de fecha y sin controlar la sesión ni el rol.

## What Changes

- `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio` responden por GraphQL, solo con rol ADMIN (dec. 13).
- Las cuatro aceptan `desde` y `hasta`, opcionales (dec. 27), con las mismas reglas que `reportePorOrigen` (dec. 46).
- `masVendido` tiene un desempate fijo: el producto de menor id. El REST usa la misma función, así que también lo aplica.
- Se agrega la dec. 53 a `decisiones.md`, con las reglas comunes de los reportes.
- Los criterios de aceptación son CA-1 a CA-13 en `specs/reportes/spec.md`.

Fuera de alcance:
- Cambiar el esquema GraphQL, la base o las dependencias.
- Cambiar `reportePorOrigen`, que ya está en la spec de `administracion`.
- Exigir sesión o rol en `/api/reportes`. Se resuelve al retirar el REST.
- Validar el tipo de los productos al guardarlos. Corresponde a las operaciones de productos.
- El panel, que está en `frontend-admin`.

## Capabilities

### New Capabilities
- `reportes`: facturación, unidades vendidas por tipo, producto más vendido y ticket promedio por GraphQL, con período opcional y solo para ADMIN.

### Modified Capabilities

Ninguna. La spec de `autorizacion` ya exige ADMIN en las cuatro operaciones, y la de `administracion` no cambia.

## Impact

- Código: `src/services/reportes.service.ts`, `src/graphql/resolvers/query.ts`, `src/graphql/resolvers/reporte.ts`, `src/graphql/resolvers/index.ts` y `src/graphql/tipoProducto.ts` (nuevo).
- Tests: dos suites nuevas, `tests/reportes-graphql.test.ts` en `test:node` y `tests/seguridad-reportes-graphql.test.ts` en `test:seguridad`.
- Referencia de suites: las dos se agregan a `tests/vitest/fixtures/approved-node-selections.json` en el mismo PR. Sin eso, CA-2 de `infra-testing` falla y `npm test` queda en rojo.
- REST: las rutas de `/api/reportes` no se modifican. Solo cambia qué producto devuelve `mas-vendido` si hay un empate.
- Coordinación: `catalogo-productos` necesita la misma traducción de `TipoProducto` (dec. 11) y puede reutilizar `src/graphql/tipoProducto.ts`.
- Toca validación, permisos y errores: se tiene que revisar en conjunto.
