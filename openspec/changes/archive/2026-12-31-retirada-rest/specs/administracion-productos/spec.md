## ADDED Requirements

### Requirement: Baja lógica y consulta de pedidos históricos
`eliminarProducto` SHALL dejar `activo = false` y devolver `true`, sin borrar la fila. Sobre un producto que ya está inactivo MUST devolver `true` sin cambiar nada. Un id inexistente MUST responder `NOT_FOUND`. Los pedidos que incluyen un producto dado de baja MUST seguir consultándose con ese producto.

#### Scenario: CA-17 eliminarProducto da de baja el producto
- **GIVEN** un ADMIN con sesión y un producto activo
- **WHEN** ejecuta `eliminarProducto` sobre ese producto
- **THEN** la respuesta es `true`
- **AND** la fila sigue en la base con `activo = false`
- **AND** el producto no aparece en `productos`, y `producto(id)` es `null`

#### Scenario: CA-18 eliminarProducto sobre un producto inactivo devuelve true
- **GIVEN** un ADMIN con sesión y un producto inactivo
- **WHEN** ejecuta `eliminarProducto` sobre ese producto dos veces
- **THEN** las dos respuestas son `true`
- **AND** el producto sigue inactivo y sus demás campos no cambian

#### Scenario: CA-19 eliminarProducto rechaza un producto inexistente con NOT_FOUND
- **GIVEN** un ADMIN con sesión
- **WHEN** ejecuta `eliminarProducto` con un `id` que no existe
- **THEN** la respuesta tiene un error con `extensions.code` `NOT_FOUND` y no trae datos

#### Scenario: CA-20 rechaza un id mal formado con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión
- **WHEN** ejecuta `actualizarProducto` con un `input` válido y `eliminarProducto`, con un `id` mal formado: `abc`, `0`, `-1`, `1.5`, `1e1`, vacío y `2147483648`
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos

#### Scenario: CA-21 un pedido con un producto dado de baja se sigue consultando por GraphQL
- **GIVEN** un pedido con un ítem de un producto, y un ADMIN con sesión
- **WHEN** el ADMIN ejecuta `eliminarProducto` sobre ese producto
- **AND** se consulta `pedido(id)` de ese pedido por GraphQL, sin sesión
- **THEN** la respuesta es HTTP 200 sin errores, con los mismos producto, cantidad, subtotal y total del pedido

## REMOVED Requirements

### Requirement: Reglas, conflicto y edición parcial en el REST

**Motivo** — CA-22 a CA-24 dejan de aplicar a PUT y POST REST. Las mutaciones vigentes conservan edición parcial, validación y rechazo sin cambios con `BAD_USER_INPUT`.

### Requirement: Baja lógica

**Motivo** — CA-21 pasa a `pedido(id)` y se conservan CA-16 a CA-20.
