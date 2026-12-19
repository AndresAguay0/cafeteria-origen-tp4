# Tasks

## 1. Test

- [x] 1.1 Crear `tests/seguridad-probar-conexion.test.ts` con el CA-1: sesión ADMIN en el `Map` `sesiones`, usuario con prefijo propio, `t.mock.method(childProcess, 'spawn')` sin reemplazar la implementación, petición GraphQL con `probarConexion(host: "127.0.0.1")` y limpieza en `after`.
- [x] 1.2 Agregar el archivo a `test:seguridad` en `package.json` y actualizar el fixture: `security` 17 → 18 y `root` 45 → 46 (contar antes de editar; si cambió, sumar 1 al valor real).
  - Resultado: `security` 17 → 18 y `root` 45 → 46 (contados en `e8a6ea2`); `functional` 26 sin cambios.
- [x] 1.3 Commit `test: probar-conexion-sin-shell`.
  - Resultado: `9395365`.

## 2. Verificación en verde

- [x] 2.1 `docker compose up -d --build --wait`.
  - Resultado: rc=0; `origen_db` y `origen_app` en estado healthy (base `9395365`).
- [x] 2.2 `docker compose exec app npm run test:seguridad`: el CA-1 y las demás suites, en verde.
  - Resultado: 194 tests, 194 pass, 0 fail (193 anteriores + el CA-1). "CA-1: spawn se llama sin shell con un host válido", en verde.
- [x] 2.3 `docker compose exec app npm test`, `docker compose exec app npm run typecheck` y `docker compose exec app npm run check:security` (✔).
  - Resultado: `npm test` Node 298/298 y Vitest 27 archivos, 357/357 (incluye el CA-2 de infra-testing con el fixture en 18/46). `typecheck` rc=0. `check:security` ✔ 37/37 y 3 pendientes.

## 3. Verificación de que el test detecta la falla

El test nace en verde por diseño: prueba una protección que ya existe. Esta sección prueba que falla si la protección se quita.

- [ ] 3.1 En `src/services/conexion.service.ts`, cambiar `{ shell: false }` por `{ shell: true }` (cambio local, no commiteado). Correr `docker compose up -d --build --wait` y `docker compose exec app npm run test:seguridad`. Esperado: falla solo el CA-1, por la opción `shell`. Si falla algo más, o el CA-1 sigue en verde, parar y analizarlo.
- [ ] 3.2 Antes de revertir, correr `git status --short` y mostrar la salida. Si en `src/` hay algo además de `src/services/conexion.service.ts`, no descartarlo. Revertir con `git checkout -- src/services/conexion.service.ts` y confirmar con `git diff -- src/` vacío.
- [ ] 3.3 `docker compose up -d --build --wait` y `docker compose exec app npm run test:seguridad`, en verde.
