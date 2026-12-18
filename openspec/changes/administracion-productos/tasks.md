# Tasks

No empezar el grupo 1 hasta que el PR con la dec. 55, `proposal.md`, la spec, `design.md` y este archivo esté aprobado e integrado en `dev`.

## 1. Tests en rojo

- [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad`, `docker compose exec app npm run check:security` y `docker compose exec app npm run typecheck`, y guardar los nombres de los tests por suite dentro de `/tmp`, para que no se pierdan. Esperado: todo en verde. Si algo falla, informarlo y no seguir. Hecha: línea de base v3 con el contenedor reconstruido; Node 172, Vitest 300 tests en 25 archivos (297 pass y 3 fallos esperados de CA-2 de infra-testing, por el archivo nuevo de seguridad todavía fuera del fixture), seguridad 134, check:security 37/37, typecheck 0. Los 3 fallos de CA-2 pasaron a verde al actualizar el fixture en la 1.2.
- [x] 1.2 Crear `tests/administracion-productos.test.ts` y `tests/seguridad-administracion-productos.test.ts`. Agregar el primero a `test:node` y el segundo a `test:seguridad` en `package.json`, y los dos a `functional`, `security` y `root` en `tests/vitest/fixtures/approved-node-selections.json`, en orden alfabético. Antes, verificar que el fixture siga con 13, 13 y 28. Reconstruir con `docker compose up -d --build --wait`, verificar que el sha256 de `package.json` sea igual en el repo y en el contenedor, y que CA-2 de `infra-testing` siga en verde.

Los tests se verifican corriendo cada archivo directamente:
- `docker compose exec app node --import tsx --test tests/administracion-productos.test.ts`
- `docker compose exec app node --import tsx --test tests/seguridad-administracion-productos.test.ts`

Cada test de GraphQL tiene que fallar porque la mutación no tiene resolver y responde `INTERNAL_SERVER_ERROR`. Los del REST, CA-22 a CA-24, tienen que fallar porque hoy el `PUT` pisa los campos omitidos, las rutas aceptan datos fuera de regla y un nombre repetido con otras mayúsculas se acepta. No vale un rojo por un error de carga, de tipos o de conexión a la base.

### `tests/seguridad-administracion-productos.test.ts`

- [x] 1.3 Test (rojo): `CA-1: rechaza las tres mutaciones sin sesión con UNAUTHENTICATED`. Verificar que falle.
- [x] 1.4 Test (rojo): `CA-2: rechaza las tres mutaciones con otro rol con FORBIDDEN`. Verificar que falle.
- [x] 1.5 Test (rojo): `CA-5: crearProducto rechaza datos que no cumplen las reglas con BAD_USER_INPUT`. Verificar que falle.
- [x] 1.6 Test (rojo): `CA-6: crearProducto rechaza un nombre repetido con BAD_USER_INPUT`. Verificar que falle.
- [x] 1.7 Test (rojo): `CA-7: el nombre repetido se compara sin distinguir mayúsculas`. Verificar que falle.
- [x] 1.8 Test (rojo): `CA-9: actualizarProducto rechaza un nombre vacío o null con BAD_USER_INPUT`. Verificar que falle.
- [x] 1.9 Test (rojo): `CA-10: actualizarProducto rechaza precios, gramos y variedad fuera de regla con BAD_USER_INPUT`. Verificar que falle.
- [x] 1.10 Test (rojo): `CA-11: actualizarProducto rechaza null en los campos obligatorios con BAD_USER_INPUT`. Verificar que falle.
- [x] 1.11 Test (rojo): `CA-13: actualizarProducto rechaza un nombre repetido con BAD_USER_INPUT`. Verificar que falle.
- [x] 1.12 Test (rojo): `CA-14: actualizarProducto rechaza un input vacío con BAD_USER_INPUT`. Verificar que falle.
- [x] 1.13 Test (rojo): `CA-15: actualizarProducto rechaza un producto inexistente con NOT_FOUND`. Verificar que falle.
- [x] 1.14 Test (rojo): `CA-19: eliminarProducto rechaza un producto inexistente con NOT_FOUND`. Verificar que falle.
- [x] 1.15 Test (rojo): `CA-20: rechaza un id mal formado con BAD_USER_INPUT`. Verificar que falle.
- [x] 1.16 Test (rojo): `CA-23: POST y PUT de /api/admin/productos rechazan datos fuera de regla con 400`. Verificar que falle.
- [x] 1.17 Test (rojo): `CA-24: POST y PUT de /api/admin/productos rechazan un nombre repetido con 409`. Verificar que falle.

### `tests/administracion-productos.test.ts`

- [x] 1.18 Test (rojo): `CA-3: crearProducto crea un producto que aparece en el listado`. Verificar que falle.
- [x] 1.19 Test (rojo): `CA-4: el nombre se guarda recortado`. Verificar que falle.
- [x] 1.20 Test (rojo): `CA-8: actualizarProducto cambia solo los campos enviados`. Verificar que falle.
- [x] 1.21 Test (rojo): `CA-12: actualizarProducto guarda null en los campos opcionales`. Verificar que falle.
- [x] 1.22 Test (rojo): `CA-16: actualizarProducto reactiva un producto dado de baja`. Verificar que falle.
- [x] 1.23 Test (rojo): `CA-17: eliminarProducto da de baja el producto`. Verificar que falle.
- [x] 1.24 Test (rojo): `CA-18: eliminarProducto sobre un producto inactivo devuelve true`. Verificar que falle.
- [x] 1.25 Test (rojo): `CA-21: un pedido con un producto dado de baja se sigue consultando por GET /api/pedidos/:id`. Verificar que falle.
- [x] 1.26 Test (rojo): `CA-22: PUT /api/admin/productos/:id no pisa los campos omitidos`. Verificar que falle.

## 2. Implementación

- [ ] 2.1 En `src/services/errores.ts`, agregar `ErrorConflicto` (`status` 409), y en `src/graphql/validacion.ts`, que `traducirDatosInvalidos` también lo traduzca a `BAD_USER_INPUT`. Verificar con `typecheck` y que la suite de `administracion-usuarios` siga en verde.
- [ ] 2.2 En `src/services/catalogo.service.ts`, agregar la función interna con las reglas de la dec. 55 y el control del nombre repetido, y aplicarlos en `crear`, que además guarda `activo`. Verificar con `typecheck`.
- [ ] 2.3 En `actualizar`, aplicar la lista fija de columnas, la edición parcial, las reglas, "sin cambios", el control del nombre repetido sin contar el propio id y la traducción del `23505`. Verificar que CA-22 a CA-24 pasen.
- [ ] 2.4 En `src/graphql/resolvers/producto.ts`, agregar el helper que agrega `precio` y llama a `productoAGraphQL`.
- [ ] 2.5 En `src/graphql/resolvers/mutation.ts`, agregar los tres resolvers. Verificar que CA-1 a CA-24 pasen, y que las suites de `catalogo-graphql`, `administracion`, `administracion-usuarios`, `autorizacion` y `crear-pedido` sigan en verde.

## 3. Verificación final

- [ ] 3.1 Correr `docker compose exec app npm run typecheck` y verificar que no haya errores. Verificar que no haya `any` en los archivos nuevos o modificados.
- [ ] 3.2 Correr `docker compose exec app npm test`. Esperado: los tests de 1.1 más los 9 de este change, en verde, incluido CA-2 de `infra-testing`.
- [ ] 3.3 Correr `docker compose exec app npm run test:seguridad`. Esperado: los tests de 1.1 más los 15 de este change, en verde. Comparar por nombre con la lista de 1.1: no se pierde ni cambia de estado ninguno.
- [ ] 3.4 Correr `docker compose exec app npm run check:security` y verificar que termine en ✔.
- [ ] 3.5 Reiniciar con `docker compose restart app` y verificar en el servidor real, sin sesión, que las tres mutaciones respondan `UNAUTHENTICATED` por GraphQL, sin cambiar ningún producto.
- [ ] 3.6 Verificar que no queden productos `sec_prod_*`, usuarios `sec_usr_*`, pedidos de prueba ni sesiones de prueba. Si quedan, informarlo y no borrarlos sin confirmación.

## Workflow follow-up

- Commits en este orden (AGENTS.md):
  1. `spec: administracion-productos`: dec. 55, proposal, spec, design y tareas.
  2. `test: administracion-productos (rojo)`: las dos suites, `package.json` y `approved-node-selections.json`.
  3. `feat: administracion-productos (verde)`: grupo 2.
- En el PR, indicar que el change toca validación, permisos y errores. También que cambia respuestas del REST: edición parcial, 400 con datos fuera de regla y 409 con un nombre repetido, también en el `PUT`. Y que se actualizó la referencia de suites de `infra-testing`.
- Avisar a quien lleva `frontend-admin` sobre las reglas de nombre, precio, gramos y variedad, y sobre el nombre único sin distinguir mayúsculas.

## Criterios → tareas

| CA | Test | Verde |
|---|---|---|
| CA-1 | 1.3 | 2.5 |
| CA-2 | 1.4 | 2.5 |
| CA-3 | 1.18 | 2.2, 2.4 y 2.5 |
| CA-4 | 1.19 | 2.2, 2.3 y 2.5 |
| CA-5 | 1.5 | 2.2 y 2.5 |
| CA-6 | 1.6 | 2.1, 2.2 y 2.5 |
| CA-7 | 1.7 | 2.1 a 2.3 y 2.5 |
| CA-8 | 1.20 | 2.3 y 2.5 |
| CA-9 | 1.8 | 2.3 y 2.5 |
| CA-10 | 1.9 | 2.3 y 2.5 |
| CA-11 | 1.10 | 2.5 |
| CA-12 | 1.21 | 2.3 y 2.5 |
| CA-13 | 1.11 | 2.1, 2.3 y 2.5 |
| CA-14 | 1.12 | 2.3 y 2.5 |
| CA-15 | 1.13 | 2.3 y 2.5 |
| CA-16 | 1.22 | 2.3 y 2.5 |
| CA-17 | 1.23 | 2.5 |
| CA-18 | 1.24 | 2.5 |
| CA-19 | 1.14 | 2.5 |
| CA-20 | 1.15 | 2.5 |
| CA-21 | 1.25 | 2.5 |
| CA-22 | 1.26 | 2.3 |
| CA-23 | 1.16 | 2.2 y 2.3 |
| CA-24 | 1.17 | 2.1 a 2.3 |
