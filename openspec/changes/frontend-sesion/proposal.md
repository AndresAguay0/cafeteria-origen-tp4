## Why

El sitio público necesita identificar al autor de una reseña. El panel del TP4 intenta cargar datos privados al reconocer cualquier sesión y puede anunciar un cierre sin confirmación. Ambas pantallas necesitan distinguir ausencia de sesión, falta de permisos y fallos de comunicación.

## What Changes

- Compartir la sesión mediante `src/public/js/sesion.js`. Migrar la autenticación del panel y ofrecer una sección integrada desde la navegación y las reseñas, sin exponer credenciales.
- Validar la identidad recuperada. Proponer al equipo el panel completo para ADMIN, la barra de lectura para MOZO y los cambios de estado para BARISTA y ADMIN.
- Conservar el carrito y el trabajo público. Retirar datos privados si la sesión no se verifica. Excluir mutuamente login y logout e impedir que resultados anteriores actualicen la interfaz.
- Bloquear la publicación REST heredada hasta el relevo seguro por `frontend-resenas` para cualquier rol autenticado. Conservar el borrador en memoria ante fallos o expiración y borrarlo al confirmar la salida o cambiar de cuenta.

## Capabilities

### New Capabilities

- `frontend-sesion` — Inicio, recuperación y cierre de sesión en el navegador, con tratamiento de errores y permisos de presentación.

### Modified Capabilities

Ninguna.

## Impact

La futura implementación afecta a `src/public/index.html`, `src/public/admin.html` y sus scripts. Depende de `consultar`, del endpoint y los resolvers de B y de Vitest y DOM con E. Coordinar CSRF y excepciones REST con B y C. Quedan fuera los cambios de schema o contratos compartidos, la subida de imágenes, la publicación GraphQL de reseñas, la cola y la gestión administrativa. Una futura sección de cuenta ofrecerá cambio de contraseña propia a todos los roles autenticados (decisión 29).
