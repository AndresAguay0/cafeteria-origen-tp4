# Proposal

## Why

El esquema declara `crearProducto`, `actualizarProducto` y `eliminarProducto`, solo para ADMIN, pero `src/graphql/resolvers/mutation.ts` no tiene sus resolvers: hoy responden `INTERNAL_SERVER_ERROR`. El service que usan el REST y el panel no valida nada: acepta un nombre vacío, precios decimales o negativos, gramos negativos, cualquier tipo y cualquier variedad. Además, `actualizar` pisa con `null`, 0 o `activo = true` todo lo que no se envía, así que una edición del panel reactiva un producto dado de baja.

## What Changes

- `crearProducto`, `actualizarProducto` y `eliminarProducto` responden por GraphQL solo con rol ADMIN. El rol se controla antes de validar.
- Reglas de datos (dec. 55):
  - El `nombre` se recorta antes de validar, se guarda recortado y no puede quedar vacío.
  - El nombre no puede ser igual al de otro producto, sin distinguir mayúsculas.
  - `precioBase` es un entero de 1 a 99.999.999, y `precioPorGramo`, un entero de 0 a 99.999.999.
  - `gramosCafe` es un entero de 0 a 2.147.483.647, o `null`.
  - `variedad` es `Brasil`, `Colombia`, `Etiopía` o `null`.
  - En el REST, `tipo` es `espresso`, `filtrado` o `pasteleria`.
- Un nombre repetido es un conflicto: 409 en el REST y `BAD_USER_INPUT` por GraphQL. Los demás rechazos son 400 en el REST y `BAD_USER_INPUT` por GraphQL.
- `actualizarProducto` es parcial: cambia solo los campos enviados.
- `eliminarProducto` es una baja lógica: deja `activo = false`, devuelve `true` y es idempotente. No borra la fila ni se bloquea por pedidos.
- Las reglas van en el service, así que también rigen en `POST` y `PUT /api/admin/productos` mientras exista el REST.
- Se agrega la dec. 55 a `decisiones.md`.
- Los criterios de aceptación son CA-1 a CA-24 en `specs/administracion-productos/spec.md`.

Fuera de alcance:
- Cambiar el esquema, la base o las dependencias. El `UNIQUE` de la base sigue distinguiendo mayúsculas; el control sin distinguirlas lo hace el service.
- Validar `tamanio` y `descripcion`, además de su tipo.
- Borrar productos de la base.
- El formulario del panel nuevo, que está en `frontend-admin`.

## Capabilities

### New Capabilities
- `administracion-productos`: alta, edición parcial y baja lógica de productos por GraphQL, con las reglas de nombre, precio, gramos, tipo y variedad, que también rigen en el REST.

### Modified Capabilities

Ninguna. La spec de `autorizacion` ya exige ADMIN en las tres operaciones.

## Impact

- Código:
  - `src/services/catalogo.service.ts`.
  - `src/services/errores.ts`, que suma `ErrorConflicto` (409).
  - `src/graphql/validacion.ts`, porque `traducirDatosInvalidos` también traduce `ErrorConflicto` a `BAD_USER_INPUT`.
  - `src/graphql/resolvers/producto.ts` y `src/graphql/resolvers/mutation.ts`.
- REST, sin cambiar las rutas:
  - `PUT /api/admin/productos/:id` deja de pisar los campos omitidos, `activo` incluido. Es un cambio de comportamiento: hoy un `PUT` sin `activo` reactiva el producto.
  - `POST` y `PUT` responden 400 en estos casos: un nombre vacío, precios o gramos fuera de regla o decimales, un tipo o una variedad desconocidos, y un `PUT` sin campos.
  - `POST` y `PUT` responden 409 con un nombre repetido, también si solo cambian las mayúsculas. Hoy el `POST` responde 409 solo si el nombre es idéntico, y el `PUT` responde 500.
  - `DELETE` no cambia: ya es una baja lógica.
- Panel actual (`admin.js`): envía `precio_base` 0 si el campo está vacío y acepta decimales. Esos casos pasan a 400, y el panel muestra el mensaje del REST.
- Coordinación: `frontend-admin` (design, punto 11) ya espera la baja lógica y una edición que omite lo que no cambia.
- Tests: dos suites nuevas, `tests/administracion-productos.test.ts` en `test:node` y `tests/seguridad-administracion-productos.test.ts` en `test:seguridad`.
- Referencia de suites: las dos se agregan a `tests/vitest/fixtures/approved-node-selections.json` en el mismo PR. `functional` pasa de 13 a 14, `security` de 13 a 14 y `root` de 28 a 30.
- Toca validación, permisos y errores: se tiene que revisar en conjunto.
