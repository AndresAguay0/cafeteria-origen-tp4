# administracion-productos Specification

## Purpose
Define el alta, la edición parcial y la baja lógica de productos por GraphQL, y las reglas de nombre, precio, gramos, tipo y variedad, que también rigen en el REST.

## Requirements

### Requirement: Permisos de las operaciones de productos
`crearProducto`, `actualizarProducto` y `eliminarProducto` SHALL ejecutarse solo con rol ADMIN. Sin sesión, la API MUST responder `extensions.code` `UNAUTHENTICATED`, y con otro rol, `FORBIDDEN`. El control MUST hacerse antes de validar la entrada. Un rechazo MUST NOT cambiar ningún producto.

#### Scenario: CA-1 rechaza las tres mutaciones sin sesión con UNAUTHENTICATED
- **GIVEN** un visitante sin sesión y un producto existente
- **WHEN** ejecuta `crearProducto`, `actualizarProducto` y `eliminarProducto`, cada una con datos válidos y con datos inválidos
- **THEN** cada respuesta tiene un error con `extensions.code` `UNAUTHENTICATED` y no trae datos
- **AND** no se crea ningún producto y el existente no cambia

#### Scenario: CA-2 rechaza las tres mutaciones con otro rol con FORBIDDEN
- **GIVEN** un usuario con sesión, en un caso por cada rol: CLIENTE, MOZO y BARISTA
- **AND** un producto existente
- **WHEN** ejecuta las tres mutaciones con datos válidos y con datos inválidos
- **THEN** cada respuesta tiene un error con `extensions.code` `FORBIDDEN` y no trae datos
- **AND** no se crea ningún producto y el existente no cambia

### Requirement: Reglas de datos de producto
En `crearProducto` y `actualizarProducto`, el `nombre` SHALL recortarse con los espacios de los extremos antes de validar y guardarse recortado, y recortado MUST NOT quedar vacío (dec. 55). `precioBase` MUST ser un entero de 1 a 99.999.999, y `precioPorGramo`, un entero de 0 a 99.999.999. `gramosCafe` MUST ser un entero de 0 a 2.147.483.647, o `null`. `variedad` MUST ser `Brasil`, `Colombia`, `Etiopía` o `null`. Si no cumple, la API MUST responder `BAD_USER_INPUT` sin cambiar ningún dato.

#### Scenario: CA-3 crearProducto crea un producto que aparece en el listado
- **GIVEN** un ADMIN con sesión
- **WHEN** ejecuta `crearProducto` con datos válidos y sin `activo`
- **THEN** la respuesta devuelve el producto con un `id` nuevo, los datos enviados y su `precio`
- **AND** el producto aparece en `productos` y en `producto(id)`
- **WHEN** crea otro con `activo: false`
- **THEN** la respuesta no tiene errores y ese producto no aparece en `productos`

#### Scenario: CA-4 el nombre se guarda recortado
- **GIVEN** un ADMIN con sesión y un producto existente
- **WHEN** ejecuta `crearProducto` con un nombre con espacios en los dos extremos, y `actualizarProducto` sobre el existente con otro nombre en el mismo caso
- **THEN** las dos respuestas devuelven el nombre sin los espacios de los extremos
- **AND** la base guarda los dos nombres recortados

#### Scenario: CA-5 crearProducto rechaza datos que no cumplen las reglas con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión
- **WHEN** ejecuta `crearProducto` en un caso por cada valor:
  - `nombre` vacío y solo con espacios
  - `precioBase` 0, -1 y 100000000
  - `precioPorGramo` -1 y 100000000
  - `gramosCafe` -1
  - `variedad` `Kenia`
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos
- **AND** no se crea ningún producto

### Requirement: Nombre único sin distinguir mayúsculas
En `crearProducto` y `actualizarProducto`, el `nombre` recortado MUST NOT ser igual al de otro producto, sin distinguir mayúsculas (dec. 55). Al actualizar, el propio producto no cuenta como repetido, así que puede cambiar solo sus mayúsculas. Un nombre repetido MUST responder `BAD_USER_INPUT` sin cambiar ningún dato.

#### Scenario: CA-6 crearProducto rechaza un nombre repetido con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión y un producto existente
- **WHEN** ejecuta `crearProducto` con el nombre del existente, y después con ese nombre con espacios en los extremos
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos
- **AND** no se crea ningún producto

#### Scenario: CA-7 el nombre repetido se compara sin distinguir mayúsculas
- **GIVEN** un ADMIN con sesión y dos productos existentes
- **WHEN** ejecuta `crearProducto` con el nombre del primero con otras mayúsculas
- **AND** ejecuta `actualizarProducto` sobre el segundo con el nombre del primero con otras mayúsculas
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos, y ningún producto se crea ni cambia
- **WHEN** ejecuta `actualizarProducto` sobre el primero con su propio nombre con otras mayúsculas
- **THEN** la respuesta no tiene errores y la base guarda el nombre con las mayúsculas nuevas

### Requirement: Edición parcial
`actualizarProducto` SHALL guardar solo los campos presentes en `input` y devolver el producto actualizado. Los campos omitidos MUST NOT cambiar, `activo` incluido. `tipo`, `nombre`, `precioBase`, `precioPorGramo` y `activo` MUST NOT ser `null`. Un `null` en `tamanio`, `gramosCafe`, `variedad` o `descripcion` MUST guardarse como `null`. Un `input` sin campos MUST responder `BAD_USER_INPUT`, y un id inexistente, `NOT_FOUND`.

#### Scenario: CA-8 actualizarProducto cambia solo los campos enviados
- **GIVEN** un ADMIN con sesión y un producto inactivo con todos sus campos cargados
- **WHEN** ejecuta `actualizarProducto` solo con `precioBase`
- **THEN** la respuesta devuelve el `precioBase` nuevo y el `precio` recalculado
- **AND** la base conserva el resto de los campos, y el producto sigue inactivo

#### Scenario: CA-9 actualizarProducto rechaza un nombre vacío o null con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión y un producto existente
- **WHEN** ejecuta `actualizarProducto` con `nombre` `""`, solo con espacios y `null`, cada uno junto con un `precioBase` válido
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos
- **AND** el producto no cambia, tampoco el `precioBase`

#### Scenario: CA-10 actualizarProducto rechaza precios, gramos y variedad fuera de regla con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión y un producto existente
- **WHEN** ejecuta `actualizarProducto` con cada valor inválido de precio, gramos y variedad de CA-5
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos
- **AND** el producto no cambia

#### Scenario: CA-11 actualizarProducto rechaza null en los campos obligatorios con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión y un producto existente
- **WHEN** ejecuta `actualizarProducto` con `null` en `tipo`, `precioBase`, `precioPorGramo` y `activo`, uno por caso
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos
- **AND** el producto no cambia

#### Scenario: CA-12 actualizarProducto guarda null en los campos opcionales
- **GIVEN** un ADMIN con sesión y un producto con `tamanio`, `gramosCafe`, `variedad` y `descripcion`
- **WHEN** ejecuta `actualizarProducto` con esos cuatro campos en `null`
- **THEN** la respuesta los devuelve en `null`
- **AND** la base guarda `NULL` en las cuatro columnas

#### Scenario: CA-13 actualizarProducto rechaza un nombre repetido con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión y dos productos
- **WHEN** ejecuta `actualizarProducto` sobre uno con el nombre exacto del otro
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos
- **AND** ninguno de los dos cambia

#### Scenario: CA-14 actualizarProducto rechaza un input vacío con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión y un producto existente
- **WHEN** ejecuta `actualizarProducto` con `input: {}`
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos

#### Scenario: CA-15 actualizarProducto rechaza un producto inexistente con NOT_FOUND
- **GIVEN** un ADMIN con sesión
- **WHEN** ejecuta `actualizarProducto` con un `id` que no existe y un `input` válido
- **THEN** la respuesta tiene un error con `extensions.code` `NOT_FOUND` y no trae datos

#### Scenario: CA-16 actualizarProducto reactiva un producto dado de baja
- **GIVEN** un ADMIN con sesión y un producto inactivo
- **WHEN** ejecuta `actualizarProducto` con `activo: true`
- **THEN** la respuesta no tiene errores
- **AND** el producto vuelve a aparecer en `productos`

### Requirement: Baja lógica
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

#### Scenario: CA-21 un pedido con un producto dado de baja se sigue consultando por GET /api/pedidos/:id
- **GIVEN** un pedido con un ítem de un producto, y un ADMIN con sesión
- **WHEN** el ADMIN ejecuta `eliminarProducto` sobre ese producto
- **AND** se consulta `GET /api/pedidos/:id` de ese pedido, sin sesión
- **THEN** la respuesta es 200 y devuelve el ítem con su producto, su cantidad y su total sin cambios

### Requirement: Reglas, conflicto y edición parcial en el REST
Mientras exista el REST, `POST /api/admin/productos` y `PUT /api/admin/productos/:id` SHALL aplicar las mismas reglas de datos, porque usan el mismo service (dec. 55). Además, `tipo` MUST ser `espresso`, `filtrado` o `pasteleria`. El `PUT` MUST guardar solo los campos presentes en el cuerpo: deja de pisar los omitidos, `activo` incluido. Un nombre repetido, también si solo cambian las mayúsculas, MUST responder 409. Cualquier otro rechazo MUST responder 400. Ningún rechazo cambia datos.

#### Scenario: CA-22 PUT /api/admin/productos/:id no pisa los campos omitidos
- **GIVEN** un ADMIN con sesión y token anti-CSRF válido, y un producto inactivo con todos sus campos cargados
- **WHEN** envía un `PUT` solo con `precio_base`
- **THEN** la respuesta tiene estado 200
- **AND** la base conserva el resto de los campos, y el producto sigue inactivo

#### Scenario: CA-23 POST y PUT de /api/admin/productos rechazan datos fuera de regla con 400
- **GIVEN** un ADMIN con sesión y token anti-CSRF válido, y un producto existente
- **WHEN** envía un `POST` y un `PUT`, en un caso por cada valor:
  - `nombre` vacío
  - `precio_base` 0 y 2500.5
  - `precio_por_gramo` -1
  - `gramos` -1
  - `tipo` `bebida` y `EXPRESO`
  - `variedad` `Kenia`
- **AND** envía un `PUT` con un cuerpo sin campos
- **THEN** cada respuesta tiene estado 400
- **AND** no se crea ningún producto y el existente no cambia

#### Scenario: CA-24 POST y PUT de /api/admin/productos rechazan un nombre repetido con 409
- **GIVEN** un ADMIN con sesión y token anti-CSRF válido, y dos productos existentes
- **WHEN** envía un `POST` con el nombre del primero, otro con ese nombre con otras mayúsculas, y un `PUT` sobre el segundo con el nombre del primero con otras mayúsculas
- **THEN** cada respuesta tiene estado 409
- **AND** no se crea ningún producto y ninguno cambia
