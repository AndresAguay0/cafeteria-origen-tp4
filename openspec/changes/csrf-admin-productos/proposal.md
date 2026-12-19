# Proposal

## Why

`POST /api/admin/productos`, `PUT /api/admin/productos/:id` y `DELETE /api/admin/productos/:id` cambian el catálogo y pasan por `proteccionCsrf` (`src/routes/admin.routes.ts`, línea 16), pero ningún test comprueba que esa protección funcione en estas rutas (hallazgo H5). El único test de CSRF es el de `tests/seguridad.test.ts:306`: prueba solo `POST /api/pedidos` y acepta cualquier estado `>= 400` como rechazo. Si alguien quita o mueve el `router.use(proteccionCsrf)`, o cambia `src/middleware/csrf.ts`, ningún test falla y el panel queda expuesto a CSRF (falla 8).

## What Changes

- Se agregan tests de seguridad de CSRF para las tres rutas de escritura de productos: sin token, con token incorrecto, con `Origin` ajeno y con token válido y mismo origen.
- Cada rechazo se comprueba con el status 403 y el mensaje exacto del middleware: `Token anti-CSRF inválido o faltante.` u `Origen no permitido (CSRF).`. Así se distingue del 403 de `requiereRol`.
- Los rechazos se hacen sobre un producto existente (PUT y DELETE) o con un body válido (POST), y se comprueba que la base no cambie. Así una falla del CSRF se ve como un cambio y no queda tapada por un 404.
- El caso válido muestra que la petición pasa el CSRF sin cambiar la base: 404 con un id inexistente en PUT y DELETE, y 400 con un body inválido (dec. 55) en POST.
- Casos extra: `Referer` ajeno sin `Origin`, `Origin` ajeno sin sesión y token de otra sesión.
- Los criterios de aceptación son CA-1 a CA-15 en `specs/csrf-admin-productos/spec.md`.

Fuera de alcance:
- H1: el panel (`public/`) no manda el token. Es un problema del front y va en otro change. Estos tests arman la sesión y el token en el servidor, así que pasan aunque H1 siga abierta.
- Cambiar `src/middleware/csrf.ts`, `src/routes/admin.routes.ts` o cualquier otro archivo de `src/`. Se espera que los tests pasen con el código actual.
- El helper `borrar` de `tests/helpers.ts`, que manda el token en la query (`?_csrf=`), un lugar que el middleware no lee.
- Las demás rutas de escritura del admin (usuarios, contraseña, subida de archivos) y el test existente de `tests/seguridad.test.ts`.
- CSRF de GraphQL, que cubre `csrfPrevention` de Apollo (dec. 34).

## Capabilities

### New Capabilities
- `csrf-admin-productos`: las rutas REST de escritura de productos rechazan las peticiones sin token anti-CSRF válido o de otro origen, y dejan pasar las válidas.

### Modified Capabilities

Ninguna.

## Impact

- Test nuevo: `tests/seguridad-csrf-admin-productos.test.ts`, en `test:seguridad`. Sigue el patrón de `tests/seguridad-administracion-productos.test.ts`: sesiones en el `Map` `sesiones` con un `csrfToken` conocido, productos y usuarios con prefijo, `instantanea()` para comparar la base y limpieza en `after`.
- Referencia de suites: el test nuevo se agrega a `tests/vitest/fixtures/approved-node-selections.json` en el mismo PR. `security` pasa de 14 a 15 y `root` de 37 a 38; `functional` no cambia.
- Sin cambios en `src/`, el esquema GraphQL, la base ni las dependencias.
- Toca seguridad (CSRF y permisos): se tiene que revisar en conjunto.

## Riesgos

- **Host fijado a mano:** supertest usa un puerto al azar, así que los tests fijan `Host` y `Origin` (por ejemplo `localhost` y `http://localhost`). Si el middleware empieza a comparar contra un origen configurado en lugar del `Host`, hay que actualizar la spec y los tests.
- **Conteo del fixture:** los números de `security` y `root` en `approved-node-selections.json` dependen del orden de merge con `login-tiempo-uniforme`. El conteo final se ajusta después del último merge.
- **Si un test falla con el código actual,** es un hallazgo de seguridad y no un error del test. Se documenta y se corrige en un change aparte, sin modificar el test.
