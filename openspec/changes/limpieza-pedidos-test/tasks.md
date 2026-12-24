# Tasks

No empezar el grupo 1 hasta que el PR con `proposal.md`, la spec, `design.md` y este archivo esté aprobado e integrado.

## 1. Tests en rojo

- [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad`, `docker compose exec app npm run check:security` y `docker compose exec app npm run typecheck`, y guardar los nombres de los tests por suite en el scratchpad. Esperado: todo en verde. Si algo falla, informarlo y no seguir. Guardar también la foto de ids de `pedidos` y `pedido_items` (`SELECT id FROM pedidos ORDER BY id` y `SELECT id FROM pedido_items ORDER BY id`), que se usa en 1.6 y 3.5.
- [x] 1.2 Crear `tests/limpieza-pedidos-test.test.ts`. Agregarlo a `test:node` en `package.json`, y a `functional` y `root` en `tests/vitest/fixtures/approved-node-selections.json`, en orden alfabético. Antes, verificar que el fixture siga con 14, 14 y 30. Reconstruir con `docker compose up -d --build --wait`, verificar que el sha256 de `package.json` sea igual en el repo y en el contenedor, y que CA-2 de `infra-testing` siga en verde.

Se verifica corriendo el archivo directamente:
- `docker compose exec app node --import tsx --test tests/limpieza-pedidos-test.test.ts`

No vale un rojo por un error de carga, de tipos o de conexión a la base.

- [x] 1.3 Test (rojo): `CA-1: pedidos.test.ts no deja pedidos nuevos`. Verificar que falle porque quedan pedidos nuevos.
- [x] 1.4 Test (rojo): `CA-2: reportes.test.ts no deja pedidos nuevos`. Verificar que falle porque queda un pedido nuevo.
- [x] 1.5 Test: `CA-3: conserva un pedido previo con los mismos datos que uno de prueba`. Esperado: en verde desde el commit de tests, porque hoy no se borra nada (`design.md`, punto 6). Es una guarda contra una limpieza por cliente o mesa. Se explica en el PR.
- [x] 1.6 Listar los pedidos que dejaron las corridas de 1.3 y 1.4 comparando con la foto de 1.1, y mostrar sus ids, clientes y mesas. Pedir confirmación antes de borrar. Con la confirmación, borrarlos por id con una consulta parametrizada (`DELETE FROM pedidos WHERE id = ANY($1::int[])`). Sin ella, no borrar nada y dejarlo anotado.

## 2. Implementación

- [x] 2.1 En `tests/pedidos.test.ts`, agregar `after`, el arreglo `pedidosCreados`, el registro del id después de los cuatro `POST` que no se limpian hoy y el `after` del `describe` (`design.md`, puntos 1 a 3). Verificar que CA-1 pase.
- [x] 2.2 En `tests/reportes.test.ts`, lo mismo para el `POST` de `la facturación crece al crear un pedido`. Verificar que CA-2 pase.
- [x] 2.3 Revisión manual (`design.md`, puntos 1 y 2): en el diff de los dos archivos no cambia ninguna aserción ni ningún dato enviado, y ningún `assert` queda entre un `POST` y el registro de su id.

## 3. Verificación final

- [x] 3.1 Correr `docker compose exec app npm run typecheck` y verificar que no haya errores ni `any` en los archivos nuevos o modificados.
- [x] 3.2 Correr `docker compose exec app npm test`. Esperado: los tests de 1.1 más los 3 de este change, en verde, incluido CA-2 de `infra-testing`.
- [x] 3.3 Correr `docker compose exec app npm run test:seguridad`. Esperado: igual que en 1.1, comparando por nombre.
- [x] 3.4 Correr `docker compose exec app npm run check:security` y verificar que termine en ✔.
- [x] 3.5 Tomar la foto de ids de `pedidos` y `pedido_items` antes y después de un `npm test` completo. Esperado: `pedidos.test.ts`, `reportes.test.ts` y `limpieza-pedidos-test.test.ts` no suman filas. Si quedan pedidos de otras suites, informarlo (fuera de alcance) y no borrarlos sin confirmación.

## Workflow follow-up

- Commits en este orden (AGENTS.md):
  1. `spec: limpieza-pedidos-test`: proposal, spec, design y tareas.
  2. `test: limpieza-pedidos-test (rojo)`: el test nuevo, `package.json` y `approved-node-selections.json`.
  3. `feat: limpieza-pedidos-test (verde)`: grupo 2.
- En el PR, indicar:
  - que se modifican dos tests existentes solo para agregar el registro de ids y el `after`, sin cambiar aserciones;
  - que CA-3 está en verde desde el commit de tests, y por qué (`design.md`, punto 6);
  - que se actualizó la referencia de suites de `infra-testing`.
- No toca validación, permisos ni errores.

## Criterios → tareas

| CA | Test | Verde |
|---|---|---|
| CA-1 | 1.3 | 2.1 |
| CA-2 | 1.4 | 2.2 |
| CA-3 | 1.5 | Desde 1.5; se mantiene con 2.1 y 2.2 |

## Ajuste de delegación para la reserva exclusiva

- [x] Registrar el RED aislado de CA-1, CA-3 y CA-11 en el punto de delegación y comprobar que CA-2 conserva el recorrido completo de reportes.
- [x] Corregir la delegación histórica de pedidos y verificar GREEN con los cinco casos históricos, las aserciones de limpieza y propiedad y la cobertura reservada completa de CA-19 y CA-20, incluidos sus subcasos.

- RED (`7db00b4`). CA-1 y CA-3 fallaron por el hook reservado sin acreditación. CA-11 detectó que el padre aceptaba un hijo con cuatro casos históricos en verde. CA-2 pasó.
- GREEN aislado. Pasaron 108 regresiones de delegación, recorrido funcional local, participante reservado Node y limpieza reservada, además de `npm run typecheck` y `git diff --check`. La validación operativa queda fuera de esta ejecución.
