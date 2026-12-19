# Tasks

## 1. Tests

- [x] 1.0 Línea de base: correr `docker compose exec app npm test` y `docker compose exec app npm run test:seguridad` en el estado actual, y anotar en este archivo los conteos reales de `tests/vitest/fixtures/approved-node-selections.json` (`functional`, `security` y `root`). Mostrar la salida antes de seguir con 1.1.
  - Base: `dev` en `1d4ddce`. La imagen de `app` tiene los mismos archivos que el repo (sha256 de `src/`, `tests/` y `package.json`).
  - `npm test`: Node 218 tests, 218 pass, 0 fail, 0 skipped (117,8 s). Vitest 25 archivos, 300 tests, 300 pass (130,7 s).
  - `npm run test:seguridad`: 160 tests, 160 pass, 0 fail, 0 skipped (102,8 s).
  - Fixture: `functional` 21, `security` 14, `root` 37.
- [ ] 1.1 Crear `tests/seguridad-csrf-admin-productos.test.ts` con CA-1 a CA-15 (sesiones en el `Map` `sesiones`, token en `X-CSRF-Token`, `Host` y `Origin` fijados a mano, `instantanea()` antes y después, limpieza en `after`).
- [ ] 1.2 Agregar el archivo a `test:seguridad` en `package.json`.
- [ ] 1.3 Actualizar `tests/vitest/fixtures/approved-node-selections.json` (`security` y `root`) según el orden de merge con `login-tiempo-uniforme`. Verificar los conteos reales antes de tocar el fixture.

## 2. Verificación en verde

- [ ] 2.1 `docker compose exec app npm run test:seguridad`: todos los CA en verde.
- [ ] 2.2 `docker compose exec app npm test` completo, `docker compose exec app npm run typecheck` y `docker compose exec app npm run check:security`. `check:security` tiene que terminar en ✔, con 37 críticos y 3 pendientes.

## 3. Verificación de que los tests detectan la falla

Los tests de este change nacen en verde por diseño: no hay implementación, porque prueban una protección que ya existe. Esta sección es la prueba de que detectan la falla si la protección se quita.

- [ ] 3.1 Quitar `router.use(proteccionCsrf)` de `src/routes/admin.routes.ts` (cambio local, no commiteado). Correr `docker compose up -d --build --wait`, porque la imagen copia `src/`, y después `docker compose exec app npm run test:seguridad`. Anotar la lista de CA que fallan realmente y compararla con la esperada:
  - fallan CA-1 a CA-3, CA-5 a CA-7, CA-9 a CA-11, CA-13 y CA-15;
  - CA-14 da 401 en lugar de 403;
  - CA-4, CA-8 y CA-12 siguen en verde.

  Si algo no coincide, parar y analizarlo.
- [ ] 3.2 Antes de revertir, correr `git status --short` y mostrar la salida. Si en `src/` hay algo además de `src/routes/admin.routes.ts`, no descartarlo. Revertir con `git checkout -- src/routes/admin.routes.ts` y volver a correr `git status --short` para confirmar que `src/` quedó limpio.
- [ ] 3.3 Correr `docker compose up -d --build --wait` y después `docker compose exec app npm run test:seguridad`. Confirmar que pasa en verde.
