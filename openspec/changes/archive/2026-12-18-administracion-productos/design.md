# Design

## Context

Ver `proposal.md` (Why) y `specs/administracion-productos/spec.md` (requisitos CA-1 a CA-24).

Estado actual (`dev`, `9aa820c`):
- El esquema declara `crearProducto(input: NuevoProductoInput!): Producto!`, `actualizarProducto(id: ID!, input: ActualizarProductoInput!): Producto!` y `eliminarProducto(id: ID!): Boolean!`. `src/graphql/resolvers/mutation.ts` no tiene sus resolvers.
- `src/services/catalogo.service.ts`, compartido con el REST:
  - `crear(datos)` hace el `INSERT` sin validar. Si faltan, `precio_base` y `precio_por_gramo` quedan en 0, y no guarda `activo`.
  - `actualizar(id, datos)` hace el `UPDATE` de todas las columnas: lo omitido queda en `null`, 0, `''` o `activo = true`.
  - `eliminar(id)` hace `UPDATE productos SET activo = false` y devuelve la fila, o `null` si no existe.
- Base:
  - `nombre TEXT NOT NULL UNIQUE`, que distingue mayúsculas.
  - `precio_base` y `precio_por_gramo` son `NUMERIC(10, 2)`, y `gramos` es `INTEGER`.
  - `activo BOOLEAN NOT NULL DEFAULT TRUE`.
  - `pedido_items.producto_id` referencia a `productos`.
- REST: `POST /api/admin/productos` responde 409 si la base devuelve un `23505`; `PUT` responde 500 en ese caso.
- Lectura: `listar` filtra `activo = true`, y `Query.producto` usa `obtener(id, { soloActivos: true })`. Los pedidos leen sus productos sin filtrar por `activo`.
- `productoAGraphQL` (`producto.ts`) busca la descripción de la variedad en `NOTAS_ORIGEN` y convierte los precios con `Number`. Con una variedad desconocida, un tipo desconocido o un precio decimal, la respuesta falla con `INTERNAL_SERVER_ERROR`.
- Los services marcan una entrada inválida con `ErrorDatosInvalidos` (`status` 400, `src/services/errores.ts`), y `traducirDatosInvalidos` (`src/graphql/validacion.ts`) lo convierte en `BAD_USER_INPUT`.

## Goals / Non-Goals

**Goals:**
- Las tres mutaciones por GraphQL, solo ADMIN.
- Una sola regla de datos de producto para GraphQL y REST.
- Nombre único sin distinguir mayúsculas, con 409 en el REST.
- Edición parcial y baja lógica idempotente.

**Non-Goals:**
- Cambiar el esquema, las rutas REST, la base o las dependencias.
- Validar `tamanio` y `descripcion`, además de su tipo.
- Borrar filas de `productos`.

## Decisions

### 1. Resolvers

Los tres siguen el orden de los demás: `requerirRol(ctx, 'ADMIN')`, después `validar(...)` y después el service, envuelto en `traducirDatosInvalidos`.

- `crearProducto`:
  - Zod valida la forma: `nombre` texto, `precioBase` y `precioPorGramo` enteros y `activo` booleano si viene. Las reglas de contenido las aplica el service.
  - Traduce los nombres del esquema a las columnas y devuelve el producto con su precio.
- `actualizarProducto`:
  - Valida `id` con `esquemaId`.
  - En `input`, Zod distingue un campo omitido de uno en `null`: `tipo`, `nombre`, `precioBase`, `precioPorGramo` y `activo`, si vienen, no pueden ser `null`. Los opcionales admiten `null`. Tiene que venir al menos un campo.
  - Traduce solo los campos presentes. Si el service devuelve `null`, responde `NOT_FOUND`.
- `eliminarProducto`:
  - Valida `id` con `esquemaId`. Si el service devuelve `null`, responde `NOT_FOUND`; si no, `true`.
- Traducción de nombres:
  - `tamanio` → `tamano`, `gramosCafe` → `gramos`, `precioBase` → `precio_base` y `precioPorGramo` → `precio_por_gramo`.
  - `tipo` se traduce con `tipoCatalogo` (dec. 11).
  - `nombre`, `variedad`, `descripcion` y `activo` no cambian.
- Un helper en `producto.ts` arma la respuesta: agrega `precio` con `calcularPrecio` y llama a `productoAGraphQL`. Así el service no cambia lo que devuelve al REST.

### 2. Errores

- `src/services/errores.ts` suma `ErrorConflicto`, que extiende `Error` con `status` 409. Lo lanza el service con un nombre repetido.
- `traducirDatosInvalidos` traduce `ErrorDatosInvalidos` y `ErrorConflicto` a `BAD_USER_INPUT`. Cualquier otro error sigue igual. Por GraphQL, `formatError` pone el mensaje fijo del código (dec. 30).
- En el REST, el manejador de errores responde el `status` del error con su mensaje: 400 o 409.

### 3. Reglas de datos (dec. 55)

Van en una función interna del service, que recibe los campos presentes y lanza `ErrorDatosInvalidos` con un mensaje fijo:
1. `nombre`: tiene que ser texto. Se recorta con `trim()` y no puede quedar vacío. Se guarda recortado.
2. `precio_base`: entero (`Number.isInteger`) de 1 a 99.999.999. `precio_por_gramo`: entero de 0 a 99.999.999. El máximo sale de `NUMERIC(10, 2)`.
3. `gramos`: `null` o un entero de 0 a 2.147.483.647, el máximo de `INTEGER`.
4. `tipo`: `espresso`, `filtrado` o `pasteleria` (`TipoProducto` en `src/tipos.ts`). Por GraphQL siempre llega así, traducido desde el enum.
5. `variedad`: `null` o una clave de `NOTAS_ORIGEN`.

Nombre repetido:
- Con el nombre ya recortado, el service consulta `SELECT 1 FROM productos WHERE lower(nombre) = lower($1)`. Al actualizar agrega `AND id <> $2`, para que el propio producto no cuente. Si encuentra una fila, lanza `ErrorConflicto`.
- Un `23505` de la base también se traduce a `ErrorConflicto`, para cubrir una carrera con el mismo nombre exacto.

Mensajes del REST, fijos y sin repetir la entrada:
- "El nombre del producto no es válido."
- "El precio no es válido."
- "Los gramos no son válidos."
- "El tipo no es válido."
- "La variedad no es válida."
- "El estado del producto no es válido.": `activo`, si viene, tiene que ser booleano. Por el REST, un `activo` `null` o que no es booleano llegaría a la base y daría 500.
- "No hay cambios para guardar."
- "Ya existe un producto con ese nombre." (409)

### 4. Service

- `crear(datos)`:
  - Aplica las reglas. `nombre`, `tipo`, `precio_base` y `precio_por_gramo` son obligatorios.
  - Controla el nombre repetido.
  - Guarda `activo` si viene; si no, queda en `true`.
- `actualizar(id, datos)`:
  - Acepta solo las claves `nombre`, `tipo`, `variedad`, `tamano`, `gramos`, `precio_base`, `precio_por_gramo`, `descripcion` y `activo`, y descarta las demás. Una clave en `undefined` cuenta como omitida.
  - Sin cambios, lanza `ErrorDatosInvalidos`.
  - Aplica las reglas solo a los campos presentes, y controla el nombre repetido si viene `nombre`.
  - El `SET` se arma con esa lista fija de columnas, y los valores van siempre como parámetros.
  - Devuelve `null` si el id no existe.
- `eliminar(id)`: no cambia. Ya es una baja lógica y devuelve la fila aunque esté inactiva, así que es idempotente (CA-18).
- Un rechazo no cambia nada, porque las reglas y el control del nombre se aplican antes del `INSERT` o del `UPDATE`.

### 5. REST

Las rutas no cambian: los cambios llegan por el service.
- `POST /api/admin/productos`: responde 400 con datos fuera de regla y 409 con un nombre repetido, que ahora llega como `ErrorConflicto`. Su `catch` del `23505` deja de alcanzarse.
- `PUT /api/admin/productos/:id`:
  - Deja de pisar los campos omitidos, `activo` incluido.
  - Responde 400 con datos fuera de regla o sin cambios.
  - Responde 409 con un nombre repetido, que hoy da 500.
- `DELETE /api/admin/productos/:id`: no cambia.

### 6. Tests

Dos archivos nuevos, con `node:test` y la app real. Cada test se nombra `CA-N: <comportamiento>`.
- `tests/administracion-productos.test.ts` (`npm test`): CA-3, CA-4, CA-8, CA-12, CA-16 a CA-18, CA-21 y CA-22. Son 9.
- `tests/seguridad-administracion-productos.test.ts` (`test:seguridad`): CA-1, CA-2, CA-5 a CA-7, CA-9 a CA-11, CA-13 a CA-15, CA-19, CA-20, CA-23 y CA-24. Son 15.

Cómo se arman:
- **Productos:** se insertan por SQL con nombres `sec_prod_*`. Se borran en `before` y en `after`. Antes se borran los pedidos de prueba que los usan, y sus ítems se borran en cascada.
- **Sesiones:** como en `administracion-usuarios`, armadas en el `Map` `sesiones` con usuarios `sec_usr_*`.
- **Errores de GraphQL:** se comparan con el mensaje fijo de `formatError`. Los del REST, con su estado 400 o 409.
- **"Sin cambios":** se compara la fila completa de la base antes y después.

La referencia `approved-node-selections.json` pasa de 13 a 14 en `functional`, de 13 a 14 en `security` y de 28 a 30 en `root`.

## Risks / Trade-offs

- **Carrera con mayúsculas:** la base solo impide el mismo nombre exacto. Dos altas simultáneas con el mismo nombre en distintas mayúsculas podrían pasar las dos. Se acepta: son operaciones de administración, poco frecuentes, y cambiar el índice está fuera de alcance.
- **Panel actual:** envía `precio_base` 0 cuando el campo está vacío y acepta decimales. Esos casos pasan a 400, con el mensaje del REST.
- **Productos guardados:** los que ya están en la base y no cumplen la regla no se corrigen. La regla rige solo para lo que se escribe. Si dos nombres ya guardados difieren solo en mayúsculas, editar uno sin cambiar el nombre no los compara.
- **Reactivar desde el panel:** el panel no puede reactivar un producto; hace falta un campo en el formulario, a coordinar con frontend-admin.
- **Archivos compartidos:** `mutation.ts`, `validacion.ts`, `errores.ts`, `package.json` y el fixture los modifican otros changes. Quien integre segundo tiene que conservar las dos partes.

## Open Questions

Ninguna.
