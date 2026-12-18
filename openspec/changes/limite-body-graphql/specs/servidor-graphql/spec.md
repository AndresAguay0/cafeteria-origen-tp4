# Límite del cuerpo JSON de GraphQL

## Purpose

Completar la protección de la falla 32 en el servidor existente.

## ADDED Requirements

### Requirement: Tamaño del cuerpo JSON de POST /graphql

El servidor SHALL admitir hasta 102 400 bytes inclusive en el cuerpo JSON de POST /graphql. Si se excede ese tamaño MUST responder HTTP 413 en JSON con un único error BAD_USER_INPUT de mensaje fijo antes de ejecutar resolvers. Las demás rutas MUST conservar su comportamiento.

#### Scenario: CA-18 acepta un cuerpo inferior al límite
- **GIVEN** (Dado) un cuerpo JSON válido de 102 399 bytes con una consulta de yo sin sesión
- **WHEN** (Cuando) se envía por POST /graphql con application/json
- **THEN** (Entonces) responde HTTP 200 con data.yo igual a null y sin errores.

#### Scenario: CA-19 acepta exactamente 102 400 bytes
- **GIVEN** (Dado) un cuerpo JSON válido de 102 400 bytes con la misma consulta sin sesión
- **WHEN** (Cuando) se envía por POST /graphql con application/json
- **THEN** (Entonces) responde HTTP 200 con data.yo igual a null y sin errores.

#### Scenario: CA-20 rechaza un byte de exceso
- **GIVEN** (Dado) un cuerpo JSON válido de 102 401 bytes con una operación válida
- **WHEN** (Cuando) se envía por POST /graphql con application/json
- **THEN** (Entonces) se rechaza sin data y con un único error cuyo extensions.code es BAD_USER_INPUT.

#### Scenario: CA-21 devuelve HTTP 413 y BAD_USER_INPUT en JSON
- **GIVEN** (Dado) un cuerpo JSON válido que supera los 102 400 bytes
- **WHEN** (Cuando) se envía por POST /graphql con application/json
- **THEN** (Entonces) el estado es HTTP 413, el tipo de respuesta es application/json y errors es un arreglo de un elemento con extensions.code igual a BAD_USER_INPUT.

#### Scenario: CA-22 devuelve solo el mensaje fijo y el código permitido
- **GIVEN** (Dado) un cuerpo JSON válido superior al máximo con una marca identificable en la consulta
- **WHEN** (Cuando) se envía por POST /graphql con application/json en desarrollo
- **THEN** (Entonces) el único campo de la respuesta JSON es errors, cuyo único elemento contiene exclusivamente message con el texto «Los datos enviados no son válidos.» y extensions con solo code igual a BAD_USER_INPUT. No aparecen la marca, contenido enviado, trazas, SQL ni detalles del parser.

#### Scenario: CA-23 evita ejecutar resolvers al superar el límite
- **GIVEN** (Dado) que una consulta válida de yo sin sesión dentro del límite ejecutó su resolver una vez
- **WHEN** (Cuando) se envía la misma operación en un cuerpo JSON de 102 401 bytes por POST /graphql
- **THEN** (Entonces) responde HTTP 413 con extensions.code BAD_USER_INPUT y el contador de llamadas permanece en uno.

#### Scenario: CA-24 conserva el comportamiento de las rutas REST
- **GIVEN** (Dado) que una ruta inexistente de /api responde 404 a un POST JSON pequeño
- **WHEN** (Cuando) se envía a esa ruta un POST JSON válido de 102 401 bytes y se consulta GET /api/salud
- **THEN** (Entonces) el POST conserva el estado 404 y el mismo cuerpo de error REST, y salud mantiene HTTP 200 con ok verdadero y servicio cafeteria-origen.
