# Proposal

## Why

La funcionalidad 9 de la consigna pide administrar usuarios, roles, el reporte por origen y la prueba de conexión por GraphQL, solo con rol ADMIN. El esquema ya declara las cuatro operaciones, pero no tienen resolver. Además, tres rutas REST de administración devuelven el hash de la contraseña (falla 11), y la prueba de conexión no tiene la lista blanca de hosts que pide la falla 20.

## What Changes

- `usuarios: [Usuario!]!`: devuelve todos los usuarios, ordenados por id. No trae la contraseña ni su hash.
- `cambiarRol(usuarioId: ID!, rol: Rol!): Usuario!`: cambia el rol de otro usuario.
  - Nadie puede cambiarse su propio rol (dec. 26, falla 19): `FORBIDDEN`, aunque pida el rol que ya tiene.
  - Id mal formado: `BAD_USER_INPUT`. Usuario inexistente: `NOT_FOUND`.
  - Un cambio aceptado cierra todas las sesiones del usuario afectado, que tiene que volver a iniciar sesión (dec. 44).
- `reportePorOrigen(origen: String, desde: String, hasta: String): [ReporteOrigen!]!`: una fila por producto vendido con variedad (dec. 4).
  - `origen` es `Brasil`, `Colombia` o `Etiopía`; omitido o `null`, trae los tres.
  - `desde` y `hasta` son fechas `AAAA-MM-DD`, en hora de Argentina y con los dos extremos incluidos (dec. 46). Son opcionales.
  - Los pedidos cancelados suman, igual que en el REST (dec. 46).
  - Origen o fecha inválidos, o `desde` posterior a `hasta`: `BAD_USER_INPUT`.
- `probarConexion(host: String!): ResultadoPing!`: ejecuta el ping sin shell, solo contra `proveedor.origen.com` y `127.0.0.1`, con un tiempo máximo de 10 segundos (dec. 43). Otro host: `BAD_USER_INPUT`, sin ejecutar nada.
- Las cuatro exigen rol ADMIN. Sin sesión: `UNAUTHENTICATED`. Otro rol: `FORBIDDEN`. El rol se controla antes de validar la entrada.
- REST: `GET /api/admin/usuarios`, `PUT /api/admin/usuarios/:id` y `POST /api/admin/cambiar-contrasena` dejan de devolver `password` (dec. 45, falla 11). El resto de la respuesta no cambia.
- Los criterios de aceptación son CA-1 a CA-28 en `specs/administracion/spec.md`.

Fuera de alcance:
- Las otras operaciones de administración del esquema: `facturacion`, `cantidadVendidaPorTipo`, `masVendido`, `ticketPromedio`, `crearProducto`, `actualizarProducto`, `eliminarProducto`, `actualizarUsuario` y `cambiarMiContrasena`.
- Retirar rutas REST o cambiar sus reglas, salvo quitar el hash.
- Migrar el panel (`frontend-admin`).
- Cambiar el esquema GraphQL o la base de datos.

## Capabilities

### New Capabilities
- `administracion`: usuarios, roles, reporte por origen y prueba de conexión por GraphQL para ADMIN, y respuestas REST de usuarios sin el hash de la contraseña.

### Modified Capabilities
Ninguna.

## Impact

- Depende de `servidor-graphql`, `autorizacion-rol` y `sesion`, ya integrados en `dev`, igual que `resenas`, que usa los mismos archivos de resolvers.
- Código:
  - resolvers en `src/graphql/resolvers/query.ts` y `mutation.ts`;
  - `src/services/usuarios.service.ts`: las funciones que usan esas tres rutas dejan de devolver `password`. `buscarPorUsername` y `autenticar`, que la necesitan para el login, no cambian;
  - `src/services/reportes.service.ts`: función nueva con filtros de fecha. `ventasPorVariedad`, que usa el REST, no cambia;
  - service nuevo para el ping, porque hoy la lógica está en `src/routes/admin.routes.ts`;
  - `src/middleware/sesion.ts`: función nueva que cierra las sesiones de un usuario.
- Reutiliza `requerirRol`, `validar` y el tipo `Usuario` de `src/graphql/resolvers/usuario.ts`.
- El panel actual no usa el campo `password` de esas respuestas, así que no cambia.
- Tests nuevos, con `node:test`: uno funcional en `npm test` y uno de seguridad en `test:seguridad`.
- Sin dependencias nuevas.
- Toca validación, permisos y errores: se tiene que revisar en conjunto.

## Riesgos

- **El REST permite saltear reglas nuevas.** Mientras siga montado:
  - un ADMIN puede cambiarse su propio rol por `PUT /api/admin/usuarios/:id`, y ese cambio no cierra sesiones;
  - `POST /api/admin/probar-conexion` acepta cualquier host con formato válido;
  - `/api/reportes` no exige sesión ni rol.
- **`check:security` no detecta la falta de lista blanca.** CMD-03 da ✔ porque encuentra esas palabras en un comentario de `admin.routes.ts`.
- **Sistema sin ADMIN.** Si dos ADMIN se quitan el rol mutuamente al mismo tiempo, puede no quedar ninguno. No se controla en este change.
- **Cancelados en lo facturado.** El reporte suma pedidos que no se cobraron.
- **`Int` de GraphQL.** `facturado` admite hasta 2.147.483.647. Un total mayor respondería `INTERNAL_SERVER_ERROR`.
