# Proposal

## Why

Una cookie mal codificada (por ejemplo `x=%`), que puede ser ajena a la app, hace que `leerCookies` lance `URIError`. Con esa cookie, el login y el logout por GraphQL y el logout por REST responden 500. El login por REST responde 200, pero no borra la sesión anterior. La dec. 40 dejó la corrección pendiente; la dec. 47 la define.

## What Changes

- `leerCookies` ignora solo la cookie que no se puede decodificar y sigue leyendo las demás.
- El login y el logout responden igual que si esa cookie no estuviera, por GraphQL y por REST.
- El login vuelve a borrar la sesión anterior aunque haya una cookie mal codificada (dec. 32).
- Las demás rutas que leen la sesión, como `GET /api/auth/yo`, `GET /api/auth/csrf-token` y la query `yo`, dejan de responder 500 por esa causa.
- Se quita el `try/catch` de `crearSesion` (dec. 40), que ya no hace falta.
- Se agrega la dec. 47 a `decisiones.md`.
- Los criterios de aceptación son CA-1 a CA-9 en `specs/sesion-cookies/spec.md`.

Fuera de alcance:
- Cambiar los atributos, el nombre o la duración de la cookie `sid`.
- Cambiar el control anti-CSRF, el límite de intentos de login o `formatError`.
- Reemplazar `leerCookies` por una dependencia.

## Capabilities

### New Capabilities
- `sesion-cookies`: lectura de las cookies de la petición cuando alguna está mal codificada, para GraphQL y REST.

### Modified Capabilities

Ninguna. Los requirements de `sesion` no cambian.

## Impact

- Código: `src/middleware/sesion.ts` (`leerCookies` y `crearSesion`).
- Tests: una suite nueva, `tests/seguridad-sesion-cookies.test.ts`, en `test:seguridad` de `package.json`.
- Referencia de suites: se agrega a `security` y a `root` en `tests/vitest/fixtures/approved-node-selections.json`, en el mismo PR. Sin eso, CA-2 de `infra-testing` falla y `npm test` queda en rojo.
- Sin cambios en el esquema GraphQL, la base, el front ni las dependencias.
- Toca la sesión, los permisos y los errores de toda la API: se tiene que revisar en conjunto.
