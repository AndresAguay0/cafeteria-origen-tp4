# Propuesta de reseñas públicas

## Why

El formulario del TP4 permite indicar el autor y el listado confunde fallos de carga con una colección vacía. La migración debe preservar la lectura pública, atribuir cada publicación a la sesión y proteger el borrador si cambia la identidad o se pierde una confirmación.

## What Changes

- Sustituir GET y POST de `/api/comentarios` por ConsultarResenas y PublicarResena mediante el cliente compartido. Retirar el autor editable y bloquear el envío sin sesión confirmada.
- Validar el listado completo antes de reemplazarlo. Permitir actualizarlo manualmente sin publicar. Conservar las tarjetas y la protección contra XSS del TP4.
- Validar texto y puntaje, impedir envíos simultáneos y separar la confirmación de la mutación del resultado de la recarga.
- Proteger en memoria el borrador y su aviso de incertidumbre según la identidad. Conservar carrito, catálogo, filtros y pedidos públicos.

## Capabilities

### New Capabilities

- `frontend-resenas` — Lectura, actualización y publicación segura de reseñas en el sitio público.

### Modified Capabilities

Ninguna. Se respeta el relevo previsto en CA-17 de frontend-sesion.

## Impact

La futura implementación afecta a `src/public/index.html` y `src/public/js/app.js`. Requiere cliente-graphql, el contrato publicado de frontend-sesion (PR #35 pendiente), el endpoint, los resolvers de reseñas y coordinación de pruebas con E. Se propone reservar eliminarResena para frontend-admin, sujeto al acuerdo del equipo. Quedan fuera fechas, paginación adicional, moderación y cambios en contratos compartidos, backend, schema o persistencia.
