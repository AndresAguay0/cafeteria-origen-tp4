# Tasks

## 1. Tests en rojo

- [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad`, `docker compose exec app npm run check:security` y `docker compose exec app npm run typecheck`, y guardar los nombres de los tests por suite fuera del repo.
  - Esperado, según el cierre de `administracion`: `npm test` 90 de 90, `test:seguridad` 86 de 86, `check:security` en ✔ con 37/37 críticos y `typecheck` sin errores. Si algo falla, informarlo antes de seguir.
  - Hecho: coincide con lo esperado: `npm test` 90/90, `test:seguridad` 86/86, `check:security` en ✔ con 37/37 críticos y `typecheck` sin errores. Los 3 recomendados pendientes son los mismos (AUTH-13, AUTH-15 y CFG-05). Los nombres por suite están guardados fuera del repo.
- [x] 1.2 Crear `tests/seguridad-resenas-rest.test.ts`, agregarlo a `test:seguridad` en `package.json` y reconstruir con `docker compose up -d --build --wait`, porque `package.json` no está montado en el contenedor. Verificar que el script lo ejecute.
  - Hecho: el script ejecuta el archivo. Con los cinco tests, `test:seguridad` pasa de 86 a 91: 89 en verde y 2 en rojo (CA-1 y CA-2). `npm test` sigue en 90/90. Comparado por nombre con 1.1, ningún test falta ni cambió de estado.

Los tests se verifican con `docker compose exec app node --import tsx --test tests/seguridad-resenas-rest.test.ts`. No vale un rojo por un error de carga, de tipos o de conexión a la base.

- [x] 1.3 Test (rojo): `CA-1: rechaza borrar una reseña sin sesión con 401`. Comprueba estado y mensaje con el id de la reseña y con `abc`, y que la fila siga en la base. Verificar que falle porque el DELETE responde 200.
  - En rojo: CA-1, en el primer caso (id de la reseña). Esperaba 401 y el DELETE responde 200.
- [x] 1.4 Test (rojo): `CA-2: rechaza borrar una reseña con otro rol con 403`. Un caso por rol: CLIENTE, MOZO y BARISTA. En cada uno:
  - sin token, comprueba 403 con `Token anti-CSRF inválido o faltante.`;
  - con el token de la sesión en `x-csrf-token`, comprueba 403 con `No tenés permisos para esta operación.`, con el id de la reseña y con `abc`;
  - comprueba que la fila siga en la base.
  - Verificar que falle porque el DELETE con token responde 200, y no por el token.
  - En rojo: CA-2, en el primer rol (CLIENTE), con el id de la reseña y el token. Esperaba 403 y el DELETE responde 200. El paso anterior, sin token, pasa: no falla por el token.
- [x] 1.5 Test: `CA-3: un ADMIN borra la reseña`. Comprueba 200, la reseña devuelta, que esa fila ya no esté y que la otra siga. Pasa desde el principio.
  - Verificado: CA-3 pasa desde el principio.
- [x] 1.6 Test: `CA-4: un ADMIN recibe 400 con un id inválido y 404 con uno inexistente`. Ids `0`, `-1`, `abc` y `1.5`, y después el de una reseña ya borrada. Pasa desde el principio.
  - Verificado: CA-4 pasa desde el principio.
- [x] 1.7 Test: `CA-5: rechaza el borrado de un ADMIN sin token anti-CSRF con 403`. Comprueba el mensaje anti-CSRF exacto y que la fila siga en la base. Pasa desde el principio.
  - Verificado: CA-5 pasa desde el principio.

## 2. Implementación

- [x] 2.1 En `src/routes/comentarios.routes.ts`, agregar `requiereSesion, requiereRol('admin')` al DELETE y quitar el comentario `FALLA: sin verificación de rol`. Verificar que CA-1 a CA-5 pasen.
  - Hecho: CA-1 y CA-2 pasan a verde, y CA-3, CA-4 y CA-5 siguen en verde. El GET y el POST no se modificaron.

## 3. Verificación final

- [x] 3.1 Correr `docker compose exec app npm run typecheck` y verificar que no haya errores. Verificar que no haya `any` en los archivos modificados.
  - Hecho: `typecheck` sin errores y sin `any` en `src/routes/comentarios.routes.ts` ni en `tests/seguridad-resenas-rest.test.ts`.
- [x] 3.2 Correr `docker compose exec app npm test`. Esperado: 90 de 90, incluido CA-25 de `resenas` sin modificar.
  - Hecho: 90/90 en verde, incluido CA-25 sin modificar.
- [x] 3.3 Correr `docker compose exec app npm run test:seguridad`. Esperado: 91 de 91, los 86 de 1.1 más los 5 de este change. Comparar por nombre con 1.1: no se pierde ni cambia de estado ninguno.
  - Hecho: 91/91 en verde. Comparado por nombre con 1.1: no falta ni cambió de estado ninguno; los 5 nuevos son los de este change.
- [x] 3.4 Correr `docker compose exec app npm run check:security` y verificar que termine en ✔ con 37/37 críticos.
  - Hecho: ✔ con 37/37 críticos y los mismos 3 recomendados pendientes que en 1.1 (AUTH-13, AUTH-15 y CFG-05).
- [x] 3.5 Reiniciar con `docker compose restart app` y verificar que `DELETE /api/comentarios/2147483647` sin sesión responda 401 en el servidor real. Ese id no borra nada aunque falle el control.
  - Hecho: el servidor real respondía 404 antes de reiniciar, con el código anterior, y 401 `Necesitás iniciar sesión.` después.
- [x] 3.6 Verificar que no queden reseñas de prueba en la base. Si queda alguna, informar cuáles son y no borrarlas sin confirmación.
  - Hecho: no quedan reseñas de prueba; la tabla `comentarios` tiene 0 filas.

## Workflow follow-up

- Commits en este orden (AGENTS.md):
  1. `spec: resenas-rest-admin`: dec. 41, proposal, specs, design y tareas.
  2. `test: resenas-rest-admin (rojo)`: el archivo de tests y `package.json`.
  3. `feat: resenas-rest-admin (verde)`: grupo 2.
- En el PR, indicar que el change toca permisos, que CA-3, CA-4 y CA-5 pasan desde el principio y que publicar por REST sigue abierto (dec. 41).
- Al archivar, primero `resenas` y después este change.

## Criterios → tareas

| CA | Test | Verde |
|---|---|---|
| CA-1 | 1.3 | 2.1 |
| CA-2 | 1.4 | 2.1 |
| CA-3 | 1.5 (pasa desde el principio) | ya existe |
| CA-4 | 1.6 (pasa desde el principio) | ya existe |
| CA-5 | 1.7 (pasa desde el principio) | ya existe |
