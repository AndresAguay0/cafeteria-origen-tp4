# Design

## Context

Ver `proposal.md` (Why) y `specs/resenas-rest/spec.md` (requisitos CA-1 a CA-5).

Estado actual (rama `feat/resenas-rest-admin`, desde `dev`, con `resenas` y `administracion` ya integrados):
- `src/routes/comentarios.routes.ts` aplica `proteccionCsrf` a todo el router. El DELETE valida el id y borra, sin controlar la sesión ni el rol.
- `proteccionCsrf` (`src/middleware/csrf.ts`) solo pide el token si hay sesión: sin sesión, la petición pasa.
- `requiereSesion` y `requiereRol` (`src/middleware/auth.ts`) ya existen y los usa `src/routes/admin.routes.ts`. Responden 401 `Necesitás iniciar sesión.` y 403 `No tenés permisos para esta operación.`.

## Goals / Non-Goals

**Goals:**
- Solo un ADMIN puede borrar reseñas por REST.
- Las respuestas que recibe un ADMIN no cambian.

**Non-Goals:**
- Cambiar el GET o el POST de `/api/comentarios`, o retirar la ruta.
- Cambiar el service, el esquema GraphQL, la base o las dependencias.

## Decisions

### 1. Control en la ruta DELETE

`router.delete('/:id', requiereSesion, requiereRol('admin'), ...)`. Los dos middlewares corren antes que el handler, así que el control va antes de validar el id (CA-1 y CA-2). Se quita el comentario `FALLA: sin verificación de rol`, que deja de ser cierto.

**Alternativa descartada:** `router.use(requiereSesion, requiereRol('admin'))`, como en `admin.routes.ts`. También cerraría el GET y el POST, que el sitio usa sin sesión.

### 2. Orden con el control anti-CSRF

`proteccionCsrf` sigue primero, porque está en el router:

| Petición | Respuesta |
|---|---|
| Sin sesión | 401 |
| Con sesión, sin token válido, con cualquier rol | 403 `Token anti-CSRF inválido o faltante.` |
| Con sesión y token, sin rol ADMIN | 403 `No tenés permisos para esta operación.` |
| ADMIN con token | 200, 400 o 404, como hasta ahora |

Hay dos 403 distintos. Por eso CA-2 y CA-5 comprueban el mensaje exacto, además del estado.

### 3. Tests

Un archivo nuevo, `tests/seguridad-resenas-rest.test.ts`, en `test:seguridad`, con los cinco criterios.
- Las sesiones se arman en el `Map` `sesiones`, como en `seguridad-resenas-graphql.test.ts`.
- El token va en la cabecera `x-csrf-token`. No se usa el helper de DELETE de `tests/helpers.ts`: lo manda en la URL, donde `proteccionCsrf` no lo lee, y toda petición con sesión terminaría en el 403 anti-CSRF.
- Las reseñas se insertan por SQL y se borran al terminar, por id.

### 4. Delta de `resenas`

El requirement "REST de reseñas sin cambios" se modifica con un delta `MODIFIED`, con su nombre original. CA-25 se copia completo porque `MODIFIED` reemplaza todo el requirement.

## Risks / Trade-offs

- **Orden de archivado:** el delta `MODIFIED` necesita que el requirement ya esté en `openspec/specs/`. Hay que archivar `resenas` antes que este change.
- **Publicar por REST sigue abierto:** riesgo aceptado en la dec. 41 hasta migrar el sitio.
- **Id mayor que 2147483647:** el REST responde 500, porque el valor no entra en la columna. Ya pasaba. Con este change solo lo puede provocar un ADMIN; no se corrige acá.
