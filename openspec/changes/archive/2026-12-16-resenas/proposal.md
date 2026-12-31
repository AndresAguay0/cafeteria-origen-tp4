# Proposal

## Why

Las reseñas del TP4 se leen, se publican y se borran por `/api/comentarios`. Ahí el autor lo escribe quien publica, no hace falta sesión y cualquiera puede borrar. La API GraphQL necesita las mismas operaciones con las reglas de la consigna: autor tomado de la sesión (dec. 21), texto de 1 a 500 caracteres (dec. 24), listado acotado (dec. 9, falla 28) y borrado solo para ADMIN.

## What Changes

- `resenas(limit: Int = 50): [Resena!]!`: pública. Devuelve las reseñas de la más nueva a la más vieja. `limit` va de 1 a 100; omitido o `null` vale 50. Fuera de rango: `BAD_USER_INPUT`.
- `crearResena(texto: String!, puntaje: Int!): Resena!`: exige sesión, con cualquier rol. Sin sesión: `UNAUTHENTICATED`.
  - El autor es el nombre del usuario de la sesión, o su username si no tiene nombre. No se puede enviar.
  - El texto tiene que tener al menos un carácter que no sea espacio y como máximo 500 en total, contando todo lo enviado, también los espacios de los extremos. Se cuenta en puntos de código Unicode. Si no cumple: `BAD_USER_INPUT`. Se guarda tal cual se envió (dec. 42).
  - Un texto con el carácter nulo (U+0000) se rechaza con `BAD_USER_INPUT`: PostgreSQL no lo puede guardar y, sin este control, la respuesta sería `INTERNAL_SERVER_ERROR`.
  - `puntaje` es un entero de 1 a 5.
- `eliminarResena(id: ID!): Boolean!`: solo ADMIN. Devuelve `true`. Sin sesión: `UNAUTHENTICATED`. Otro rol: `FORBIDDEN`. Id mal formado: `BAD_USER_INPUT`. Reseña inexistente: `NOT_FOUND`.
- En las dos mutaciones, la sesión y el rol se controlan antes de validar la entrada.
- Los criterios de aceptación son CA-1 a CA-25 en `specs/resenas/spec.md`.

Fuera de alcance:
- Cambiar `/api/comentarios`. Conserva sus reglas: texto de 3 a 1000 caracteres, recortado al guardar, y autor enviado por el cliente.
- Migrar el sitio y el panel (`frontend-resenas` y `frontend-admin`).
- Cambiar el esquema GraphQL o la base de datos.
- Editar reseñas, paginarlas o limitar cuántas publica un usuario.

## Capabilities

### New Capabilities
- `resenas`: consulta, publicación y eliminación de reseñas por GraphQL.

### Modified Capabilities
Ninguna.

## Impact

- Depende de `servidor-graphql`, `autorizacion-rol` y `sesion`, ya integrados en `dev`.
- Código nuevo: resolvers en `src/graphql/resolvers/query.ts` y `mutation.ts`, resolver de tipo `Resena` en `resena.ts` (registrado en `index.ts`) y funciones propias de GraphQL en `src/services/comentarios.service.ts`. Las funciones que usa el REST no se modifican.
- Reutiliza `requerirSesion` y `requerirRol` (`src/graphql/seguridad.ts`) y `validar` (`src/graphql/validacion.ts`).
- Tests nuevos, con `node:test`: `tests/resenas.test.ts` en `npm test` y `tests/seguridad-resenas-graphql.test.ts` en `test:seguridad`. Los dos se agregan a los scripts de `package.json`, que también va a modificar `infra-testing`.
- Sin dependencias nuevas.
- Toca validación, permisos y errores: se tiene que revisar en conjunto.

## Riesgos

- **El REST permite saltear las reglas nuevas.** Mientras `/api/comentarios` siga montado, se puede publicar sin sesión y con cualquier autor, y borrar sin sesión ni rol ADMIN. Este change no lo modifica. Cómo tratarlo queda pendiente de revisión del grupo (propuesta de dec. 41). Si el grupo decide cambiar el REST, se corrigen esta propuesta y CA-25.
- **Filas con nulos.** `autor`, `texto`, `calificacion` y `creado_en` admiten `NULL` en la base, y el esquema los declara obligatorios. Una sola fila con un nulo dentro del `limit` hace fallar toda la query `resenas` con `INTERNAL_SERVER_ERROR`. No se cambia la base; se anota en el PR.
