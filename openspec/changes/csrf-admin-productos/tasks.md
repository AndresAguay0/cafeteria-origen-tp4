# Tasks

## 1. Tests

- [x] 1.0 Línea de base: correr `docker compose exec app npm test` y `docker compose exec app npm run test:seguridad` en el estado actual, y anotar en este archivo los conteos reales de `tests/vitest/fixtures/approved-node-selections.json` (`functional`, `security` y `root`). Mostrar la salida antes de seguir con 1.1.
  - Base: `dev` en `88ec132` (rehecha después del merge de `cola-barra`; la anterior era `1d4ddce`). La imagen de `app` tiene los mismos archivos que el repo (sha256 de `src/`, `tests/` y `package.json`, con `LC_ALL=C sort`).
  - `npm test`: Node 250 tests, 250 pass, 0 fail, 0 skipped (139,5 s). Vitest 25 archivos, 300 tests, 300 pass (132,8 s).
  - `npm run test:seguridad`: 160 tests, 160 pass, 0 fail, 0 skipped (83,9 s).
  - Fixture: `functional` 24, `security` 14, `root` 40.
- [x] 1.1 Crear `tests/seguridad-csrf-admin-productos.test.ts` con CA-1 a CA-15 (sesiones en el `Map` `sesiones`, token en `X-CSRF-Token`, `Host` y `Origin` fijados a mano, `instantanea()` antes y después, limpieza en `after`).
- [x] 1.2 Agregar el archivo a `test:seguridad` en `package.json`.
- [x] 1.3 Actualizar `security` y `root` en el fixture: `security` 14 → 15 y `root` 40 → 41 (valores de partida medidos en la 1.0, sumando H5). Cuando se implemente login-tiempo-uniforme, sumar también su caso a `security` y `root`.

## 2. Verificación en verde

- [x] 2.1 `docker compose exec app npm run test:seguridad`: todos los CA en verde.
- [x] 2.2 `docker compose exec app npm test` completo, `docker compose exec app npm run typecheck` y `docker compose exec app npm run check:security`. `check:security` tiene que mostrar ✔ con 37/37 y 3 pendientes.

## 3. Verificación de que los tests detectan la falla

Los tests de este change nacen en verde por diseño: no hay implementación, porque prueban una protección que ya existe. Esta sección es la prueba de que detectan la falla si la protección se quita.

- [x] 3.1 Quitar `router.use(proteccionCsrf)` de `src/routes/admin.routes.ts` (cambio local, no commiteado). Correr `docker compose up -d --build --wait`, porque la imagen copia `src/`, y después `docker compose exec app npm run test:seguridad`. Anotar la lista de CA que fallan realmente y compararla con la esperada:
  - fallan CA-1 a CA-3, CA-5 a CA-7, CA-9 a CA-11, CA-13 y CA-15;
  - CA-14 da 401 en lugar de 403;
  - CA-4, CA-8 y CA-12 siguen en verde.

  Si algo no coincide, parar y analizarlo.
  - Resultado: 175 tests, 163 pass, 12 fail. Fallan exactamente los 12 esperados (CA-1 a CA-3, CA-5 a CA-7, CA-9 a CA-11, CA-13 a CA-15); CA-14 recibe 401 `Necesitás iniciar sesión.` en POST, PUT y DELETE. CA-4, CA-8 y CA-12 en verde. Las otras 21 suites, en verde. Coincide con lo esperado.
- [x] 3.2 Antes de revertir, correr `git status --short` y mostrar la salida. Si en `src/` hay algo además de `src/routes/admin.routes.ts`, no descartarlo. Revertir con `git checkout -- src/routes/admin.routes.ts` y volver a correr `git status --short` para confirmar que `src/` quedó limpio.
  - Resultado: antes del revert, en `src/` solo estaba `src/routes/admin.routes.ts`. Después, `git diff -- src/` vacío y `router.use(proteccionCsrf)` presente una vez.
- [x] 3.3 Correr `docker compose up -d --build --wait` y después `docker compose exec app npm run test:seguridad`. Confirmar que pasa en verde.
  - Resultado: la imagen tiene el código restaurado; 175 tests, 175 pass, 0 fail, 0 skipped.
