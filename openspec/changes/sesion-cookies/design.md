# Design

## Context

Ver `proposal.md` (Why) y `specs/sesion-cookies/spec.md` (requisitos CA-1 a CA-9).

Estado actual (`dev`, `ae9dbbf`):
- `leerCookies` (`src/middleware/sesion.ts`) decodifica cada cookie con `decodeURIComponent`. Si una falla, lanza `URIError` y se pierden todas.
- `crearSesion` ignora ese `URIError` (dec. 40), y entonces no borra la sesión anterior.
- En GraphQL, `crearContexto` lee la sesión antes de ejecutar el resolver. Por eso `login` falla sin llegar a `crearSesion`: el `try/catch` de la dec. 40 solo protege al REST.
- En el logout por REST, el error sale de `proteccionCsrf`, antes del handler.

Comportamiento comprobado con `x=%`, sola o junto con `sid` en cualquier orden, y con `sid=%`:

| Operación | Hoy | Con este change |
|---|---|---|
| Login REST | 200, sin borrar la sesión anterior | 200, y la borra si llega una `sid` válida |
| Login GraphQL | 500 `INTERNAL_SERVER_ERROR` | 200, y la borra si llega una `sid` válida |
| Logout REST | 500 | 200; 403 si hay sesión y falta el token anti-CSRF |
| Logout GraphQL | 500 `INTERNAL_SERVER_ERROR` | 200, `true` |

## Goals / Non-Goals

**Goals:**
- Una cookie mal codificada no cambia el resultado de ninguna operación.
- GraphQL y REST se comportan igual, con un solo arreglo.

**Non-Goals:**
- Cambiar los atributos de la cookie `sid`, el control anti-CSRF o el límite de intentos.
- Agregar una dependencia para leer cookies.

## Decisions

### 1. El arreglo va en `leerCookies`

El `decodeURIComponent` de cada cookie va en su propio `try/catch`. Si lanza `URIError`, esa cookie no se agrega al resultado y el bucle sigue con la siguiente. Cualquier otro error se vuelve a lanzar, como en la dec. 40.

Es el único lugar por el que pasan el contexto de GraphQL, `proteccionCsrf`, `requiereSesion`, el login y el logout.

**Alternativas descartadas:**
- Un `try/catch` en cada lugar que lee la sesión: repite código, y la sesión válida que viaja junto a la cookie rota se seguiría perdiendo.
- Guardar el valor sin decodificar: con `sid=%` el resultado es el mismo, pero deja en el objeto un valor que nadie validó.
- Responder 400: una cookie ajena a la app le impediría al usuario iniciar sesión.

### 2. `crearSesion` sin `try/catch`

`destruirSesion(req)` ya no puede lanzar `URIError`, así que se quita el `try/catch` de la dec. 40. La dec. 47 lo registra. Dejarlo escondería un error futuro.

### 3. Cookies `sid` repetidas

Si llegan dos cookies `sid`, sigue valiendo la última que se pueda decodificar. Entre cookies bien codificadas es lo que ya pasa hoy.

### 4. Capability propia

La spec de `sesion` todavía no está archivada. Una capability nueva, `sesion-cookies`, no depende del orden de archivado y cubre también las rutas REST. Los requirements de `sesion` no cambian.

### 5. Tests

Un archivo nuevo, `tests/seguridad-sesion-cookies.test.ts`, en `test:seguridad`.
- No van en `seguridad-sesion-graphql.test.ts` porque ahí CA-3 a CA-9 ya nombran criterios de `sesion`.
- Usa la app real y un usuario de prueba `sec_*`, que se borra al terminar. Todos los logins son válidos: no suman intentos fallidos.
- Las sesiones previas se arman en el `Map` `sesiones`, como en `seguridad-resenas-rest.test.ts`, y se borran al terminar.
- CA-3 y CA-5 pasan desde el principio: son de no regresión. Los demás empiezan en rojo.

La suite nueva obliga a actualizar `tests/vitest/fixtures/approved-node-selections.json` (`security` pasa de 9 a 10 y `root` de 20 a 21). No es cambiar un test para que pase: es la referencia que CA-2 de `infra-testing` compara con `package.json` y con el inventario real.

## Risks / Trade-offs

- **Alcance:** `leerCookies` la usa toda la API. Con una cookie rota y una `sid` válida, las rutas protegidas pasan de 500 a reconocer la sesión. El rol y el token anti-CSRF se siguen controlando (CA-9).
- **Vitest en el contenedor:** la imagen no incluye `vitest.config.ts` ni `tsconfig.vitest.json`, porque el Dockerfile no los copia. `npm test` y `typecheck` pueden fallar ahí por esa causa, ajena a este change. Hay que resolverlo, en otro PR, antes de la verificación final.
