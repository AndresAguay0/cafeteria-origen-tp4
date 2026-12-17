# Proposal

## Why

`DELETE /api/comentarios/:id` no controla la sesión ni el rol: cualquiera que llegue a la API puede borrar cualquier reseña. Por GraphQL, `eliminarResena` ya exige ADMIN, así que el REST permite saltear esa regla (falla 18). El change `resenas` dejó el punto pendiente de una decisión del grupo, que es la dec. 41.

## What Changes

- `DELETE /api/comentarios/:id` exige sesión y rol ADMIN. Sin sesión: 401. Con otro rol: 403. Los dos se controlan antes de validar el id.
- Para ADMIN no cambia nada: 200 con la reseña borrada, 400 con un id inválido y 404 si la reseña no existe. Sigue haciendo falta el token anti-CSRF.
- Se modifica el requirement "REST de reseñas sin cambios" de `resenas`: pasa a cubrir solo leer y publicar. CA-25 y su test no cambian.
- Los criterios de aceptación son CA-1 a CA-5 en `specs/resenas-rest/spec.md`.

Fuera de alcance:
- Exigir sesión para publicar por REST. El formulario actual del sitio publica sin sesión.
- Retirar `/api/comentarios`. Se hace cuando el sitio use GraphQL.
- Las demás rutas REST sin control, como `/api/reportes` y `/api/pedidos`.

## Capabilities

### New Capabilities
- `resenas-rest`: permisos para borrar reseñas por la ruta REST mientras siga montada.

### Modified Capabilities
- `resenas`: el requirement "REST de reseñas sin cambios" deja afuera el borrado. El change `resenas` no se edita; hay que archivarlo antes que este.

## Impact

- Código: `src/routes/comentarios.routes.ts`, solo la ruta DELETE. Reutiliza `requiereSesion` y `requiereRol` (`src/middleware/auth.ts`).
- Ni el sitio ni el panel usan esa ruta.
- Sin cambios en el esquema GraphQL, la base ni las dependencias.
- Toca permisos: se tiene que revisar en conjunto.

## Riesgos

- **Publicar por REST sigue abierto:** sin sesión, con cualquier autor y hasta 1000 caracteres. Es el riesgo que acepta la dec. 41 hasta migrar el sitio.
