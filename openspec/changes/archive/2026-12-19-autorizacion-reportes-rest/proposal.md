# Proposal

## Why

Las cinco rutas de `/api/reportes` no controlan la sesión ni el rol: cualquiera que llegue a la API puede ver la facturación, las unidades vendidas por tipo, el producto más vendido, el ticket promedio y las ventas por variedad. Por GraphQL, los reportes ya exigen ADMIN (dec. 13, changes `administracion` y `administracion-reportes`), así que el REST permite saltear esa regla (falla 18).

## What Changes

- Las cinco rutas GET de `/api/reportes` exigen sesión y rol ADMIN: `facturacion`, `cantidad-vendida`, `mas-vendido`, `ticket-promedio` y `ventas-por-variedad`. Sin sesión: 401. Con una sesión de CLIENTE, MOZO o BARISTA: 403.
- Para ADMIN no cambia nada: 200 con el mismo cuerpo que hoy.
- Los criterios de aceptación son CA-1 a CA-3 en `specs/autorizacion-reportes-rest/spec.md`.
- Tres tests existentes piden los reportes REST sin sesión. Pasan a mandar una sesión de ADMIN, por este change (design, sección 3):
  - `tests/reportes.test.ts`: los cinco tests de `describe('Reportes')`.
  - `tests/reportes-graphql.test.ts`, CA-12 de `administracion-reportes`. Su escenario ya dice "un ADMIN con sesión"; el test no la manda en las peticiones REST. El escenario no cambia.
  - `tests/seguridad.test.ts`, "el reporte por origen NO filtra otras tablas con UNION". Sin sesión pasaría con un 401, sin llegar a la consulta.

Fuera de alcance:
- `/api/pedidos` y las demás rutas REST.
- Retirar `/api/reportes` o migrar el panel a los reportes por GraphQL (`frontend-admin`).
- Cambiar las respuestas o los filtros del REST, o `reportes.service.ts`.
- Cambiar el esquema GraphQL, la base o las dependencias.

## Capabilities

### New Capabilities
- `autorizacion-reportes-rest`: permisos de las rutas REST de reportes mientras sigan montadas.

### Modified Capabilities
Ninguna. CA-12 de `administracion-reportes` no cambia.

## Impact

- Código: `src/routes/reportes.routes.ts`. Reutiliza `requiereSesion` y `requiereRol` (`src/middleware/auth.ts`).
- Panel: `src/public/js/admin.js` llama a las cinco rutas solo con un usuario ADMIN, y `fetch` manda la cookie porque es del mismo origen. No necesita cambios.
- Tests: los tres de arriba y un archivo nuevo en `test:seguridad`.
- Sin cambios en el esquema GraphQL, la base ni las dependencias.
- Toca permisos: se tiene que revisar en conjunto.

## Riesgos

- **Sesión vencida con el panel abierto:** los reportes responden 401 y sus tarjetas quedan sin datos hasta volver a iniciar sesión. Antes se mostraban igual. No se corrige acá: es parte de `frontend-admin`.
- **Clientes externos:** quien use estas rutas sin sesión deja de recibir datos. En el repo no hay ninguno, salvo los tests de arriba.
