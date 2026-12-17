# Tasks

No empezar el grupo 1 hasta que el PR con la dec. 53, `proposal.md`, la spec, `design.md` y este archivo esté aprobado e integrado en `dev`.

## 1. Tests en rojo

- [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad`, `docker compose exec app npm run check:security` y `docker compose exec app npm run typecheck`, y guardar los nombres de los tests por suite fuera del repo. Esperado: todo en verde. Si algo falla, informarlo y no seguir.
- [x] 1.2 Crear `tests/reportes-graphql.test.ts` y `tests/seguridad-reportes-graphql.test.ts`. Agregar el primero a `test:node` y el segundo a `test:seguridad` en `package.json`. En el mismo paso, agregarlos a `functional`, `security` y `root` en `tests/vitest/fixtures/approved-node-selections.json`. Reconstruir con `docker compose up -d --build --wait`, porque `package.json` no está montado en el contenedor. Verificar que cada script ejecute su archivo y que CA-2 de `infra-testing` siga en verde.

Los tests se verifican corriendo cada archivo directamente:
- `docker compose exec app node --import tsx --test tests/reportes-graphql.test.ts`
- `docker compose exec app node --import tsx --test tests/seguridad-reportes-graphql.test.ts`

Cada test tiene que fallar porque la operación no tiene resolver: las tres con `!` responden `INTERNAL_SERVER_ERROR`, y `masVendido`, que admite nulos, responde `null` sin error. No vale un rojo por un error de carga, de tipos o de conexión a la base.

### `tests/seguridad-reportes-graphql.test.ts`

- [x] 1.3 Test (rojo): `CA-1: rechaza los reportes sin sesión con UNAUTHENTICATED`. Los cuatro, con fechas válidas e inválidas. Verificar que falle.
- [x] 1.4 Test (rojo): `CA-2: rechaza los reportes con otro rol con FORBIDDEN`. Los mismos casos, con CLIENTE, MOZO y BARISTA. Verificar que falle.
- [x] 1.5 Test (rojo): `CA-13: rechaza fechas inválidas con BAD_USER_INPUT`. Los casos de la spec en `desde` y en `hasta`, y `desde` posterior a `hasta`, en los cuatro. Verificar que falle.

### `tests/reportes-graphql.test.ts`

- [x] 1.6 Test (rojo): `CA-3: facturacion devuelve la suma de los totales y la cantidad de pedidos`. Verificar que falle.
- [x] 1.7 Test (rojo): `CA-4: cantidadVendidaPorTipo suma las unidades por tipo`. Con los dos períodos de la spec. Verificar que falle.
- [x] 1.8 Test (rojo): `CA-5: masVendido devuelve el producto con más unidades`. Verificar que falle.
- [x] 1.9 Test (rojo): `CA-6: masVendido resuelve un empate con el menor id`. Verificar que falle.
- [x] 1.10 Test (rojo): `CA-7: ticketPromedio redondea al entero más cercano`. Con los dos períodos de la spec. Verificar que falle.
- [x] 1.11 Test (rojo): `CA-8: los pedidos cancelados suman en los cuatro reportes`. Verificar que falle.
- [x] 1.12 Test (rojo): `CA-9: un período sin pedidos devuelve ceros, lista vacía y null`. Verificar que falle.
- [x] 1.13 Test (rojo): `CA-10: el período incluye los dos días completos en hora de Argentina`. Cuatro pedidos en los bordes, con `-03:00` explícito y cantidades distintas, para saber cuáles cuentan. Verificar que falle.
- [x] 1.14 Test (rojo): `CA-11: los reportes aceptan un solo extremo`. Repite cada caso con `null` en el otro extremo. Verificar que falle.
- [x] 1.15 Test (rojo): `CA-12: sin filtros, los reportes coinciden con el REST, salvo el desempate de masVendido`. Verificar que falle.

## 2. Implementación

- [ ] 2.1 En `src/services/reportes.service.ts`, agregar el período opcional a las cuatro funciones, y el orden fijo a `masVendido` y `cantidadVendidaPorTipo`. No cambiar `reportePorOrigen` ni `ventasPorVariedad`. Verificar que `tests/reportes.test.ts` siga en verde.
- [ ] 2.2 Crear `src/graphql/tipoProducto.ts` con la traducción de la dec. 11.
- [ ] 2.3 En `src/graphql/resolvers/reporte.ts`, agregar los resolvers de `Facturacion`, `CantidadPorTipo` y `ProductoMasVendido`, y registrarlos en `index.ts`.
- [ ] 2.4 En `src/graphql/resolvers/query.ts`, sacar la validación del período a una parte común y agregar las cuatro queries. Verificar que CA-1 a CA-13 pasen, y que las dos suites de `administracion` sigan en verde.

## 3. Verificación final

- [ ] 3.1 Correr `docker compose exec app npm run typecheck` y verificar que no haya errores. Verificar que no haya `any` en los archivos nuevos o modificados.
- [ ] 3.2 Correr `docker compose exec app npm test`. Esperado: los tests de 1.1 más los 10 de este change, en verde, incluido CA-2 de `infra-testing`.
- [ ] 3.3 Correr `docker compose exec app npm run test:seguridad`. Esperado: los tests de 1.1 más los 3 de este change, en verde. Comparar por nombre: no se pierde ni cambia de estado ninguno.
- [ ] 3.4 Correr `docker compose exec app npm run check:security` y verificar que termine en ✔.
- [ ] 3.5 Reiniciar con `docker compose restart app` y verificar en el servidor real, sin sesión, que los cuatro reportes respondan `UNAUTHENTICATED` por GraphQL.
- [ ] 3.6 Verificar que no queden pedidos ni productos de prueba en la base. Si quedan, informarlo y no borrarlos sin confirmación.

## Workflow follow-up

- Commits en este orden (AGENTS.md):
  1. `spec: administracion-reportes`: dec. 53, proposal, spec, design y tareas.
  2. `test: administracion-reportes (rojo)`: las dos suites, `package.json` y `approved-node-selections.json`.
  3. `feat: administracion-reportes (verde)`: grupo 2.
- En el PR, indicar que el change toca validación, permisos y errores, que el desempate de `masVendido` también se aplica en el REST y que se actualizó la referencia de suites de `infra-testing`.
- Avisar a quien implemente `catalogo-productos` que puede reutilizar `src/graphql/tipoProducto.ts`.

## Criterios → tareas

| CA | Test | Verde |
|---|---|---|
| CA-1 | 1.3 | 2.4 |
| CA-2 | 1.4 | 2.4 |
| CA-3 | 1.6 | 2.1, 2.3 y 2.4 |
| CA-4 | 1.7 | 2.1 a 2.4 |
| CA-5 | 1.8 | 2.1 a 2.4 |
| CA-6 | 1.9 | 2.1 y 2.4 |
| CA-7 | 1.10 | 2.1 y 2.4 |
| CA-8 | 1.11 | 2.1 a 2.4 |
| CA-9 | 1.12 | 2.1 a 2.4 |
| CA-10 | 1.13 | 2.1 a 2.4 |
| CA-11 | 1.14 | 2.1 a 2.4 |
| CA-12 | 1.15 | 2.1 a 2.4 |
| CA-13 | 1.5 | 2.4 |
