# Proposal

## Why

El esquema (`src/graphql/schema.graphql`), `crearContexto` y `formatError` ya existen, pero `/graphql` no está montado y `@apollo/server` no está instalado. Sesión y el resto de las funcionalidades necesitan el endpoint. Las protecciones comunes a todas las operaciones se configuran una sola vez, en el servidor: CSRF (falla 8), errores sin datos internos (dec. 30, 31 y 34) y máximo de alias por operación (falla 26, dec. 36).

## What Changes

- Agregar la dependencia `@apollo/server` 4.
- Montar `/graphql` con `expressMiddleware` y `crearContexto`.
- `csrfPrevention` activa (el default de Apollo 4) (falla 8).
- Conectar el `formatError` de `src/graphql/seguridad.ts`, con las dec. 30, 31 y 34: `BAD_REQUEST` pasa a `BAD_USER_INPUT`.
- Regla de validación general con un máximo de 5 alias por operación (dec. 36), incluidos los alias dentro de fragmentos.
- Batching HTTP desactivado.
- Los criterios de aceptación se especifican como CA-1 a CA-16 en `specs/servidor-graphql/spec.md`.

Fuera de alcance:
- Los resolvers de cada funcionalidad.
- DataLoader y Zod.
- Sandbox e introspección (ver design.md).
- Migrar el panel (`public/`) a GraphQL.

## Capabilities

### New Capabilities
- `servidor-graphql`: endpoint `/graphql` con el contexto de sesión y las protecciones comunes (CSRF, errores sin datos internos, máximo de alias y batching desactivado).

### Modified Capabilities
Ninguna.

## Impact

- Dependencia nueva: `@apollo/server` 4.
- Código que cambia: `src/app.ts` y `src/graphql/seguridad.ts`.
- Código nuevo en `src/graphql/`.
- Reutiliza `crearContexto` (`src/graphql/contexto.ts`) y `formatError` (`src/graphql/seguridad.ts`).
- Tests nuevos:
  - `tests/servidor-graphql.test.ts`, en `npm test`: CA-1 a CA-4 y CA-8.
  - `tests/seguridad-graphql.test.ts`, en `test:seguridad`: CA-5 a CA-7 y CA-9 a CA-16.
- Verificar el comportamiento de CSRF de la dec. 34 en Node 22, dentro del contenedor.
- Toca validación, errores y el manejo de CSRF: se tiene que revisar en conjunto.
