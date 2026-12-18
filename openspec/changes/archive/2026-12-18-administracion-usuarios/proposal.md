# Proposal

## Why

La sección de cuenta propuesta en `frontend-admin` (CA-31 a CA-33) necesita `cambiarMiContrasena` para que cualquier rol con sesión cambie su contraseña. El esquema también declara `actualizarUsuario`, que convive con `cambiarRol` (dec. 7); ningún front la usa, porque el panel nunca la invoca (CA-27 de `frontend-admin`). Sin resolver, las dos responden `INTERNAL_SERVER_ERROR` con cualquier sesión y también sin sesión. El REST cambia contraseñas sin ninguna regla: solo controla que la nueva no esté vacía. Además, ni una contraseña cambiada ni un usuario editado cierran las sesiones abiertas.

## What Changes

- `cambiarMiContrasena` responde por GraphQL con sesión y cualquier rol, y cambia solo la contraseña propia (dec. 29).
- `actualizarUsuario` responde por GraphQL solo con rol ADMIN. Cambia `usuario`, `nombre` y `contrasena`, y no acepta `rol` (dec. 5 y 7).
- Regla de contraseña común (dec. 54): de 8 a 72 bytes en UTF-8, al menos una letra y un dígito, distinta del usuario sin distinguir mayúsculas y distinta de la contraseña actual.
- Cambiar la contraseña cierra todas las sesiones del usuario, incluida la de la petición. Cambiar `usuario` o `nombre` también las cierra, con el mismo criterio que la dec. 44.
- La regla y el cierre de sesiones van en el service, así que también los aplican `POST /api/admin/cambiar-contrasena` y `PUT /api/admin/usuarios/:id` mientras exista el REST.
- Se agrega la dec. 54 a `decisiones.md`.
- Los criterios de aceptación son CA-1 a CA-23 en `specs/administracion-usuarios/spec.md`.

Fuera de alcance:
- Pedir la contraseña actual en `cambiarMiContrasena`. Requiere cambiar el esquema y una spec aprobada. Hasta entonces, quien tenga una sesión ajena puede cambiar la contraseña.
- Cambiar el esquema, la base o las dependencias.
- Otras reglas para `usuario`, además de no ser `null`, vacío ni repetido.
- Exigir la regla a las contraseñas que ya están guardadas, incluidas las de la carga inicial (AUTH-13).
- Cerrar sesiones al cambiar el rol por REST. La dec. 44 rige para GraphQL.
- La sección de cuenta, que está en `frontend-admin` (CA-31 a CA-33) y se coordina con `frontend-sesion`.

## Capabilities

### New Capabilities
- `administracion-usuarios`: cambio de la contraseña propia y edición de usuarios por GraphQL, con la regla de contraseña y el cierre de sesiones, que también rigen en el REST.

### Modified Capabilities

Ninguna. La spec de `autorizacion` ya exige sesión en `cambiarMiContrasena` y ADMIN en `actualizarUsuario`. CA-4 cubre su CA-13, que no tenía test.

## Impact

- Código: `src/services/usuarios.service.ts`, `src/services/errores.ts` (nuevo), `src/graphql/validacion.ts` y `src/graphql/resolvers/mutation.ts`.
- REST, sin cambiar las rutas:
  - `POST /api/admin/cambiar-contrasena` responde 400 con una contraseña que no cumple la regla. Si la acepta, cierra todas las sesiones del usuario. La página actual del panel (`admin.js`) usa esta ruta: después de un cambio, su siguiente petición recibe 401.
  - `PUT /api/admin/usuarios/:id` responde 400 en cuatro casos: un cuerpo sin cambios (hoy 404), un `username` vacío, un `username` repetido (hoy 500) y una contraseña que no cumple la regla. Si cambia `username`, `nombre` o `password`, cierra las sesiones del usuario.
- Coordinación: con la sección de cuenta, un cambio de contraseña exitoso deja sin sesión a la página, que tiene que pedir un nuevo inicio de sesión sin hacerlo sola (CA-33 de `frontend-admin`).
- Tests: dos suites nuevas, `tests/administracion-usuarios.test.ts` en `test:node` y `tests/seguridad-administracion-usuarios.test.ts` en `test:seguridad`. CA-27 y CA-28 de `administracion` usan contraseñas que cumplen la regla, así que no cambian.
- Referencia de suites: las dos se agregan a `tests/vitest/fixtures/approved-node-selections.json` en el mismo PR. `functional` pasa de 10 a 11, `security` de 12 a 13 y `root` de 24 a 26.
- Toca validación, permisos, errores y sesiones: se tiene que revisar en conjunto.
