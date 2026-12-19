# Proposal

## Why

La consigna ubica la subida de imágenes del panel en `POST /api/admin/imagenes`, pero el backend heredado del TP4 la sirve en `POST /api/admin/subir-archivo` (`src/routes/admin.routes.ts`, línea 293). Los changes `frontend-admin` (design, punto 20) y `frontend-sesion` (design) dejaron pendiente resolver esa diferencia. Este change la resuelve del lado del backend: la ruta pasa a llamarse como dice la consigna, sin cambiar sus validaciones ni sus respuestas.

## What Changes

- La subida de imágenes del panel pasa a `POST /api/admin/imagenes`, con las mismas validaciones, mensajes y respuesta de hoy: JSON `{ nombre, contenidoBase64 }`; PNG, JPEG o WEBP de hasta 700 KiB; extensión igual al contenido; nombre aleatorio; `201 { mensaje, url, bytes }`.
- `POST /api/admin/subir-archivo` deja de existir. Con sesión ADMIN y token anti-CSRF válido responde 404 `Ruta no encontrada.`, el mismo 404 de cualquier ruta inexistente de `/api`.
- La ruta nueva sigue detrás de `proteccionCsrf`, `requiereSesion` y `requiereRol('admin')`.
- El test existente de `tests/seguridad.test.ts` ("no se aceptan archivos ejecutables ni se escribe fuera de uploads") cambia la URL a `/api/admin/imagenes`. Es parte de esta spec: no cambia lo que comprueba, solo la ruta.
- Los criterios de aceptación son CA-1 a CA-12 en `specs/imagenes-ruta/spec.md`.

Fuera de alcance:
- `src/public/js/admin.js` (línea 438, `postJSON('/admin/subir-archivo', ...)`). La URL del panel la cambia Valentina en su PR de CSRF del panel. Hasta que ese PR entre, la subida desde el panel responde 404.
- Cambiar las validaciones, los mensajes, el límite de 700 KiB, la carpeta de subidas o `express.static('/uploads')`.
- El `express.json({ limit: '8mb' })` de la ruta, que no tiene efecto porque el parser global de `src/app.ts` (1 MB) lee el cuerpo antes. Se conserva tal cual.
- Mover la lógica de la subida a `services/`.
- GraphQL: el esquema no cambia.

## Capabilities

### New Capabilities
- `imagenes-ruta`: la subida de imágenes del panel se hace en `POST /api/admin/imagenes`, y `POST /api/admin/subir-archivo` ya no existe.

### Modified Capabilities

Ninguna.

## Impact

- `src/routes/admin.routes.ts`: cambia el path de la ruta y su comentario. Nada más.
- Test nuevo: `tests/seguridad-imagenes-ruta.test.ts`, en `test:seguridad`. Sigue el patrón de `tests/seguridad-csrf-admin-productos.test.ts`: sesiones en el `Map` `sesiones` con un `csrfToken` conocido, `Host` y `Origin` fijados a mano, usuarios con prefijo y limpieza en `after`. Para los rechazos, compara los archivos de `config.uploadsDir` antes y después. Borra los archivos que crea.
- `tests/seguridad.test.ts`: la URL del test de subida (líneas 435 y 457).
- `tests/vitest/fixtures/approved-node-selections.json`: `security` pasa de 16 a 17 y `root`, de 44 a 45; `functional` no cambia (valores medidos sobre `dev` en `ecf30c4`).
- Sin cambios en el esquema GraphQL, la base ni las dependencias.
- Toca validación, permisos y CSRF de una ruta de escritura: hay que revisarlo junto con el resto.

## Riesgos

- **Orden de merge con el PR del panel:** la subida del panel ya da 403 por H1, así que el orden de merge no empeora nada. El cambio de código se mergea el mismo día que el PR del panel de Valentina, o justo antes; el panel queda en 404 solo entre los dos merges.
- **Conteo del fixture:** los números de `security` y `root` dependen del orden de merge con otros changes. El conteo final se ajusta después del último merge.
- **Un test de validación que falle con la ruta nueva** es un hallazgo, no un error del test. Se documenta y se corrige en un change aparte, sin modificar el test.
