# Límites de profundidad y costo

## Why

`/graphql` acepta hoy consultas de cualquier profundidad y costo. Una consulta cíclica (`pedido { mesa { pedidos { mesa { … } } } }`, falla 27) o una con listas grandes dentro de otras (falla 28) puede agotar la base con una sola petición. La consigna pide un límite de profundidad de 6 como máximo y un límite de costo por operación.

## What Changes

- Profundidad máxima de 6 por operación. Al superarla, la API responde `BAD_USER_INPUT` sin ejecutar nada.
- Costo máximo de 1000 por operación: 1 por campo y, en las listas con `limit`, 1 más `limit` por el costo de sus campos. Al superarlo, responde `TOO_MANY_REQUESTS` con HTTP 429, sin ejecutar nada.
- Mensaje fijo nuevo para el costo: "La consulta supera el costo permitido." (dec. 49).
- La introspección queda exenta de los dos límites. La dec. 38 sigue definiendo cuándo está activa.

Fuera de este change:

- Cambiar el esquema, el rango de `limit` (dec. 9) o el máximo de alias (dec. 36).
- Limitar la cantidad de peticiones por IP o el tamaño del cuerpo (falla 32).
- Cambiar las consultas previstas en `frontend-admin` y `frontend-barra`.

## Capabilities

### New Capabilities

- `limites-consulta`: profundidad máxima y costo máximo de las operaciones GraphQL, con sus errores y la exención de la introspección.

### Modified Capabilities

Ninguna.

## Impact

- Código: `src/graphql/maximaProfundidad.ts` y `src/graphql/maximoCosto.ts` (nuevos), `src/graphql/servidor.ts` y el `formatError` de `src/graphql/seguridad.ts`.
- Tests: `tests/seguridad-limites-consulta.test.ts` (nuevo), agregado a `test:seguridad` en `package.json` y a `tests/vitest/fixtures/approved-node-selections.json`.
- Decisiones: dec. 49. Se apoya en las dec. 9, 30, 31, 36, 37 y 38.
- Dependencias: ninguna nueva. El esquema no cambia.
- Otros changes: las consultas previstas del panel, la barra y el sitio pasan los dos límites (design, sección 5). Un listado de 100 productos con todos los campos cuesta 1201 y se rechaza.
- Toca validación y errores: indicarlo en el PR para revisión.
