# Tasks

## 1. Preparación

- [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`, y anotar en el PR qué pasa y qué falla antes de este change.
- [x] 1.2 Verificar que `graphql` 16 esté instalado en el contenedor: `docker compose exec app node -e "console.log(require('graphql/package.json').version)"` imprime 16.x.
- [x] 1.3 Crear `tests/autorizacion.test.ts` vacío, sin importar `tests/helpers.ts` (design, decisión 6), y agregarlo al script `npm test` en `package.json`. Los tests de este archivo se nombran con el formato `Requisito <nombre exacto del requisito en spec.md>: <comportamiento>`. Verificar que `docker compose exec app npm test` lo ejecute.

## 2. Contexto de la sesión

- [x] 2.1 Test (rojo): `Requisito Operaciones públicas: el contexto tiene usuario null sin sesión` y `Requisito Operaciones con sesión y cualquier rol: el contexto tiene el usuario de la sesión`. La sesión se arma en el `Map` `sesiones` de `src/middleware/sesion.ts`, sin base de datos. Verificar que fallen con `npm test`.
- [x] 2.2 Implementar `src/graphql/contexto.ts` con `obtenerSesion(req)` (design, decisión 1). Verificar que los tests de 2.1 pasen.

## 3. Funciones de autorización

- [x] 3.1 Test (rojo): `Requisito Operaciones con sesión y cualquier rol: requerirSesion lanza UNAUTHENTICATED sin sesión` (mensaje "Necesitás iniciar sesión.") y `Requisito Operaciones con sesión y cualquier rol: requerirSesion devuelve el usuario con sesión`. Verificar que fallen.
- [x] 3.2 Implementar `requerirSesion` en `src/graphql/seguridad.ts` (design, decisiones 2 y 4). Verificar que los tests de 3.1 pasen.
- [x] 3.3 Test (rojo), con mensaje "No tenés permisos para esta operación." en los casos `FORBIDDEN`:
  - `Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza UNAUTHENTICATED sin sesión`
  - `Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE`
  - `Requisito Listado de pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol devuelve el usuario con MOZO`
  - `Requisito Cambio de estado de pedidos restringido a BARISTA y ADMIN: requerirRol lanza FORBIDDEN con MOZO`
  - `Requisito Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN: requerirRol lanza FORBIDDEN con CLIENTE`
  - `Requisito Operaciones exclusivas de ADMIN: requerirRol lanza FORBIDDEN con BARISTA`
  - `Requisito Operaciones exclusivas de ADMIN: requerirRol devuelve el usuario con ADMIN`
  - `Requisito Operaciones exclusivas de ADMIN: requerirRol acepta el rol en mayúsculas del enum GraphQL`

  Verificar que fallen.
- [x] 3.4 Implementar `requerirRol` en `src/graphql/seguridad.ts` (design, decisiones 2 y 4). Verificar que los tests de 3.3 pasen.
- [x] 3.5 Test (rojo):
  - `Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve false sin sesión`
  - `Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve false con CLIENTE`
  - `Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol devuelve true con BARISTA, MOZO y ADMIN`
  - `Requisito Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN: tieneRol no lanza errores`

  Verificar que fallen.
- [x] 3.6 Implementar `tieneRol` en `src/graphql/seguridad.ts` (design, decisión 2). Verificar que los tests de 3.5 pasen.

## 4. formatError

- [x] 4.1 Test (rojo), según las decisiones 30 y 31 (design, secciones 4 y 5):
  - `Decisión 31: formatError convierte GRAPHQL_VALIDATION_FAILED en BAD_USER_INPUT` (mensaje "Los datos enviados no son válidos.")
  - `Decisión 30: formatError usa el mensaje fijo de cada código esperado` (`UNAUTHENTICATED`, `FORBIDDEN`, `BAD_USER_INPUT`, `NOT_FOUND`, `TOO_MANY_REQUESTS`, con los textos de la sección 4)
  - `Decisión 31: formatError convierte un error sin código esperado en INTERNAL_SERVER_ERROR` (mensaje "Error interno.")
  - `Decisión 31: formatError no incluye stacktrace, texto de SQL ni el valor de la entrada`

  Verificar que fallen.
- [x] 4.2 Implementar `formatError` en `src/graphql/seguridad.ts` (design, sección 5), registrando el detalle de los errores internos solo en el log del servidor. Verificar que los tests de 4.1 pasen.

## 5. Verificación final

- [x] 5.1 Correr `docker compose exec app npm run typecheck` y verificar que termine sin errores y sin `any`.
- [x] 5.2 Correr `docker compose exec app npm test` y verificar que todo quede en verde, incluido `tests/autorizacion.test.ts`.
- [x] 5.3 Correr `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`, y verificar que los resultados no empeoren respecto de la línea de base de 1.1.

## Workflow follow-up

- Commits en este orden: `spec: autorizacion-rol` (artefactos de OpenSpec), `test: autorizacion-rol (rojo)` (grupos 2 a 4, tests), `feat: autorizacion-rol (verde)` (grupos 2 a 4, implementación) y `refactor:` si hace falta.
- Antes del commit `spec:`, commitear `decisiones.md` (filas 30 y 31) con `docs: decisiones 30 y 31 (mensajes de error y formatError)`.
- En el resumen del PR, indicar que el change toca permisos y errores, para revisión.
- Pendiente para el área E: verificar el requisito de lista vacía de `pedidos` con una base de test separada.
- Los tests de punta a punta (CA-1 a CA-23) se escriben en el change de cada resolver.
- Archivar el change cuando la revisión esté completa.
