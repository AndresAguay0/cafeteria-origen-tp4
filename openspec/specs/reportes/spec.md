# reportes Specification

## Purpose
Define los reportes de ventas por GraphQL que ve un ADMIN: facturación, unidades vendidas por tipo, producto más vendido y ticket promedio, con un período opcional.

## Requirements

### Requirement: Reportes exclusivos de ADMIN
`facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio` SHALL ejecutarse solo con rol ADMIN (dec. 13). Sin sesión, la API MUST responder `extensions.code` `UNAUTHENTICATED`; con otro rol, `FORBIDDEN`. El control MUST hacerse antes de validar la entrada. Origen: falla 18.

#### Scenario: CA-1 rechaza los reportes sin sesión con UNAUTHENTICATED
- **GIVEN** un visitante sin sesión
- **WHEN** consulta cada uno de los cuatro reportes con fechas válidas, y después con fechas inválidas
- **THEN** cada respuesta tiene un error con `extensions.code` `UNAUTHENTICATED` y no trae datos

#### Scenario: CA-2 rechaza los reportes con otro rol con FORBIDDEN
- **GIVEN** un usuario con sesión, en un caso por cada rol: CLIENTE, MOZO y BARISTA
- **WHEN** consulta cada uno de los cuatro reportes con fechas válidas, y después con fechas inválidas
- **THEN** cada respuesta tiene un error con `extensions.code` `FORBIDDEN` y no trae datos

### Requirement: Facturación
La query `facturacion` SHALL devolver en `facturado` la suma de los totales guardados de los pedidos, redondeada al entero más cercano, y en `pedidos` la cantidad de pedidos (dec. 4 y 53).

#### Scenario: CA-3 facturacion devuelve la suma de los totales y la cantidad de pedidos
- **GIVEN** un ADMIN con sesión
- **AND** tres pedidos con totales distintos, uno con centavos, en un período sin otros pedidos
- **WHEN** consulta `facturacion` para ese período
- **THEN** `facturado` es la suma de los tres totales, redondeada al entero más cercano
- **AND** `pedidos` es 3

### Requirement: Unidades vendidas por tipo
La query `cantidadVendidaPorTipo` SHALL devolver una fila por cada tipo de producto con ventas, con `tipo` como valor del enum `TipoProducto` (dec. 11). Las filas MUST ordenarse por unidades, de mayor a menor, y si empatan, por tipo en orden alfabético. Un tipo sin ventas MUST NOT aparecer (dec. 53).

#### Scenario: CA-4 cantidadVendidaPorTipo suma las unidades por tipo
- **GIVEN** un ADMIN con sesión
- **AND** un período con ventas de los tres tipos, con dos productos de un mismo tipo y los otros dos tipos empatados en unidades
- **AND** otro período con ventas de un solo tipo
- **WHEN** consulta `cantidadVendidaPorTipo` para cada período
- **THEN** la primera respuesta tiene una fila por tipo, con `EXPRESO`, `FILTRADO` y `PASTELERIA`, las unidades sumadas y el orden indicado
- **AND** la segunda tiene una sola fila

### Requirement: Producto más vendido
La query `masVendido` SHALL devolver `id`, `nombre`, `tipo` y `unidades` del producto con más unidades vendidas. Si hay un empate, MUST devolver el de menor id (dec. 53). Sin ventas, MUST devolver `null` (dec. 4).

#### Scenario: CA-5 masVendido devuelve el producto con más unidades
- **GIVEN** un ADMIN con sesión
- **AND** un producto vendido en dos pedidos, que en total suma más unidades que otro vendido en un solo pedido más grande
- **WHEN** consulta `masVendido` para ese período
- **THEN** devuelve el primero, con `tipo` como valor del enum y `unidades` con la suma de los dos pedidos

#### Scenario: CA-6 masVendido resuelve un empate con el menor id
- **GIVEN** un ADMIN con sesión
- **AND** dos productos con las mismas unidades, vendidos primero el de mayor id
- **WHEN** consulta `masVendido` para ese período
- **THEN** devuelve el de menor id

### Requirement: Ticket promedio
La query `ticketPromedio` SHALL devolver el promedio de los totales guardados de los pedidos, redondeado al entero más cercano; si termina en ,5, hacia arriba. Sin pedidos, MUST devolver 0 (dec. 53).

#### Scenario: CA-7 ticketPromedio redondea al entero más cercano
- **GIVEN** un ADMIN con sesión
- **AND** un período con pedidos de 100 y 101 (promedio 100,5) y otro con pedidos de 100, 100 y 101 (promedio 100,33)
- **WHEN** consulta `ticketPromedio` para cada período
- **THEN** devuelve 101 y 100

### Requirement: Pedidos que cuentan
Los pedidos de cualquier estado MUST sumar en los cuatro reportes, también los cancelados (dec. 53). Un período sin pedidos MUST NOT ser un error.

#### Scenario: CA-8 los pedidos cancelados suman en los cuatro reportes
- **GIVEN** un ADMIN con sesión
- **AND** un pedido entregado y uno cancelado, en un período sin otros pedidos
- **WHEN** consulta los cuatro reportes para ese período
- **THEN** los cuatro resultados incluyen los dos pedidos

#### Scenario: CA-9 un período sin pedidos devuelve ceros, lista vacía y null
- **GIVEN** un ADMIN con sesión y un período sin pedidos
- **WHEN** consulta los cuatro reportes para ese período
- **THEN** `facturacion` trae `facturado` 0 y `pedidos` 0, `ticketPromedio` es 0, `cantidadVendidaPorTipo` es una lista vacía y `masVendido` es `null`
- **AND** la respuesta no tiene errores

### Requirement: Período de los reportes
En los cuatro reportes, `desde` y `hasta` SHALL ser fechas existentes con formato `AAAA-MM-DD`, interpretadas en hora de Argentina (`America/Argentina/Buenos_Aires`), y filtrar por la fecha de creación del pedido con los dos días completos incluidos (dec. 10, 27 y 53). Omitidas o `null`, ese extremo no se limita. Una fecha inválida, o `desde` posterior a `hasta`, MUST rechazarse con `extensions.code` `BAD_USER_INPUT`.

#### Scenario: CA-10 el período incluye los dos días completos en hora de Argentina
- **GIVEN** un ADMIN con sesión
- **AND** pedidos creados, en hora de Argentina, a las 00:00:00 del día `desde` y a las 23:59:59 del día `hasta`
- **AND** pedidos creados un segundo antes del primero y un segundo después del segundo
- **WHEN** consulta los cuatro reportes con ese `desde` y ese `hasta`
- **THEN** los cuatro cuentan los dos primeros pedidos y no cuentan los otros dos

#### Scenario: CA-11 los reportes aceptan un solo extremo
- **GIVEN** un ADMIN con sesión
- **AND** pedidos en tres días distintos, anteriores a cualquier otro pedido de la base
- **WHEN** consulta los cuatro reportes solo con `hasta` en el segundo día, y después solo con `desde` en el segundo día
- **THEN** la primera respuesta cuenta los pedidos del primer y el segundo día, y no los del tercero
- **AND** la segunda cuenta todos los pedidos de la base, menos los del primer día
- **AND** enviar `null` en el otro extremo da el mismo resultado que omitirlo

#### Scenario: CA-12 sin filtros, los reportes coinciden con el REST, salvo el desempate de masVendido
- **GIVEN** un ADMIN con sesión y pedidos en la base
- **WHEN** consulta los cuatro reportes sin `desde` ni `hasta`, y las cuatro rutas equivalentes de `/api/reportes`
- **THEN** `facturacion`, `cantidadVendidaPorTipo` y `ticketPromedio` coinciden con el REST, con los importes redondeados al entero más cercano
- **AND** `masVendido` tiene las mismas `unidades` que el REST; el producto solo puede ser otro si hay un empate, que se resuelve como en CA-6

#### Scenario: CA-13 rechaza fechas inválidas con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión
- **WHEN** consulta cada uno de los cuatro reportes con `desde` o `hasta` `2026-02-30`, `0000-01-01`, `16/12/2026`, `2026-12-16T00:00:00Z`, `2026-1-5`, `abc` o vacío, y después con `desde` posterior a `hasta`
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos
