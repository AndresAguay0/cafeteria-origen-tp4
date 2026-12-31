# autorizacion Specification

## Purpose
Define quién puede ejecutar cada query, mutación y campo sensible de la API GraphQL de Cafetería Origen, y con qué `extensions.code` se rechaza una petición sin sesión o con un rol no permitido.

## Requirements

### Requirement: Listado de pedidos restringido a BARISTA, MOZO y ADMIN
La query `pedidos` SHALL devolver resultados solo a usuarios con sesión y rol BARISTA, MOZO o ADMIN. Sin sesión, la API MUST rechazarla con `extensions.code` `UNAUTHENTICATED`. Con sesión y otro rol, MUST rechazarla con `FORBIDDEN`. En ambos casos la respuesta no MUST incluir ningún pedido. Origen: VUL-28 en `VULNERABILIDADES.md`, falla 30 de la consigna GraphQL.

#### Scenario: CA-1 rechaza pedidos sin sesión con UNAUTHENTICATED
- **GIVEN** un visitante sin sesión
- **WHEN** consulta `pedidos`
- **THEN** la respuesta tiene un error con `extensions.code` `UNAUTHENTICATED`
- **AND** no incluye ningún pedido

#### Scenario: CA-2 rechaza pedidos con rol CLIENTE con FORBIDDEN
- **GIVEN** un usuario con sesión y rol CLIENTE
- **WHEN** consulta `pedidos`
- **THEN** la respuesta tiene un error con `extensions.code` `FORBIDDEN`
- **AND** no incluye ningún pedido

#### Scenario: CA-3 devuelve pedidos a un usuario con rol BARISTA
- **GIVEN** un usuario con sesión y rol BARISTA
- **AND** existe al menos un pedido
- **WHEN** consulta `pedidos`
- **THEN** la respuesta no tiene errores
- **AND** incluye los pedidos existentes

#### Scenario: CA-4 devuelve pedidos a un usuario con rol MOZO
- **GIVEN** un usuario con sesión y rol MOZO
- **AND** existe al menos un pedido
- **WHEN** consulta `pedidos`
- **THEN** la respuesta no tiene errores
- **AND** incluye los pedidos existentes

#### Scenario: CA-5 devuelve lista vacía cuando no hay pedidos
- **GIVEN** un usuario con sesión y rol BARISTA, y no existe ningún pedido
- **WHEN** consulta `pedidos`
- **THEN** `pedidos` es `[]`
- **AND** la respuesta no tiene errores

### Requirement: Campo Pedido.cliente visible solo para BARISTA, MOZO y ADMIN
El campo `Pedido.cliente` SHALL devolver su valor solo a usuarios con sesión y rol BARISTA, MOZO o ADMIN. Sin sesión, o con otro rol, MUST devolver `null` sin agregar errores, para que `pedido(id)` siga siendo público (dec. 2).

#### Scenario: CA-6 oculta cliente a un visitante sin sesión
- **GIVEN** un visitante sin sesión
- **AND** existe un pedido con `cliente` cargado
- **WHEN** consulta `pedido(id) { cliente }` con el id de ese pedido
- **THEN** `cliente` es `null`
- **AND** la respuesta no tiene errores

#### Scenario: CA-7 oculta cliente a un usuario con rol CLIENTE
- **GIVEN** un usuario con sesión y rol CLIENTE
- **AND** existe un pedido con `cliente` cargado
- **WHEN** consulta `pedido(id) { cliente }` con el id de ese pedido
- **THEN** `cliente` es `null`
- **AND** la respuesta no tiene errores

#### Scenario: CA-8 muestra cliente a un usuario con rol BARISTA
- **GIVEN** un usuario con sesión y rol BARISTA
- **AND** existe un pedido con `cliente` cargado
- **WHEN** consulta `pedido(id) { cliente }` con el id de ese pedido
- **THEN** `cliente` tiene el valor cargado en el pedido
- **AND** la respuesta no tiene errores

#### Scenario: CA-9 muestra cliente a un usuario con rol ADMIN
- **GIVEN** un usuario con sesión y rol ADMIN
- **AND** existe un pedido con `cliente` cargado
- **WHEN** consulta `pedido(id) { cliente }` con el id de ese pedido
- **THEN** `cliente` tiene el valor cargado en el pedido
- **AND** la respuesta no tiene errores

### Requirement: Operaciones públicas
Las queries `productos`, `producto`, `variedades`, `resenas`, `pedido` y `yo`, y las mutaciones `login`, `logout` y `crearPedido` SHALL ejecutarse sin sesión y sin rol. `yo` MUST devolver `null` sin sesión (dec. 6). En `crearPedido`, `mesaId` y `cliente` son opcionales (dec. 23).

#### Scenario: CA-10 crearPedido sin sesión, sin mesaId y sin cliente
- **GIVEN** un visitante sin sesión
- **WHEN** ejecuta `crearPedido` con ítems válidos, sin `mesaId` y sin `cliente`
- **THEN** la respuesta no tiene errores
- **AND** el pedido creado tiene `mesa` en `null`

#### Scenario: CA-11 yo devuelve null sin sesión
- **GIVEN** un visitante sin sesión
- **WHEN** consulta `yo`
- **THEN** `yo` es `null`
- **AND** la respuesta no tiene errores

### Requirement: Operaciones con sesión y cualquier rol
Las mutaciones `crearResena` (dec. 21) y `cambiarMiContrasena` (dec. 29) SHALL ejecutarse con sesión y cualquier rol. Sin sesión, la API MUST rechazarlas con `extensions.code` `UNAUTHENTICATED`. `cambiarMiContrasena` MUST cambiar solo la contraseña del usuario de la sesión.

#### Scenario: CA-12 rechaza crearResena sin sesión con UNAUTHENTICATED
- **GIVEN** un visitante sin sesión
- **WHEN** ejecuta `crearResena` con texto y puntaje válidos
- **THEN** la respuesta tiene un error con `extensions.code` `UNAUTHENTICATED`
- **AND** no se crea ninguna reseña

#### Scenario: CA-13 cambiarMiContrasena con rol CLIENTE cambia solo la propia
- **GIVEN** un usuario con sesión y rol CLIENTE
- **AND** existe otro usuario
- **WHEN** ejecuta `cambiarMiContrasena` con una contraseña nueva
- **THEN** la respuesta no tiene errores
- **AND** el usuario de la sesión puede iniciar sesión con la contraseña nueva
- **AND** el otro usuario puede iniciar sesión con su contraseña anterior

### Requirement: Cambio de estado de pedidos restringido a BARISTA y ADMIN
La mutación `cambiarEstadoPedido` SHALL ejecutarse solo con sesión y rol BARISTA o ADMIN. Sin sesión, la API MUST rechazarla con `extensions.code` `UNAUTHENTICATED`. Con otro rol, incluido MOZO, MUST rechazarla con `FORBIDDEN`. Una petición rechazada MUST NOT cambiar el estado del pedido.

#### Scenario: CA-14 rechaza cambiarEstadoPedido sin sesión con UNAUTHENTICATED
- **GIVEN** un visitante sin sesión
- **AND** existe un pedido en estado PENDIENTE
- **WHEN** ejecuta `cambiarEstadoPedido` sobre ese pedido con estado EN_PREPARACION
- **THEN** la respuesta tiene un error con `extensions.code` `UNAUTHENTICATED`
- **AND** el pedido sigue en estado PENDIENTE

#### Scenario: CA-15 rechaza cambiarEstadoPedido con rol MOZO con FORBIDDEN
- **GIVEN** un usuario con sesión y rol MOZO
- **AND** existe un pedido en estado PENDIENTE
- **WHEN** ejecuta `cambiarEstadoPedido` sobre ese pedido con estado EN_PREPARACION
- **THEN** la respuesta tiene un error con `extensions.code` `FORBIDDEN`
- **AND** el pedido sigue en estado PENDIENTE

#### Scenario: CA-16 cambiarEstadoPedido con rol BARISTA
- **GIVEN** un usuario con sesión y rol BARISTA
- **AND** existe un pedido en estado PENDIENTE
- **WHEN** ejecuta `cambiarEstadoPedido` sobre ese pedido con estado EN_PREPARACION
- **THEN** la respuesta no tiene errores
- **AND** el pedido queda en estado EN_PREPARACION

### Requirement: Campo Mesa.pedidos restringido a BARISTA, MOZO y ADMIN
El campo `Mesa.pedidos` SHALL devolver resultados solo a usuarios con sesión y rol BARISTA, MOZO o ADMIN, también cuando se llega a él desde `pedido(id)`, que es público (dec. 28). Sin sesión: `UNAUTHENTICATED`. Con otro rol: `FORBIDDEN`. En ambos casos no MUST incluirse ningún pedido de la mesa.

#### Scenario: CA-17 rechaza Mesa.pedidos sin sesión con UNAUTHENTICATED
- **GIVEN** un visitante sin sesión
- **AND** existe un pedido con mesa
- **WHEN** consulta `pedido(id) { mesa { pedidos { id } } }` con el id de ese pedido
- **THEN** la respuesta tiene un error con `extensions.code` `UNAUTHENTICATED`
- **AND** no incluye ningún pedido de la mesa

#### Scenario: CA-18 rechaza Mesa.pedidos con rol CLIENTE con FORBIDDEN
- **GIVEN** un usuario con sesión y rol CLIENTE
- **AND** existe un pedido con mesa
- **WHEN** consulta `pedido(id) { mesa { pedidos { id } } }` con el id de ese pedido
- **THEN** la respuesta tiene un error con `extensions.code` `FORBIDDEN`
- **AND** no incluye ningún pedido de la mesa

#### Scenario: CA-19 devuelve Mesa.pedidos a un usuario con rol MOZO
- **GIVEN** un usuario con sesión y rol MOZO
- **AND** existe un pedido con mesa
- **WHEN** consulta `pedido(id) { mesa { pedidos { id } } }` con el id de ese pedido
- **THEN** la respuesta no tiene errores
- **AND** incluye los pedidos de esa mesa

### Requirement: Operaciones exclusivas de ADMIN
Las operaciones `usuarios`, `reportePorOrigen`, `facturacion`, `cantidadVendidaPorTipo`, `masVendido`, `ticketPromedio` (dec. 13), `eliminarResena`, `crearProducto`, `actualizarProducto`, `eliminarProducto`, `actualizarUsuario`, `cambiarRol` y `probarConexion` SHALL ejecutarse solo con sesión y rol ADMIN. Sin sesión: `UNAUTHENTICATED`. Con otro rol: `FORBIDDEN`. Nadie MUST poder cambiar su propio rol (dec. 26).

#### Scenario: CA-20 rechaza facturacion sin sesión con UNAUTHENTICATED
- **GIVEN** un visitante sin sesión
- **WHEN** consulta `facturacion`
- **THEN** la respuesta tiene un error con `extensions.code` `UNAUTHENTICATED`

#### Scenario: CA-21 rechaza cambiarRol con rol BARISTA con FORBIDDEN
- **GIVEN** un usuario con sesión y rol BARISTA
- **AND** existe otro usuario con rol CLIENTE
- **WHEN** ejecuta `cambiarRol` sobre ese otro usuario con rol ADMIN
- **THEN** la respuesta tiene un error con `extensions.code` `FORBIDDEN`
- **AND** el otro usuario sigue con rol CLIENTE

#### Scenario: CA-22 devuelve usuarios a un usuario con rol ADMIN
- **GIVEN** un usuario con sesión y rol ADMIN
- **WHEN** consulta `usuarios`
- **THEN** la respuesta no tiene errores
- **AND** incluye la lista de usuarios

#### Scenario: CA-23 rechaza cambiarRol sobre el propio usuario con FORBIDDEN
- **GIVEN** un usuario con sesión y rol ADMIN
- **WHEN** ejecuta `cambiarRol` sobre su propio id con rol CLIENTE
- **THEN** la respuesta tiene un error con `extensions.code` `FORBIDDEN`
- **AND** el usuario sigue con rol ADMIN

### Requirement: Regresión HTTP de Pedido.cliente en la creación

La batería de seguridad SHALL verificar la política vigente de `Pedido.cliente` sobre el pedido creado por la aplicación real (decisiones 2 y 23).

#### Scenario: CA-24 privacidad de Pedido.cliente sin sesión

- **GIVEN** un visitante sin sesión y una entrada válida con un nombre de cliente sintético único
- **WHEN** ejecuta `crearPedido` por HTTP y solicita `id`, `total` y `cliente`
- **THEN** recibe HTTP 200 sin errores GraphQL, con el id y el total del pedido creado
- **AND** el pedido identificado por ese id tiene exactamente el nombre informado en PostgreSQL
- **AND** la clave de cliente está presente con valor `null` y el nombre no aparece en ninguna parte de la respuesta

#### Scenario: CA-25 privacidad de Pedido.cliente con CLIENTE

- **GIVEN** un usuario autenticado con rol CLIENTE y una entrada válida con un nombre de cliente sintético único
- **WHEN** ejecuta `crearPedido` por HTTP y solicita `id`, `total` y `cliente`
- **THEN** recibe HTTP 200 sin errores GraphQL, con el id y el total del pedido creado
- **AND** el pedido identificado por ese id tiene exactamente el nombre informado en PostgreSQL
- **AND** la clave de cliente está presente con valor `null` y el nombre no aparece en ninguna parte de la respuesta

#### Scenario: CA-26 visibilidad de Pedido.cliente para personal autorizado

- **GIVEN** sesiones independientes de MOZO, BARISTA y ADMIN y una entrada válida con nombre sintético único por rol
- **WHEN** cada rol ejecuta por separado `crearPedido` por HTTP y solicita `id` y `cliente`
- **THEN** cada uno recibe HTTP 200 sin errores GraphQL, con el id del pedido creado y exactamente el nombre informado en su operación

### Requirement: Regresión HTTP de Mesa.pedidos en la creación

La batería de seguridad SHALL verificar el permiso sobre el campo anidado y la propagación de errores según el SDL y las decisiones 28, 30 y 31. La denegación del campo no exige revertir la creación.

#### Scenario: CA-27 autorización de Mesa.pedidos sin sesión

- **GIVEN** un visitante sin sesión y una entrada válida con mesa asignada
- **WHEN** ejecuta `crearPedido` por HTTP y solicita `id`, `total` y `mesa { numero pedidos { id } }`
- **THEN** recibe HTTP 200 y un único error con solo `message` igual a «Necesitás iniciar sesión.» y `extensions` con solo `code` igual a `UNAUTHENTICATED`
- **AND** conserva el id y el total del pedido creado y `mesa` está presente con valor `null` por propagación de nulabilidad
- **AND** la respuesta no incluye historial ni detalles internos

#### Scenario: CA-28 autorización de Mesa.pedidos con CLIENTE

- **GIVEN** un usuario autenticado con rol CLIENTE y una entrada válida con mesa asignada
- **WHEN** ejecuta `crearPedido` por HTTP y solicita `id`, `total` y `mesa { numero pedidos { id } }`
- **THEN** recibe HTTP 200 y un único error con solo `message` igual a «No tenés permisos para esta operación.» y `extensions` con solo `code` igual a `FORBIDDEN`
- **AND** conserva el id y el total del pedido creado y `mesa` está presente con valor `null` por propagación de nulabilidad
- **AND** la respuesta no incluye historial ni detalles internos

#### Scenario: CA-29 autorización de Mesa.pedidos para personal autorizado

- **GIVEN** sesiones independientes de MOZO, BARISTA y ADMIN y una entrada válida con mesa por rol
- **WHEN** cada rol ejecuta por separado `crearPedido` por HTTP y solicita `id` y `mesa { numero pedidos { id } }`
- **THEN** cada uno recibe HTTP 200 sin errores GraphQL, con el id del pedido creado y el número de mesa informado
- **AND** `pedidos` es una lista no nula de objetos no nulos con id válido según `[Pedido!]!`, tanto si está vacía como si contiene pedidos
- **AND** la verificación es independiente del contenido histórico concreto, orden, paginación y uso de DataLoader
