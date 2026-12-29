# Tasks

## 1. Línea de base

- [x] 1.0 En `dev` actualizado, correr `docker compose exec app npm test` y `docker compose exec app npm run test:seguridad`, y anotar acá los totales y los conteos de `tests/vitest/fixtures/approved-node-selections.json` (`functional`, `security`, `root`). Mostrar la salida antes de seguir.
  - Andrés Aguayo, responsable del cambio, confirmó que la ejecución inicial completa se interrumpió y que el equipo aprobó expresamente sustituirla por la verificación final de 4.3 como excepción metodológica. Los resultados de 4.2 y 4.3 y los conteos de 2.2 conservan su alcance histórico.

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
- [x] 3.4 Commit `feat: imagenes-ruta (verde)`.
  - Verificado en `65d0081bf8fa25da7b126a9fb78caec5c7f09890`, de Andrés Aguayo, integrado por el PR #132 en `cea26ec`. El diff cambia la ruta y su comentario, conserva el cuerpo del handler y sustituye las dos URL en `tests/seguridad.test.ts`.

## 4. Verificación final

- [x] 4.1 `docker compose up -d --build --wait` (la imagen copia `src/`).
  - Resultado: rc=0; `origen_db` y `origen_app` en estado healthy.
- [x] 4.2 `docker compose exec app npm run test:seguridad`: CA-1 a CA-12 y el test de subida de `seguridad.test.ts`, en verde.
  - Resultado: 193 tests, 193 pass, 0 fail. CA-1 a CA-12 y "no se aceptan archivos ejecutables ni se escribe fuera de uploads", en verde.
- [x] 4.3 `docker compose exec app npm test`, `docker compose exec app npm run typecheck` y `docker compose exec app npm run check:security` (✔).
  - Resultado: `npm test` Node 298/298 y Vitest 27 archivos, 357/357 (incluye el CA-2 de infra-testing con el fixture en 17/45). `typecheck` rc=0. `check:security` ✔ 37/37 y 3 pendientes.
- [x] 4.4 Anotar en el PR que la subida desde el panel da 404 hasta que entre el PR de CSRF del panel de Valentina, que cambia `src/public/js/admin.js`.

### Cotejo documental para el cierre

La verificación de 4.3 acredita el `npm test` posterior a la implementación. La [acreditación integral de `43b1733`](../../../docs/base-testing.md#acreditación-integral-de-la-revisión-común) añade un verde posterior de 304/304 Node y 2172/2172 Vitest con salida 0. La batería de seguridad de esa revisión cerró con salida 0, incluido el complemento histórico cuyo [inventario aprobado](../../../scripts/testing/inventario-seguridad-aprobado.json) contiene `tests/seguridad-imagenes-ruta.test.ts`. Estas ejecuciones respaldan el marcado documental de 1.0 y 3.4 para la implementación existente.

En `cea26ec`, el backend ya había retirado la ruta vieja mientras el panel todavía la invocaba en `src/public/js/admin.js:438`. El CA-12 acredita el 404 cuando la petición a esa ruta supera los controles de CSRF y rol. Esto corrobora la incompatibilidad temporal prevista en la propuesta. La integración posterior de cliente GraphQL y del panel consta en los PR #162 y #168. `eec4727` agregó la prueba que vincula el panel con el transporte. En `origin/dev` (`c2ce79f`), `src/public/js/graphql.js:92` apunta a `/api/admin/imagenes` y `tests/vitest/frontend-admin-imagenes.dom.vitest.test.ts:890` comprueba esa URL. Las únicas referencias a `subir-archivo` en `src/` y `tests/` pertenecen a la prueba de la ruta retirada. [Evidencia del panel](../../../docs/cierre-frontend-integrante-d.md)

**4.4 completada.** Fabricio Maida confirmó que comprobó personalmente la anotación exigida sobre la incompatibilidad temporal en el [PR #132 original](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/132). La constancia de esa anotación procede de su confirmación humana.
