# Tasks

## 1. Línea de base

- [ ] 1.0 En `dev` actualizado, correr `docker compose exec app npm test` y `docker compose exec app npm run test:seguridad`, y anotar acá los totales y los conteos de `tests/vitest/fixtures/approved-node-selections.json` (`functional`, `security`, `root`). Mostrar la salida antes de seguir.
  - Pendiente: la corrida completa se cortó; la línea de base la reemplaza la verificación final (4.3).

## 2. Test en rojo

- [x] 2.1 Crear `tests/seguridad-imagenes-ruta.test.ts` con CA-1 a CA-12. Usar el patrón de `tests/seguridad-csrf-admin-productos.test.ts`: sesiones en el `Map` `sesiones`, token en `X-CSRF-Token`, `Host` y `Origin` fijados a mano, archivos de `config.uploadsDir` comparados antes y después, y limpieza en `after` de usuarios y archivos creados.
- [x] 2.2 Agregar el archivo a `test:seguridad` en `package.json` y actualizar el fixture: `security` 16 → 17, `root` 44 → 45 (o lo que diga la 1.0 + 1).
  - Resultado: `security` 16 → 17 y `root` 44 → 45; `functional` 26 sin cambios.
- [x] 2.3 Correr `docker compose exec app npm run test:seguridad` y anotar qué CA fallan. Esperado: fallan CA-1 a CA-9 (404 en lugar de 201/400) y CA-12 (201 en lugar de 404); CA-10 y CA-11 pasan porque el CSRF y el rol corren antes de buscar la ruta. Si algo no coincide, parar y analizarlo.
  - Resultado: 193 tests, 183 pass, 10 fail. Fallan exactamente CA-1 a CA-9 (404 `Ruta no encontrada.`) y CA-12 (201); CA-10 y CA-11 en verde. Las otras 23 suites, en verde. Coincide con lo esperado.
- [x] 2.4 Commit `test: imagenes-ruta (rojo)`.
  - Resultado: `f67aa1a`.

## 3. Cambio de ruta (verde)

- [x] 3.1 En `src/routes/admin.routes.ts`, cambiar `router.post('/subir-archivo', ...)` por `router.post('/imagenes', ...)` y actualizar el comentario. Sin otros cambios en el handler.
  - Resultado: cambian la ruta y la línea del comentario; el handler, sin cambios.
- [x] 3.2 En `tests/seguridad.test.ts`, cambiar las dos URL `/api/admin/subir-archivo` (líneas 435 y 457) por `/api/admin/imagenes`. Es el cambio de ruta aprobado en esta spec, no un ajuste para que el test pase.
  - Resultado: cambian las dos URL; nada más en el archivo.
- [x] 3.3 Comprobar con `grep -rn "subir-archivo" src/ tests/` que solo queda `src/public/js/admin.js:438` (fuera de alcance).
  - Resultado: Quedan admin.js:438 (fuera de alcance) y las menciones de tests/seguridad-imagenes-ruta.test.ts (CA-12, que llama a la ruta vieja a propósito para comprobar el 404). No hay otros usos en src/ ni en tests/.
- [ ] 3.4 Commit `feat: imagenes-ruta (verde)`.

## 4. Verificación final

- [x] 4.1 `docker compose up -d --build --wait` (la imagen copia `src/`).
  - Resultado: rc=0; `origen_db` y `origen_app` en estado healthy.
- [x] 4.2 `docker compose exec app npm run test:seguridad`: CA-1 a CA-12 y el test de subida de `seguridad.test.ts`, en verde.
  - Resultado: 193 tests, 193 pass, 0 fail. CA-1 a CA-12 y "no se aceptan archivos ejecutables ni se escribe fuera de uploads", en verde.
- [x] 4.3 `docker compose exec app npm test`, `docker compose exec app npm run typecheck` y `docker compose exec app npm run check:security` (✔).
  - Resultado: `npm test` Node 298/298 y Vitest 27 archivos, 357/357 (incluye el CA-2 de infra-testing con el fixture en 17/45). `typecheck` rc=0. `check:security` ✔ 37/37 y 3 pendientes.
- [ ] 4.4 Anotar en el PR que la subida desde el panel da 404 hasta que entre el PR de CSRF del panel de Valentina, que cambia `src/public/js/admin.js`.
