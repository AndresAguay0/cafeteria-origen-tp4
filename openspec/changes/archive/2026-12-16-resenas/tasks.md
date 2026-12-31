# Tasks

El grupo 1 tiene un ítem por criterio. El grupo 2 agrupa la implementación por operación, y la tabla del final relaciona cada CA con sus tareas.

## 1. Tests en rojo

### Preparación

- [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad`, `docker compose exec app npm run check:security` y `docker compose exec app npm run typecheck`, y anotar en el PR los totales y los nombres de los tests que pasan, por suite.
  - Esperado, según el cierre de `sesion`: `npm test` 64 de 64, `test:seguridad` 59 de 59, `check:security` en ✔ con 37/37 críticos y `typecheck` sin errores.
  - Si algo falla, informarlo antes de seguir. Si solo cambian los totales, anotar los que salgan.
  - Hecho: los cuatro comandos coinciden con el cierre de `sesion`: `npm test` 64/64, `test:seguridad` 59/59, `check:security` en ✔ con 37/37 críticos y `typecheck` sin errores. Los 3 recomendados pendientes son los mismos (AUTH-13, AUTH-15 y CFG-05). La lista de nombres por suite está guardada fuera del repo, para el PR.
- [x] 1.2 Crear vacíos `tests/resenas.test.ts` y `tests/seguridad-resenas-graphql.test.ts`. Agregar el primero al script `test` y el segundo a `test:seguridad` en `package.json`, y reconstruir con `docker compose up -d --build --wait`, porque `package.json` no está montado en el contenedor. Verificar que los dos scripts los ejecuten: con los archivos vacíos, `npm test` pasa a 65 y `test:seguridad` a 60.
  - Verificado con los archivos vacíos: `npm test` 65/65 y `test:seguridad` 60/60. Comparado por nombre con 1.1, ningún test falta ni cambió de estado; las dos entradas extra son los archivos vacíos.

Los tests en rojo se verifican corriendo cada archivo directamente, sin reconstruir la imagen:
- `docker compose exec app node --import tsx --test tests/resenas.test.ts`
- `docker compose exec app node --import tsx --test tests/seguridad-resenas-graphql.test.ts`

Salvo que el ítem diga otra cosa, cada test tiene que fallar porque la operación no tiene resolver y responde `INTERNAL_SERVER_ERROR`. No vale un rojo por un error de carga, de tipos o de conexión a la base.

### `tests/resenas.test.ts` (`npm test`)

- [x] 1.3 Test (rojo): `CA-1: resenas sin sesión devuelve los datos de cada reseña`. Inserta una reseña por SQL y la busca por id. Comprueba los cinco campos y que `creadaEn` sea igual a `creado_en` en ISO 8601. Verificar que falle.
  - En rojo: CA-1. `resenas` no tiene resolver y responde `INTERNAL_SERVER_ERROR`.
- [x] 1.4 Test (rojo): `CA-2: resenas devuelve primero las más nuevas`. Inserta tres reseñas y comprueba que los ids lleguen en orden descendente. Verificar que falle.
  - En rojo: CA-2. `resenas` no tiene resolver y responde `INTERNAL_SERVER_ERROR`.
- [x] 1.5 Test (rojo): `CA-3: resenas sin limit o con limit null devuelve 50`. Con 101 filas insertadas, compara los ids recibidos con los 50 últimos, en los dos casos. Verificar que falle.
  - En rojo: CA-3, en el primer caso (sin `limit`). `resenas` no tiene resolver y responde `INTERNAL_SERVER_ERROR`.
- [x] 1.6 Test (rojo): `CA-4: resenas acepta limit 1 y 100`. Con las mismas 101 filas, comprueba cantidad e ids. Verificar que falle.
  - En rojo: CA-4, en el primer caso (`limit` 1). `resenas` no tiene resolver y responde `INTERNAL_SERVER_ERROR`.
- [x] 1.7 Test (rojo): `CA-6: crearResena con cualquier rol crea la reseña`. Un caso por rol: CLIENTE, MOZO, BARISTA y ADMIN. Comprueba la respuesta y que `resenas` la incluya. Verificar que falle.
  - En rojo: CA-6, en el primer rol (CLIENTE). `crearResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR`.
- [x] 1.8 Test (rojo): `CA-8: el autor es el nombre del usuario de la sesión`. Comprueba `autor` en la respuesta y en la base. Verificar que falle.
  - En rojo: CA-8. `crearResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR`.
- [x] 1.9 Test (rojo): `CA-9: el autor es el username si el usuario no tiene nombre`. Tres casos: nombre `null`, vacío y de solo espacios. Verificar que falle.
  - En rojo: CA-9, en el primer caso (nombre `null`). `crearResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR`.
- [x] 1.10 Test (rojo): `CA-11: acepta textos de 1 y de 500 caracteres`. Comprueba que las dos reseñas queden en la base. Verificar que falle.
  - En rojo: CA-11, en el primer caso (1 carácter). `crearResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR`.
- [x] 1.11 Test (rojo): `CA-14: cuenta los caracteres en puntos de código Unicode`. 500 emojis se aceptan; 501 responden `BAD_USER_INPUT` y no crean ninguna fila. Verificar que falle.
  - En rojo: CA-14, con los 500 emojis, antes de probar 501. `crearResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR`.
- [x] 1.12 Test (rojo): `CA-15: los espacios de los extremos cuentan para el máximo y se guardan`. Con 500 en total, el texto de la base es idéntico al enviado. Con un espacio más, `BAD_USER_INPUT` y ninguna fila nueva. Verificar que falle.
  - En rojo: CA-15, con el texto de 500, antes de probar 501. `crearResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR`.
- [x] 1.13 Test (rojo): `CA-18: acepta puntaje 1 y 5`. Comprueba el puntaje en la respuesta. Verificar que falle.
  - En rojo: CA-18, en el primer caso (puntaje 1). `crearResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR`.
- [x] 1.14 Test (rojo): `CA-20: eliminarResena con rol ADMIN borra la reseña`. Devuelve `true` y la fila ya no está en la base. Verificar que falle.
  - En rojo: CA-20. `eliminarResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR`.
- [x] 1.15 Test (rojo): `CA-23: rechaza un id sin reseña con NOT_FOUND`. Elimina una reseña y repite la eliminación con el mismo id. Verificar que falle.
  - En rojo: CA-23, en la primera eliminación, antes de llegar a `NOT_FOUND`. `eliminarResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR`.
- [x] 1.16 Test: `CA-25: el REST mantiene sus reglas para publicar`. `POST /api/comentarios` sin sesión: 201 con el autor enviado y el texto de 501 caracteres recortado; 400 con 2 caracteres. **Pasa desde el principio**: protege el comportamiento actual del REST. Anotarlo en el PR.
  - Pasa desde el principio: CA-25. Protege el comportamiento actual del REST, que este change no modifica.

### `tests/seguridad-resenas-graphql.test.ts` (`test:seguridad`)

- [x] 1.17 Test (rojo): `CA-5: rechaza limit 0, -1 y 101 con BAD_USER_INPUT`. Comprueba el código, el mensaje fijo y que no haya reseñas en la respuesta. Verificar que falle.
  - En rojo: CA-5, en el primer caso (`limit` 0). `resenas` no tiene resolver y responde `INTERNAL_SERVER_ERROR` en lugar de `BAD_USER_INPUT`.
- [x] 1.18 Test (rojo): `CA-7: rechaza crearResena sin sesión con UNAUTHENTICATED`. Con datos válidos, y con texto vacío y puntaje 0. La cantidad de filas no cambia. Verificar que falle.
  - En rojo: CA-7, en el primer caso (datos válidos). `crearResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR` en lugar de `UNAUTHENTICATED`.
- [x] 1.19 Test: `CA-10: rechaza un autor enviado por el cliente con BAD_USER_INPUT`. Con sesión y el argumento `autor`. La cantidad de filas no cambia. **Pasa desde el principio**: GraphQL ya rechaza un argumento que no está en el esquema. Anotarlo en el PR.
  - Pasa desde el principio: CA-10. GraphQL rechaza el argumento `autor` con `BAD_USER_INPUT`, porque no está en el esquema.
- [x] 1.20 Test (rojo): `CA-12: rechaza un texto vacío o de solo espacios con BAD_USER_INPUT`. Casos: vacío, espacios, tabulaciones y saltos de línea. La cantidad de filas no cambia. Verificar que falle.
  - En rojo: CA-12, en el primer caso (texto vacío). `crearResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR` en lugar de `BAD_USER_INPUT`.
- [x] 1.21 Test (rojo): `CA-13: rechaza un texto de 501 caracteres con BAD_USER_INPUT`. Comprueba también que la respuesta no repita el texto. La cantidad de filas no cambia. Verificar que falle.
  - En rojo: CA-13. `crearResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR` en lugar de `BAD_USER_INPUT`.
- [x] 1.22 Test (rojo): `CA-16: rechaza un texto con el carácter nulo con BAD_USER_INPUT`. Envía `a\u0000b` como variable. La cantidad de filas no cambia. Verificar que falle.
  - En rojo: CA-16. `crearResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR` en lugar de `BAD_USER_INPUT`.
- [x] 1.23 Test (rojo): `CA-17: guarda como texto literal el marcado y el SQL`. Envía `<script>`, comillas y `'); DROP TABLE comentarios; --`. El texto vuelve idéntico y una reseña anterior sigue en la base. Verificar que falle.
  - En rojo: CA-17, al crear la reseña. `crearResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR`.
- [x] 1.24 Test (rojo): `CA-19: rechaza un puntaje fuera de rango o que no es entero con BAD_USER_INPUT`. Casos: 0, 6, -1, 4.5 y `"5"`. La cantidad de filas no cambia. Verificar que falle por 0, 6 y -1. Los casos 4.5 y `"5"` ya responden `BAD_USER_INPUT`, porque los rechaza GraphQL.
  - En rojo: CA-19, en el primer caso (puntaje 0). `crearResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR` en lugar de `BAD_USER_INPUT`. Comprobado aparte: 6 y -1 responden lo mismo, y 4.5 y `"5"` ya responden `BAD_USER_INPUT`.
- [x] 1.25 Test (rojo): `CA-21: rechaza eliminarResena sin sesión con UNAUTHENTICATED`. Con un id existente y con `abc`. La reseña sigue en la base. Verificar que falle.
  - En rojo: CA-21, en el primer caso (id existente). `eliminarResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR` en lugar de `UNAUTHENTICATED`.
- [x] 1.26 Test (rojo): `CA-22: rechaza eliminarResena con otro rol con FORBIDDEN`. CLIENTE, MOZO y BARISTA, cada uno con un id existente y con `abc`. La reseña sigue en la base. Verificar que falle.
  - En rojo: CA-22, en el primer caso (CLIENTE, id existente). `eliminarResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR` en lugar de `FORBIDDEN`.
- [x] 1.27 Test (rojo): `CA-24: rechaza un id mal formado con BAD_USER_INPUT`. Con rol ADMIN: `0`, `-1`, `abc`, `1.5`, `1e1`, vacío y `2147483648`. La cantidad de filas no cambia. Verificar que falle.
  - En rojo: CA-24, en el primer caso (id `0`). `eliminarResena` no tiene resolver y responde `INTERNAL_SERVER_ERROR` en lugar de `BAD_USER_INPUT`.
- [x] 1.28 Correr `docker compose exec app npm run typecheck` y verificar que los dos archivos de tests compilen sin errores. Anotar en el PR el resultado del rojo: 23 tests fallan y pasan solo CA-10 y CA-25.
  - Hecho: `typecheck` sin errores, con los dos archivos incluidos. De los 25 tests, 23 fallan (13 en `tests/resenas.test.ts` y 10 en `tests/seguridad-resenas-graphql.test.ts`) y pasan solo CA-10 y CA-25. `comentarios` queda en 0 filas después de cada corrida.

## 2. Implementación (verde)

- [x] 2.1 Agregar `listarRecientes` y `publicarResena` en `src/services/comentarios.service.ts` (design, sección 5), sin modificar `listar`, `crear` ni `eliminar`. Verificar:
  - `docker compose exec app npm run typecheck`: sin errores.
  - `git diff dev -- src/services/comentarios.service.ts`: solo agrega líneas, salvo la importación de tipos.
  - Hecho: `typecheck` sin errores. El diff contra `dev` agrega 43 líneas y solo quita la importación de tipos.
- [x] 2.2 `resenas`: resolver en `query.ts`, tipo `Resena` en `resena.ts` y su registro en `index.ts` (design, secciones 1 y 4). Verificar que pasen CA-1 a CA-5.
  - Hecho: pasan CA-1 a CA-5.
- [x] 2.3 `crearResena` en `mutation.ts` (design, secciones 2 y 4). Verificar que pasen CA-6 a CA-9 y CA-11 a CA-19, y que CA-10 siga en verde.
  - Hecho: pasan CA-6 a CA-9 y CA-11 a CA-19, y CA-10 sigue en verde.
- [x] 2.4 `eliminarResena` en `mutation.ts` (design, secciones 3 y 4). Verificar que pasen CA-20 a CA-24.
  - Hecho: pasan CA-20 a CA-24.
- [x] 2.5 Correr los dos archivos de tests completos y verificar que queden en verde: 14 de 14 en `tests/resenas.test.ts`, incluido CA-25, y 11 de 11 en `tests/seguridad-resenas-graphql.test.ts`.
  - Hecho: 14 de 14, incluido CA-25, y 11 de 11.

## 3. Verificación final

- [x] 3.1 Correr `docker compose exec app npm run typecheck` y verificar que termine sin errores. Verificar con `grep -nw "any" src/services/comentarios.service.ts src/graphql/resolvers/*.ts tests/resenas.test.ts tests/seguridad-resenas-graphql.test.ts` que no haya `any` como tipo.
  - Hecho: `typecheck` sin errores y ninguna aparición de `any`.
- [x] 3.2 Correr `docker compose exec app npm test` y verificar que todo quede en verde. Esperado: los 64 de 1.1 más 14, 78 en total.
  - Hecho: 78 de 78 en verde. Comparado por nombre con 1.1, no se pierde ni cambia de estado ninguno.
- [x] 3.3 Correr `docker compose exec app npm run test:seguridad` y verificar que todo quede en verde. Esperado: los 59 de 1.1 más 11, 70 en total. Comparar por nombre con 1.1: no se pierde ni cambia de estado ninguno.
  - Hecho: 70 de 70 en verde. Comparado por nombre con 1.1, no se pierde ni cambia de estado ninguno.
- [x] 3.4 Correr `docker compose exec app npm run check:security` y verificar que termine en ✔ con 37/37 críticos, igual que en 1.1.
  - Hecho: ✔ con 37/37 críticos. Siguen pendientes los mismos 3 recomendados que en 1.1: AUTH-13, AUTH-15 y CFG-05.
- [x] 3.5 Verificar que no cambió lo que está fuera de alcance: `git diff --stat dev -- src/routes src/public src/graphql/schema.graphql docker package-lock.json` no muestra nada.
  - Hecho: el diff no muestra nada.
- [x] 3.6 Verificar que los tests no dejaron reseñas: la cantidad de filas de `comentarios` es la misma antes y después de 3.2 y 3.3.
  - Hecho: `comentarios` tiene 0 filas antes de 3.2, después de 3.2 y después de 3.3. `pedidos` pasó de 195 a 200 con 3.2, como en 1.1.

## Workflow follow-up

- Commits en este orden (AGENTS.md):
  1. `docs: decisión 42` y `spec: resenas`: ya hechos.
  2. `spec(resenas): design y tareas`: este `design.md` y `tasks.md`.
  3. `test: resenas (rojo)`: los dos archivos de tests y los scripts de `package.json`.
  4. `feat: resenas (verde)`: grupo 2.
  5. `refactor:` si hace falta.
- En el resumen del PR, indicar que el change toca validación, permisos y errores, para revisión.
- Anotar en el PR:
  - los tests que pasan desde el principio: CA-10 y CA-25;
  - el riesgo de las filas con nulos (design, Risks);
  - que el REST permite saltear las reglas nuevas, con la dec. 41 pendiente;
  - que la tabla `pedidos` crece con cada corrida de los tests (de 185 a 190 filas en 1.1). Ya pasaba antes de este change, que no lo corrige.

## Criterios → tareas

| CA | Archivo | Test (rojo) | Verde |
|---|---|---|---|
| CA-1 | `resenas.test.ts` | 1.3 | 2.2 |
| CA-2 | `resenas.test.ts` | 1.4 | 2.2 |
| CA-3 | `resenas.test.ts` | 1.5 | 2.2 |
| CA-4 | `resenas.test.ts` | 1.6 | 2.2 |
| CA-5 | `seguridad-resenas-graphql.test.ts` | 1.17 | 2.2 |
| CA-6 | `resenas.test.ts` | 1.7 | 2.3 |
| CA-7 | `seguridad-resenas-graphql.test.ts` | 1.18 | 2.3 |
| CA-8 | `resenas.test.ts` | 1.8 | 2.3 |
| CA-9 | `resenas.test.ts` | 1.9 | 2.3 |
| CA-10 | `seguridad-resenas-graphql.test.ts` | 1.19 (pasa desde el principio) | `servidor-graphql` |
| CA-11 | `resenas.test.ts` | 1.10 | 2.3 |
| CA-12 | `seguridad-resenas-graphql.test.ts` | 1.20 | 2.3 |
| CA-13 | `seguridad-resenas-graphql.test.ts` | 1.21 | 2.3 |
| CA-14 | `resenas.test.ts` | 1.11 | 2.3 |
| CA-15 | `resenas.test.ts` | 1.12 | 2.3 |
| CA-16 | `seguridad-resenas-graphql.test.ts` | 1.22 | 2.3 |
| CA-17 | `seguridad-resenas-graphql.test.ts` | 1.23 | 2.3 |
| CA-18 | `resenas.test.ts` | 1.13 | 2.3 |
| CA-19 | `seguridad-resenas-graphql.test.ts` | 1.24 | 2.3 |
| CA-20 | `resenas.test.ts` | 1.14 | 2.4 |
| CA-21 | `seguridad-resenas-graphql.test.ts` | 1.25 | 2.4 |
| CA-22 | `seguridad-resenas-graphql.test.ts` | 1.26 | 2.4 |
| CA-23 | `resenas.test.ts` | 1.15 | 2.4 |
| CA-24 | `seguridad-resenas-graphql.test.ts` | 1.27 | 2.4 |
| CA-25 | `resenas.test.ts` | 1.16 (pasa desde el principio) | ya existe |
