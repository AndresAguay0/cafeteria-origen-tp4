# Proposal

## Why

La API GraphQL reemplaza al REST del TP4. En GraphQL todo entra por un único endpoint, así que los controles por ruta (`requiereSesion` y `requiereRol` en `admin.routes.ts` y `debug.routes.ts`) dejan de servir. Además, el REST tiene operaciones sensibles sin ningún control: los reportes (dec. 13), el listado y el detalle de pedidos (VUL-28 en `VULNERABILIDADES.md`, falla 30 en la consigna GraphQL), el cambio de estado de pedidos y el borrado de reseñas. Este change define en un solo lugar quién puede hacer cada operación y con qué error se rechaza, antes de escribir los resolvers.

## What Changes

- Contexto GraphQL por request con el usuario de la sesión (`UsuarioSesion | null`), obtenido con `obtenerSesion(req)`.
- Funciones de autorización que lanzan `GraphQLError` con `extensions.code`: `UNAUTHENTICATED` sin sesión y `FORBIDDEN` con un rol no permitido. Los mensajes van en castellano.
- Matriz de autorización:
  - **Públicas:** `productos`, `producto`, `variedades`, `resenas`, `pedido`, `yo` (devuelve `null` sin sesión, dec. 6), `login` y `logout`.
  - **`crearPedido`:** pública, sin sesión ni rol. `mesaId` y `cliente` son opcionales (dec. 23); sin `mesaId`, el pedido es para retirar.
  - **Con sesión y cualquier rol:** `crearResena` (dec. 21) y `cambiarMiContrasena` (dec. 29, **cambio respecto del REST**, donde solo la usaba ADMIN).
  - **BARISTA, MOZO y ADMIN:** `pedidos`, `Mesa.pedidos` (dec. 28) y el campo `Pedido.cliente` (dec. 2).
  - **BARISTA y ADMIN:** `cambiarEstadoPedido`.
  - **ADMIN:** `usuarios`, los cinco reportes (dec. 13, **corrección nueva**), `eliminarResena`, `crearProducto`, `actualizarProducto`, `eliminarProducto`, `actualizarUsuario` (dec. 5 y 7; ver design.md), `cambiarRol` (nadie cambia su propio rol, dec. 26) y `probarConexion`.
- Los criterios de aceptación de cada fila de la matriz se especifican como CA-N en `specs/autorizacion/spec.md`.
- Las restricciones de implementación (actualizarUsuario no acepta rol; el control de rol precede a la validación) se detallan en design.md.

Fuera de alcance:
- Implementar los resolvers. Cada uno aplica su control cuando se implementa, y sus tests citan los CA-N de esta spec.
- La UI del panel ante `FORBIDDEN` (change D).
- Login, sesión, CSRF y rate limiting por GraphQL.

## Capabilities

### New Capabilities
- `autorizacion`: quién puede ejecutar cada query, mutación y campo sensible de la API GraphQL, y cómo se rechaza una petición sin sesión o con un rol no permitido.

### Modified Capabilities
Ninguna, porque no hay specs previas.

## Impact

- Código nuevo: `src/graphql/contexto.ts` y `src/graphql/seguridad.ts`, que hoy están vacíos.
- Reutiliza `obtenerSesion` (`src/middleware/sesion.ts`) y los tipos `Rol` y `UsuarioSesion` (`src/tipos.ts`).
- Dependencia: `graphql` 16, para `GraphQLError`. Ya declarada en `package.json` (commit `chore: agrega graphql 16 como dependencia`).
- Tests: los de este change son unitarios de `requerirSesion`, `requerirRol`, `tieneRol` y `formatError`, en un archivo nuevo en `tests/` que se agrega al script `npm test`. Los CA-N se verifican en el change de cada resolver.
- Los resolvers futuros dependen de este change.
- **Dependencia de D:** el panel tiene que tolerar `FORBIDDEN` por sección. `admin.js:cargarTodo()` pide reportes y usuarios para cualquier rol, así que un BARISTA va a recibir `FORBIDDEN` en esas secciones. Este change no especifica la UI.
- Se tiene que revisar en conjunto, porque toca permisos y errores.
