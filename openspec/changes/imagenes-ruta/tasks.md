# Tasks

## 1. Línea de base

- [ ] 1.0 En `dev` actualizado, correr `docker compose exec app npm test` y `docker compose exec app npm run test:seguridad`, y anotar acá los totales y los conteos de `tests/vitest/fixtures/approved-node-selections.json` (`functional`, `security`, `root`). Mostrar la salida antes de seguir.

## 2. Test en rojo

- [ ] 2.1 Crear `tests/seguridad-imagenes-ruta.test.ts` con CA-1 a CA-12. Usar el patrón de `tests/seguridad-csrf-admin-productos.test.ts`: sesiones en el `Map` `sesiones`, token en `X-CSRF-Token`, `Host` y `Origin` fijados a mano, archivos de `config.uploadsDir` comparados antes y después, y limpieza en `after` de usuarios y archivos creados.
- [ ] 2.2 Agregar el archivo a `test:seguridad` en `package.json` y actualizar el fixture: `security` 16 → 17, `root` 44 → 45 (o lo que diga la 1.0 + 1).
- [ ] 2.3 Correr `docker compose exec app npm run test:seguridad` y anotar qué CA fallan. Esperado: fallan CA-1 a CA-9 (404 en lugar de 201/400) y CA-12 (201 en lugar de 404); CA-10 y CA-11 pasan porque el CSRF y el rol corren antes de buscar la ruta. Si algo no coincide, parar y analizarlo.
- [ ] 2.4 Commit `test: imagenes-ruta (rojo)`.

## 3. Cambio de ruta (verde)

- [ ] 3.1 En `src/routes/admin.routes.ts`, cambiar `router.post('/subir-archivo', ...)` por `router.post('/imagenes', ...)` y actualizar el comentario. Sin otros cambios en el handler.
- [ ] 3.2 En `tests/seguridad.test.ts`, cambiar las dos URL `/api/admin/subir-archivo` (líneas 435 y 457) por `/api/admin/imagenes`. Es el cambio de ruta aprobado en esta spec, no un ajuste para que el test pase.
- [ ] 3.3 Comprobar con `grep -rn "subir-archivo" src/ tests/` que solo queda `src/public/js/admin.js:438` (fuera de alcance).
- [ ] 3.4 Commit `feat: imagenes-ruta (verde)`.

## 4. Verificación final

- [ ] 4.1 `docker compose up -d --build --wait` (la imagen copia `src/`).
- [ ] 4.2 `docker compose exec app npm run test:seguridad`: CA-1 a CA-12 y el test de subida de `seguridad.test.ts`, en verde.
- [ ] 4.3 `docker compose exec app npm test`, `docker compose exec app npm run typecheck` y `docker compose exec app npm run check:security` (✔).
- [ ] 4.4 Anotar en el PR que la subida desde el panel da 404 hasta que entre el PR de CSRF del panel de Valentina, que cambia `src/public/js/admin.js`.
