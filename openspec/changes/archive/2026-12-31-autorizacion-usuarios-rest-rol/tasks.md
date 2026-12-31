# Tasks

## 1. Tests en rojo

- [ ] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad`, `docker compose exec app npm run check:security` y `docker compose exec app npm run typecheck`, y guardar los nombres de los tests por suite fuera del repo. Anotar los totales de cada suite. Si algo falla, informarlo antes de seguir.
- [ ] 1.2 Crear `tests/seguridad-usuarios-rest.test.ts`, agregarlo a `test:seguridad` en `package.json` y reconstruir con `docker compose up -d --build --wait`, porque `package.json` no está montado en el contenedor. Verificar que el script lo ejecute.
  - Los usuarios se insertan por SQL con un prefijo propio y se borran al terminar, por id. El ADMIN que hace las peticiones es un usuario real.
  - Las sesiones se arman en el `Map` `sesiones` con el id del usuario insertado; el token va en `x-csrf-token`. El estado de cada sesión se comprueba con `GET /api/auth/yo` (200 activa, 401 cerrada).

Los tests se verifican con `docker compose exec app node --import tsx --test tests/seguridad-usuarios-rest.test.ts`. No vale un rojo por un error de carga, de tipos o de conexión a la base.

- [ ] 1.3 Test (rojo): `CA-1: cambiar el rol de otro usuario cierra todas sus sesiones`. Otro usuario con rol `admin` y dos sesiones; el ADMIN le manda `{ "rol": "cliente" }`. Comprueba 200 con rol `cliente`, el rol en la base y 401 en `GET /api/auth/yo` con las dos cookies. Verificar que falle porque las sesiones siguen activas, y no por el estado o el rol guardado.
- [ ] 1.4 Test: `CA-2: cambiar el rol no cierra las sesiones de otros usuarios`. Otro usuario `mozo` con sesión y un tercero con sesión; el ADMIN manda `{ "rol": "barista" }` al otro. Comprueba 200 y que las sesiones del ADMIN y del tercero sigan activas. Pasa desde el principio.
- [ ] 1.5 Test (rojo): `CA-3: un ADMIN no puede cambiar su propio rol`. Con su propio id: `{ "rol": "cliente" }`, `{ "rol": "admin" }` y `{ "rol": "superadmin" }`. Comprueba 403 y el mensaje exacto `No se puede cambiar el propio rol.` en los tres, el rol `admin` en la base y su sesión activa con rol `admin`. Verificar que falle porque el primer intento responde 200.
- [ ] 1.6 Test (rojo): `CA-4: el rechazo rige aunque el cuerpo traiga otros campos`. Con su propio id: `{ "rol": "admin", "nombre": "Nombre nuevo" }`. Comprueba 403 con el mensaje exacto, que el nombre y el rol no cambien en la base y que su sesión siga activa. Verificar que falle porque la ruta responde 200.
- [ ] 1.7 Test: `CA-5: mandar el rol actual no cierra las sesiones del usuario`. Otro usuario `mozo` con sesión; el ADMIN manda `{ "rol": "mozo" }`. Comprueba 200 con rol `mozo` y que la sesión del otro siga activa con rol `mozo`. Pasa desde el principio; tiene que seguir en verde después del grupo 2.
- [ ] 1.8 Test: `CA-6: un rol inválido responde 400 y un usuario inexistente 404, sin cerrar sesiones`. Al otro usuario `mozo`: `{ "rol": "superadmin" }` y `{ "rol": "ADMIN" }`, los dos 400, y el rol sigue `mozo`. Después `{ "rol": "cliente" }` a un id inexistente, 404. Comprueba que las sesiones del ADMIN y del otro sigan activas. Pasa desde el principio.
- [ ] 1.9 Test: `CA-7: sin rol, un ADMIN puede editar su propio nombre`. Con una sesión propia del ADMIN y su propio id: `{ "nombre": "Nombre nuevo" }`. Comprueba 200 con el nombre nuevo y rol `admin`, el nombre en la base y 401 en `GET /api/auth/yo` con esa cookie (dec. 54). Pasa desde el principio.

## 2. Implementación

- [ ] 2.1 En `src/routes/admin.routes.ts`, ruta `PUT /usuarios/:id`: después de validar el id y antes de la lista blanca, si `rol !== undefined` e `id === req.usuario.id`, responder 403 con `{ "error": "No se puede cambiar el propio rol." }` sin llamar al service (design, decisión 1). Verificar que CA-3 y CA-4 pasen a verde.
- [ ] 2.2 En `src/services/usuarios.service.ts`, `actualizar`: armar el `UPDATE` con el CTE `anterior` (`SELECT id, rol ... FOR UPDATE`) y `RETURNING ... anterior.rol AS rol_anterior`, separar `rol_anterior` de la fila devuelta y cerrar sesiones también si vino `rol` y `rol_anterior !== rol` (design, decisión 2). Tipar la fila como `UsuarioSinClave & { rol_anterior: Rol }`. Actualizar el JSDoc. Verificar que CA-1 pase a verde y que CA-5 siga en verde.
- [ ] 2.3 Revisar el SQL de 2.2: nombres de columna solo de la lista fija, todos los valores como parámetros, la respuesta sin campos nuevos. Anotar que el bloqueo `FOR UPDATE` se revisó solo por código: ningún test cubre la concurrencia.
- [ ] 2.4 En `src/routes/admin.routes.ts`, quitar el bloque "FALLA — Asignación masiva…" sobre la ruta PUT y dejar un JSDoc que nombre las dec. 26 y 44 (design, decisión 3). Sin cambios de comportamiento.

## 3. Verificación final

- [ ] 3.1 Correr `docker compose exec app npm run typecheck` y verificar que no haya errores. Verificar que no haya `any` en los archivos modificados.
- [ ] 3.2 Correr `docker compose exec app npm test`. Esperado: el mismo total de 1.1, todo en verde, incluidos los tests de `cambiarRol` y `actualizarUsuario` sin modificar. Comparar por nombre con 1.1.
- [ ] 3.3 Correr `docker compose exec app npm run test:seguridad`. Esperado: el total de 1.1 más 7, todo en verde, incluidos CA-23 de `administracion-usuarios` y CA-27 de `administracion` sin modificar. Comparar por nombre con 1.1: no falta ni cambia de estado ninguno.
- [ ] 3.4 Correr `docker compose exec app npm run check:security` y verificar que termine en ✔, con los mismos críticos y recomendados que en 1.1.
- [ ] 3.5 Verificar que no queden usuarios de prueba del prefijo de este change en la base. Si queda alguno, informar cuáles son y no borrarlos sin confirmación.

## Workflow follow-up

- Commits en este orden (AGENTS.md):
  1. `spec: autorizacion-usuarios-rest-rol`: dec. 26 y 44, proposal, specs, design y tareas.
  2. `test: autorizacion-usuarios-rest-rol (rojo)`: el archivo de tests y `package.json`.
  3. `feat: autorizacion-usuarios-rest-rol (verde)`: grupo 2.
- Push con `git push -u origin spec/usuarios-rest-rol`.
- En el PR, indicar:
  - que el change toca permisos y sesiones;
  - que CA-2, CA-5, CA-6 y CA-7 pasan desde el principio;
  - que la detección del cambio de rol con el CTE `FOR UPDATE` no tiene test de concurrencia y se revisó solo por código;
  - que REST y GraphQL cierran sesiones distinto cuando el rol pedido es el actual (dec. 44).

## Criterios → tareas

| CA | Test | Verde |
|---|---|---|
| CA-1 | 1.3 | 2.2 |
| CA-2 | 1.4 (pasa desde el principio) | ya existe |
| CA-3 | 1.5 | 2.1 |
| CA-4 | 1.6 | 2.1 |
| CA-5 | 1.7 (pasa desde el principio) | se mantiene con 2.2 |
| CA-6 | 1.8 (pasa desde el principio) | ya existe |
| CA-7 | 1.9 (pasa desde el principio) | ya existe |
