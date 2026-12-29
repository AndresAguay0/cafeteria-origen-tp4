## ADDED Requirements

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
