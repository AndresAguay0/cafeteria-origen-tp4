# Tasks

No empezar el grupo 1 hasta que el PR con la dec. 54, `proposal.md`, la spec, `design.md` y este archivo esté aprobado e integrado en `dev`.

## 1. Tests en rojo

- [x] 1.1 Registrar la línea de base: correr `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad`, `docker compose exec app npm run check:security` y `docker compose exec app npm run typecheck`, y guardar los nombres de los tests por suite fuera del repo. Esperado: todo en verde. Si algo falla, informarlo y no seguir. Hecha: `npm test` con 100 tests de Node y 238 de Vitest, `test:seguridad` con 120, `check:security` con 37/37 críticos y `typecheck`, todo con EXIT 0. Nombres de los tests por suite guardados fuera del repo.
- [x] 1.2 Crear `tests/administracion-usuarios.test.ts` y `tests/seguridad-administracion-usuarios.test.ts`. Agregar el primero a `test:node` y el segundo a `test:seguridad` en `package.json`. En el mismo paso, agregarlos a `functional`, `security` y `root` en `tests/vitest/fixtures/approved-node-selections.json`. Reconstruir con `docker compose up -d --build --wait`, porque `package.json` no está montado en el contenedor. Verificar que cada script ejecute su archivo y que CA-2 de `infra-testing` siga en verde. Hecha: `test:node` 109 tests y `test:seguridad` 134; fixture con `functional` 11, `security` 13 y `root` 26, las tres en orden alfabético; sha256 de `package.json` igual en el repo y en el contenedor; CA-2 de `infra-testing` en verde.

Los tests se verifican corriendo cada archivo directamente:
- `docker compose exec app node --import tsx --test tests/administracion-usuarios.test.ts`
- `docker compose exec app node --import tsx --test tests/seguridad-administracion-usuarios.test.ts`

Cada test de GraphQL tiene que fallar porque la mutación no tiene resolver y responde `INTERNAL_SERVER_ERROR`. Los del REST, CA-22 y CA-23, tienen que fallar porque hoy las dos rutas aceptan una contraseña que no cumple la regla, o responden 404 o 500, y porque no cierran sesiones. No vale un rojo por un error de carga, de tipos o de conexión a la base.

Excepción: CA-14 ya pasa antes de implementar, porque el esquema rechaza `rol` en `ActualizarUsuarioInput`. Se mantiene como test de regresión, y su verificación es que pase.

### `tests/seguridad-administracion-usuarios.test.ts`

- [x] 1.3 Test (rojo): `CA-1: rechaza cambiarMiContrasena sin sesión con UNAUTHENTICATED`. Verificar que falle. Rojo verificado: responde `INTERNAL_SERVER_ERROR` en vez de `UNAUTHENTICATED`.
- [x] 1.4 Test (rojo): `CA-2: rechaza actualizarUsuario sin sesión con UNAUTHENTICATED`. Verificar que falle. Rojo verificado: responde `INTERNAL_SERVER_ERROR` en vez de `UNAUTHENTICATED`.
- [x] 1.5 Test (rojo): `CA-3: rechaza actualizarUsuario con otro rol con FORBIDDEN`. Con CLIENTE, MOZO y BARISTA, sobre otro usuario y sobre sí mismo. Verificar que falle. Rojo verificado: responde `INTERNAL_SERVER_ERROR` en vez de `FORBIDDEN`.
- [x] 1.6 Test (rojo): `CA-6: cambiarMiContrasena rechaza una contraseña que no cumple la regla con BAD_USER_INPUT`. Con los siete casos de la spec. Verificar que falle. Rojo verificado: responde `INTERNAL_SERVER_ERROR` en vez de `BAD_USER_INPUT`.
- [x] 1.7 Test (rojo): `CA-12: actualizarUsuario rechaza una contraseña que no cumple la regla con BAD_USER_INPUT`. Verificar que falle. Rojo verificado: responde `INTERNAL_SERVER_ERROR` en vez de `BAD_USER_INPUT`.
- [x] 1.8 Test (regresión): `CA-14: actualizarUsuario no acepta el rol`. En la consulta y en una variable. Verificar que pase. Pasa (regresión): el esquema ya rechaza `rol` con `BAD_USER_INPUT` y el rol no cambia.
- [x] 1.9 Test (rojo): `CA-15: actualizarUsuario rechaza un usuario inexistente con NOT_FOUND`. Verificar que falle. Rojo verificado: responde `INTERNAL_SERVER_ERROR` en vez de `NOT_FOUND`.
- [x] 1.10 Test (rojo): `CA-16: actualizarUsuario rechaza un id mal formado con BAD_USER_INPUT`. Verificar que falle. Rojo verificado: responde `INTERNAL_SERVER_ERROR` en vez de `BAD_USER_INPUT`.
- [x] 1.11 Test (rojo): `CA-17: actualizarUsuario rechaza un input vacío con BAD_USER_INPUT`. Verificar que falle. Rojo verificado: responde `INTERNAL_SERVER_ERROR` en vez de `BAD_USER_INPUT`.
- [x] 1.12 Test (rojo): `CA-18: actualizarUsuario rechaza un usuario null o vacío con BAD_USER_INPUT`. Verificar que falle. Rojo verificado: responde `INTERNAL_SERVER_ERROR` en vez de `BAD_USER_INPUT`.
- [x] 1.13 Test (rojo): `CA-19: actualizarUsuario rechaza un usuario repetido con BAD_USER_INPUT`. Verificar que falle. Rojo verificado: responde `INTERNAL_SERVER_ERROR` en vez de `BAD_USER_INPUT`.
- [x] 1.14 Test (rojo): `CA-21: una operación rechazada no cierra sesiones`. Verificar que falle. Rojo verificado: responde `INTERNAL_SERVER_ERROR` en vez de `BAD_USER_INPUT` o `NOT_FOUND`.
- [x] 1.15 Test (rojo): `CA-22: POST /api/admin/cambiar-contrasena aplica la regla y cierra las sesiones`. Verificar que falle. Rojo verificado: responde 200 en vez de 400 con las tres contraseñas inválidas.
- [x] 1.16 Test (rojo): `CA-23: PUT /api/admin/usuarios/:id aplica las reglas y cierra las sesiones`. Verificar que falle. Rojo verificado: `password` inválido 200, `username` repetido 500, `username` vacío 200 y cuerpo sin cambios 404, en vez de 400.

### `tests/administracion-usuarios.test.ts`

- [x] 1.17 Test (rojo): `CA-4: cambiarMiContrasena cambia solo la contraseña propia con cualquier rol`. Verificar que falle. Rojo verificado: `cambiarMiContrasena` responde `INTERNAL_SERVER_ERROR` con el primer rol.
- [x] 1.18 Test (rojo): `CA-5: cambiarMiContrasena devuelve el usuario de la sesión`. Verificar que falle. Rojo verificado: `cambiarMiContrasena` responde `INTERNAL_SERVER_ERROR` y no devuelve el usuario.
- [x] 1.19 Test (rojo): `CA-7: acepta los extremos de la regla`. Verificar que falle. Rojo verificado: `cambiarMiContrasena` responde `INTERNAL_SERVER_ERROR` con la contraseña de 8 bytes.
- [x] 1.20 Test (rojo): `CA-8: cambiarMiContrasena cierra todas las sesiones del usuario`. Verificar que falle. Rojo verificado: `cambiarMiContrasena` responde `INTERNAL_SERVER_ERROR` antes de comprobar las sesiones.
- [x] 1.21 Test (rojo): `CA-9: actualizarUsuario guarda el usuario y el nombre`. Verificar que falle. Rojo verificado: `actualizarUsuario` responde `INTERNAL_SERVER_ERROR`.
- [x] 1.22 Test (rojo): `CA-10: actualizarUsuario guarda un nombre null o vacío como null`. Verificar que falle. Rojo verificado: `actualizarUsuario` responde `INTERNAL_SERVER_ERROR` con el nombre `null`.
- [x] 1.23 Test (rojo): `CA-11: actualizarUsuario cambia la contraseña de otro usuario`. Verificar que falle. Rojo verificado: `actualizarUsuario` responde `INTERNAL_SERVER_ERROR`.
- [x] 1.24 Test (rojo): `CA-13: actualizarUsuario se permite sobre el propio ADMIN con la misma regla`. Verificar que falle. Rojo verificado: con la contraseña actual responde `INTERNAL_SERVER_ERROR` en vez de `BAD_USER_INPUT`.
- [x] 1.25 Test (rojo): `CA-20: actualizarUsuario cierra las sesiones del usuario afectado`. Con un caso por cada campo. Verificar que falle. Rojo verificado: `actualizarUsuario` responde `INTERNAL_SERVER_ERROR` en el caso de `usuario`.

## 2. Implementación

- [x] 2.1 Crear `src/services/errores.ts` con `ErrorDatosInvalidos`, y en `src/graphql/validacion.ts` el ayudante que lo traduce a `BAD_USER_INPUT`. Hecha: `src/services/errores.ts` y `traducirDatosInvalidos` en `validacion.ts`; `typecheck` con EXIT 0 en las dos configuraciones. Sin tests propios: se verifica en 2.2 a 2.4.
- [x] 2.2 En `src/services/usuarios.service.ts`, agregar la regla de contraseña y aplicarla en `cambiarPassword`, que además cierra las sesiones después de guardar. Verificar que CA-22 pase. Hecha: `cambiarPassword` aplica la regla de contraseña (dec. 54) y cierra las sesiones después de guardar; `validarContrasenaNueva` es interna. CA-22 en verde; CA-14 en verde (regresión); `typecheck` con EXIT 0; CA-28 de `administracion-graphql` en verde.
- [x] 2.3 En `actualizar`, aplicar la lista fija de claves, las reglas de `username`, `nombre` y `password`, la traducción del `23505` y el cierre de sesiones. Verificar que CA-23 pase, y que CA-26 a CA-28 de `administracion` sigan en verde. Hecha: `actualizar` aplica la lista fija de campos, las reglas de `username`, `nombre` y `password`, el `23505` traducido a `ErrorDatosInvalidos` y el cierre de sesiones cuando cambia `username`, `nombre` o `password`. CA-23 en verde; CA-14 y CA-22 en verde; CA-26 a CA-28 de `administracion-graphql` en verde; `administracion` 12 de 12; `typecheck` con EXIT 0. Quedaban en rojo CA-1 a 3, 6, 12, 15 a 19 y 21, hasta la 2.4.
- [x] 2.4 En `src/graphql/resolvers/mutation.ts`, agregar los dos resolvers. Verificar que CA-1 a CA-23 pasen, y que las suites de `administracion`, `autorizacion` y `sesion` sigan en verde. Hecha: cambiarMiContrasena y actualizarUsuario, con sus esquemas, en mutation.ts; sin cambios en el resto. CA-1 a CA-23 en verde; administracion-usuarios 9 de 9; administracion 12 de 12; autorizacion 20 de 20; sesion 10 de 10; test:node 109 de 109; test:seguridad 134 de 134; check:security 37/37; typecheck con EXIT 0.

## 3. Verificación final

- [x] 3.1 Correr `docker compose exec app npm run typecheck` y verificar que no haya errores. Verificar que no haya `any` en los archivos nuevos o modificados. Hecha: npm run typecheck con EXIT 0 en las dos configuraciones; sin any en errores.ts, validacion.ts, usuarios.service.ts, mutation.ts ni en los dos tests nuevos (grep con : any, as any, <any> y any como palabra).
- [x] 3.2 Correr `docker compose exec app npm test`. Esperado: los tests de 1.1 más los 9 de este change, en verde, incluido CA-2 de `infra-testing`. Hecha: npm test con EXIT 0; Node 109 de 109 y 0 fallos; Vitest 21 archivos y 238 tests en verde, incluido CA-2 de infra-testing; 0 usuarios sec_* en la base.
- [x] 3.3 Correr `docker compose exec app npm run test:seguridad`. Esperado: los tests de 1.1 más los 14 de este change, en verde. Comparar por nombre: no se pierde ni cambia de estado ninguno. Hecha: npm run test:seguridad con EXIT 0; 134 de 134 y 0 fallos. Los 120 tests de la línea de base de la 1.1 están presentes y en ok (comparados por nombre con los títulos del código en HEAD). La lista de nombres de la 1.1 no se conservó.
- [x] 3.4 Correr `docker compose exec app npm run check:security` y verificar que termine en ✔. Hecha: npm run check:security con EXIT 0; 37 de 37 críticos; 3 recomendados pendientes (AUTH-13, AUTH-15 y CFG-05).
- [x] 3.5 Reiniciar con `docker compose restart app` y verificar en el servidor real, sin sesión, que las dos mutaciones respondan `UNAUTHENTICATED` por GraphQL, sin cambiar ningún usuario. Hecha: docker compose restart app con EXIT 0 y app de nuevo arriba (salud ok); sin cookie, cambiarMiContrasena y actualizarUsuario responden UNAUTHENTICATED con data null, con datos válidos e inválidos (HTTP 200, errors[].extensions.code); la tabla usuarios no cambió (diff de antes y después sin diferencias).
- [x] 3.6 Verificar que no queden usuarios `sec_usr_*` ni sesiones de prueba. Si quedan, informarlo y no borrarlos sin confirmación. Hecha: 0 usuarios sec_usr_* y ninguna sesión de prueba (las sesiones viven en memoria y el reinicio de la 3.5 las vació). Quedan 4 usuarios func_* (ids 11 a 14) que deja tests/auth.test.ts, que no los borra al terminar. No son de este change; no se tocaron.

## Workflow follow-up

- Commits en este orden (AGENTS.md):
  1. `spec: administracion-usuarios`: dec. 54, proposal, spec, design y tareas.
  2. `test: administracion-usuarios (rojo)`: las dos suites, `package.json` y `approved-node-selections.json`.
  3. `feat: administracion-usuarios (verde)`: grupo 2.
- En el PR, indicar que el change toca validación, permisos, errores y sesiones, que cambia respuestas del REST (400 en vez de 404 o 500, y cierre de sesiones), y que se actualizó la referencia de suites de `infra-testing`.
- Avisar a quienes llevan la sección de cuenta (`frontend-admin`, CA-31 a CA-33, y `frontend-sesion`) sobre la política de contraseña y sobre el cierre de sesión después de cambiarla.

## Criterios → tareas

| CA | Test | Verde |
|---|---|---|
| CA-1 | 1.3 | 2.4 |
| CA-2 | 1.4 | 2.4 |
| CA-3 | 1.5 | 2.4 |
| CA-4 | 1.17 | 2.2 y 2.4 |
| CA-5 | 1.18 | 2.2 y 2.4 |
| CA-6 | 1.6 | 2.1, 2.2 y 2.4 |
| CA-7 | 1.19 | 2.2 y 2.4 |
| CA-8 | 1.20 | 2.2 y 2.4 |
| CA-9 | 1.21 | 2.3 y 2.4 |
| CA-10 | 1.22 | 2.3 y 2.4 |
| CA-11 | 1.23 | 2.3 y 2.4 |
| CA-12 | 1.7 | 2.1, 2.3 y 2.4 |
| CA-13 | 1.24 | 2.3 y 2.4 |
| CA-14 | 1.8 | ya protegido por el esquema |
| CA-15 | 1.9 | 2.4 |
| CA-16 | 1.10 | 2.4 |
| CA-17 | 1.11 | 2.1, 2.3 y 2.4 |
| CA-18 | 1.12 | 2.1, 2.3 y 2.4 |
| CA-19 | 1.13 | 2.1, 2.3 y 2.4 |
| CA-20 | 1.25 | 2.3 y 2.4 |
| CA-21 | 1.14 | 2.2 a 2.4 |
| CA-22 | 1.15 | 2.1 y 2.2 |
| CA-23 | 1.16 | 2.1 y 2.3 |
