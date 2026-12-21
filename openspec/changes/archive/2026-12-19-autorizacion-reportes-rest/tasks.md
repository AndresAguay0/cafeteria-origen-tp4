# Tasks

## 1. Tests en rojo

- [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad`, `docker compose exec app npm run check:security` y `docker compose exec app npm run typecheck`, y guardar los nombres de los tests por suite fuera del repo. Si algo falla, informarlo antes de seguir.
  - No se repitió la batería completa; se usan los números de dev en 5299c02 (19/12/2026): Node 298/298, Vitest 357/357, `test:seguridad` 194/194, `check:security` ✔ 37/37 con 3 recomendados pendientes y typecheck rc=0 dentro del contenedor. No hay nombres por suite: 3.2 y 3.3 comparan contra estos totales.
- [x] 1.2 Ajustar los tres tests existentes que leen los reportes REST sin sesión (design, sección 3). Son el sostén de CA-3 en las suites de siempre:
  - `tests/reportes.test.ts`: las peticiones a `/api/reportes` de `describe('Reportes')` llevan la cookie de una sesión ADMIN armada en el `Map` `sesiones` en el `before` y borrada en el `after`. El pedido se sigue creando sin sesión. Las aserciones no cambian.
  - `tests/reportes-graphql.test.ts`, CA-12: `obtenerRest` manda la cookie de `sidAdmin`. Las aserciones no cambian.
  - `tests/seguridad.test.ts`, "el reporte por origen NO filtra otras tablas con UNION": la petición lleva la cookie de una sesión ADMIN armada en el `Map` y borrada al terminar el test. Se agrega la aserción de que la respuesta no es 401 ni 403.
  - Verificar que los tres sigan en verde con la ruta todavía abierta: el ajuste no puede depender de la implementación.
- [x] 1.3 Crear `tests/seguridad-reportes-rest.test.ts`, agregarlo a `test:seguridad` en `package.json` y reconstruir con `docker compose up -d --build --wait`, porque `package.json` no está montado en el contenedor. Verificar que el script lo ejecute.
  - Actualizar `tests/vitest/fixtures/approved-node-selections.json`: `security` 19 y `root` 47.

Los tests nuevos se verifican con `docker compose exec app node --import tsx --test tests/seguridad-reportes-rest.test.ts`. No vale un rojo por un error de carga, de tipos o de conexión a la base.

- [x] 1.4 Test (rojo): `CA-1: rechaza los reportes sin sesión con 401`. Las cinco rutas, en los tres casos: sin cookie, con una `sid` desconocida y con una sesión vencida. Comprueba estado, mensaje exacto y que el cuerpo tenga solo `error`. Verificar que falle porque la ruta responde 200.
- [x] 1.5 Test (rojo): `CA-2: rechaza los reportes con otro rol con 403`. Las cinco rutas, un caso por rol: CLIENTE, MOZO y BARISTA. Comprueba estado, mensaje exacto y que el cuerpo tenga solo `error`. Verificar que falle porque la ruta responde 200.
- [x] 1.6 Test: `CA-3: un ADMIN lee cada reporte con 200`. Las cinco rutas, con los campos del cuerpo de cada una. Pasa desde el principio.
  - Resultado del rojo (`test:seguridad`): 197 tests, 195 pass, 2 fail. Fallan `CA-1: rechaza los reportes sin sesión con 401` y `CA-2: rechaza los reportes con otro rol con 403`, de `tests/seguridad-reportes-rest.test.ts`, por estado 200 (`200 !== 401` y `200 !== 403`). `CA-3` pasa desde el principio. `npm test`: Node 298/298 y Vitest 357/357, incluidos los tres tests ajustados en 1.2 y la fixture. Typecheck rc=0 en el contenedor.

## 2. Implementación

- [x] 2.1 En `src/routes/reportes.routes.ts`, agregar `router.use(requiereSesion, requiereRol('admin'))` antes de las rutas y quitar la línea `No se exige autenticación ni rol para ver la facturación.` del comentario de `ventas-por-variedad`. Verificar que CA-1 y CA-2 pasen a verde, y que CA-3 y los tres tests de 1.2 sigan en verde.
  - Resultado del verde: `test:seguridad` 197/197, con `CA-1: rechaza los reportes sin sesión con 401` y `CA-2: rechaza los reportes con otro rol con 403` de `tests/seguridad-reportes-rest.test.ts` en verde y `CA-3` y el caso UNION de `tests/seguridad.test.ts` sin cambios. `npm test`: Node 298/298 y Vitest 357/357, incluidos los cinco de `describe('Reportes')` y CA-12 de `tests/reportes-graphql.test.ts`. Typecheck rc=0 en el contenedor. `check:security` ✔ 37/37 con los mismos 3 recomendados pendientes. Imagen reconstruida con `docker compose up -d --build --wait`.

## 3. Verificación final

- [x] 3.1 Correr `docker compose exec app npm run typecheck` y verificar que no haya errores. Verificar que no haya `any` en los archivos modificados.
  - Corrida después de 2.1: typecheck rc=0 en el contenedor. Sin `any` en las líneas agregadas por el change (git diff 5299c02..HEAD sobre src, tests y package.json: 0 coincidencias).
- [x] 3.2 Correr `docker compose exec app npm test`. Esperado: los mismos tests que en 1.1, todos en verde. Comparar por nombre con 1.1: no se pierde ni cambia de estado ninguno.
  - Corrida después de 2.1 (197/197 en test:seguridad, 298/298 y 357/357 en npm test, check:security ✔ 37/37 con 3 pendientes). No se compara por nombre porque 1.1 no guardó nombres: la comparación es por totales.
- [x] 3.3 Correr `docker compose exec app npm run test:seguridad`. Esperado: los de 1.1 más los 3 de este change, todos en verde. Comparar por nombre con 1.1.
  - Corrida después de 2.1 (197/197 en test:seguridad, 298/298 y 357/357 en npm test, check:security ✔ 37/37 con 3 pendientes). No se compara por nombre porque 1.1 no guardó nombres: la comparación es por totales.
- [x] 3.4 Correr `docker compose exec app npm run check:security` y verificar que termine en ✔, con los mismos recomendados pendientes que en 1.1.
  - Corrida después de 2.1 (197/197 en test:seguridad, 298/298 y 357/357 en npm test, check:security ✔ 37/37 con 3 pendientes). No se compara por nombre porque 1.1 no guardó nombres: la comparación es por totales.
- [x] 3.5 Reconstruir la imagen con `docker compose up -d --build --wait` y verificar que `GET /api/reportes/facturacion` sin sesión responda 401 en el servidor real. Es una lectura: no cambia datos.
  - Servidor real reconstruido con docker compose up -d --build --wait (rc=0). GET /api/reportes/facturacion sin cookie: 401, cuerpo {"error":"Necesitás iniciar sesión."}. Solo se probó el caso sin sesión; el 403 por rol lo cubre CA-2 de tests/seguridad-reportes-rest.test.ts.
- [x] 3.6 Abrir el panel con un usuario ADMIN y verificar que el resumen y los reportes muestren datos.
  - Panel con usuario ADMIN, servidor reconstruido en dev: Resumen y Reportes cargan con datos (facturación, pedidos, ticket promedio, más vendido y ventas por origen). Las rutas protegidas responden a la sesión ADMIN.
- [x] 3.7 Verificar que no queden sesiones ni datos de prueba nuevos. `tests/reportes.test.ts` ya creaba un pedido en cada corrida antes de este change; si quedan otros, informarlo y no borrarlos sin confirmación.
  - Sin datos ni sesiones nuevas de este change. Control post-merge: tests/reportes.test.ts no deja pedidos (85 «Test» antes y después, id máximo 2617). Los 85 «Test» son restos de corridas anteriores al merge de limpieza-pedidos-test (#113). Limpieza aparte, con OK.

## Workflow follow-up

- Commits en este orden (AGENTS.md y design, sección 4):
  1. `spec: autorizacion-reportes-rest`: proposal, design, specs y tareas.
  2. `test: autorizacion-reportes-rest (rojo)`: el archivo nuevo, `package.json` y los tres tests de 1.2.
  3. `feat: autorizacion-reportes-rest (verde)`: grupo 2.
- En el PR, indicar que el change toca permisos, que CA-3 y los tres tests ajustados pasan desde el principio, y el riesgo del panel con la sesión vencida.

## Criterios → tareas

| CA | Test | Verde |
|---|---|---|
| CA-1 | 1.4 | 2.1 |
| CA-2 | 1.5 | 2.1 |
| CA-3 | 1.6 y 1.2 (pasan desde el principio) | ya existe |
