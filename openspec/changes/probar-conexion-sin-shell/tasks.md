# Tasks

## 1. Test

- [ ] 1.1 Crear `tests/seguridad-probar-conexion.test.ts` con el CA-1: sesión ADMIN en el `Map` `sesiones`, usuario con prefijo propio, `t.mock.method(childProcess, 'spawn')` sin reemplazar la implementación, petición GraphQL con `probarConexion(host: "127.0.0.1")` y limpieza en `after`.
- [ ] 1.2 Agregar el archivo a `test:seguridad` en `package.json` y actualizar el fixture: `security` 17 → 18 y `root` 45 → 46 (contar antes de editar; si cambió, sumar 1 al valor real).
- [ ] 1.3 Commit `test: probar-conexion-sin-shell`.

## 2. Verificación en verde

- [ ] 2.1 `docker compose up -d --build --wait`.
- [ ] 2.2 `docker compose exec app npm run test:seguridad`: el CA-1 y las demás suites, en verde.
- [ ] 2.3 `docker compose exec app npm test`, `docker compose exec app npm run typecheck` y `docker compose exec app npm run check:security` (✔).

## 3. Verificación de que el test detecta la falla

El test nace en verde por diseño: prueba una protección que ya existe. Esta sección prueba que falla si la protección se quita.

- [ ] 3.1 En `src/services/conexion.service.ts`, cambiar `{ shell: false }` por `{ shell: true }` (cambio local, no commiteado). Correr `docker compose up -d --build --wait` y `docker compose exec app npm run test:seguridad`. Esperado: falla solo el CA-1, por la opción `shell`. Si falla algo más, o el CA-1 sigue en verde, parar y analizarlo.
- [ ] 3.2 Antes de revertir, correr `git status --short` y mostrar la salida. Si en `src/` hay algo además de `src/services/conexion.service.ts`, no descartarlo. Revertir con `git checkout -- src/services/conexion.service.ts` y confirmar con `git diff -- src/` vacío.
- [ ] 3.3 `docker compose up -d --build --wait` y `docker compose exec app npm run test:seguridad`, en verde.
