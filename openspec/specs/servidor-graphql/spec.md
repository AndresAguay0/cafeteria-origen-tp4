# servidor-graphql Specification

## Purpose
Define el endpoint `/graphql` de la API de Cafetería Origen y las protecciones comunes a todas las operaciones: contexto de sesión, CSRF, errores sin datos internos, máximo de alias por operación y batching desactivado.

## Requirements

### Requirement: Endpoint /graphql
La API SHALL exponer `/graphql` con Apollo Server 4 montado sobre Express con `expressMiddleware`. Las rutas REST existentes MUST seguir respondiendo como antes.

#### Scenario: CA-1 responde una consulta por POST application/json
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía `{ __typename }` por POST con `Content-Type` `application/json`
- **THEN** la respuesta tiene estado 200
- **AND** `data.__typename` es `"Query"`
- **AND** la respuesta no tiene errores

#### Scenario: CA-2 las rutas REST siguen respondiendo como antes
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se pide `GET /api/salud` y una ruta inexistente bajo `/api`
- **THEN** `GET /api/salud` responde 200
- **AND** la ruta inexistente responde 404

### Requirement: Contexto de sesión
Cada petición a `/graphql` SHALL armar su contexto con `crearContexto`. Con una cookie `sid` válida, el contexto MUST tener el usuario de la sesión. Sin cookie, con una cookie vencida o con una que no corresponde a ninguna sesión, MUST tener `usuario` `null`.

#### Scenario: CA-3 con cookie sid válida el resolver recibe el usuario de la sesión
- **GIVEN** un usuario con sesión activa y su cookie `sid`
- **WHEN** se ejecuta una operación con esa cookie
- **THEN** el resolver recibe en el contexto el usuario de esa sesión

#### Scenario: CA-4 sin sesión válida el contexto tiene usuario null
- **GIVEN** una petición sin cookie `sid`, con una cookie `sid` vencida o con una que no corresponde a ninguna sesión
- **WHEN** se ejecuta una operación
- **THEN** el resolver recibe en el contexto `usuario` `null`

### Requirement: Protección contra CSRF
La API MUST rechazar, sin ejecutarla, una mutación enviada como petición simple (`Content-Type` `text/plain`, `application/x-www-form-urlencoded` o `multipart/form-data`, sin cabecera de preflight) o por GET, mediante la `csrfPrevention` de Apollo. El rechazo MUST tener `extensions.code` `BAD_USER_INPUT` (dec. 34). Una mutación por POST con `application/json` MUST ejecutarse. Origen: falla 8.

#### Scenario: CA-5 rechaza una mutación por POST text/plain
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía una mutación por POST con `Content-Type` `text/plain`, sin cabecera de preflight
- **THEN** la respuesta tiene estado HTTP 400
- **AND** tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** la mutación no se ejecuta

#### Scenario: CA-6 rechaza una mutación por POST form-urlencoded o multipart
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía una mutación por POST con `Content-Type` `application/x-www-form-urlencoded`, o con `multipart/form-data`, sin cabecera de preflight
- **THEN** la respuesta tiene estado HTTP 400
- **AND** tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** la mutación no se ejecuta

#### Scenario: CA-7 rechaza una mutación por GET
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía una mutación por GET
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** la mutación no se ejecuta

#### Scenario: CA-8 ejecuta una mutación por POST application/json
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía una mutación por POST con `Content-Type` `application/json`
- **THEN** la mutación se ejecuta

### Requirement: Errores pasados por formatError
Todo error que llega al cliente SHALL pasar por el `formatError` de `src/graphql/seguridad.ts`. Los errores de validación MUST responder `BAD_USER_INPUT` con "Los datos enviados no son válidos.", sin nombrar campos del esquema (dec. 31). Un error sin código esperado MUST responder `INTERNAL_SERVER_ERROR` con "Error interno.", sin el mensaje original (dec. 31). Un código esperado MUST mantenerse, con su mensaje fijo (dec. 30).

#### Scenario: CA-9 una consulta a un campo inexistente responde BAD_USER_INPUT sin nombrar el campo
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía una consulta a un campo que no existe en el esquema
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y el mensaje "Los datos enviados no son válidos."
- **AND** el error no nombra el campo consultado

#### Scenario: CA-10 un error sin código responde INTERNAL_SERVER_ERROR sin el mensaje original
- **GIVEN** un resolver que lanza un error sin `extensions.code`
- **WHEN** se ejecuta la operación que llama a ese resolver
- **THEN** la respuesta tiene un error con `extensions.code` `INTERNAL_SERVER_ERROR` y el mensaje "Error interno."
- **AND** el error no incluye el mensaje original

#### Scenario: CA-11 un error FORBIDDEN mantiene el código con el mensaje fijo
- **GIVEN** un resolver que lanza un error con `extensions.code` `FORBIDDEN` y un mensaje propio
- **WHEN** se ejecuta la operación que llama a ese resolver
- **THEN** la respuesta tiene un error con `extensions.code` `FORBIDDEN` y el mensaje "No tenés permisos para esta operación."
- **AND** el error no incluye el mensaje propio del resolver

### Requirement: Errores de validación sin sugerencias del esquema
Los errores de validación MUST NOT mostrar sugerencias ("Did you mean ...?") ni nombres de campos, argumentos, tipos o valores de enum del esquema, en ningún entorno (dec. 31). Origen: falla 31.

#### Scenario: CA-17 un error de validación no sugiere nombres del esquema
- **GIVEN** el servidor con `/graphql` montado, con `NODE_ENV` `development`
- **WHEN** se envía una consulta con un nombre mal escrito que se parece a uno del esquema: un campo (`productoss`), un argumento (`limite`), un tipo en un fragmento (`Querry`) o un valor de enum (`EXPRES`)
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y el mensaje "Los datos enviados no son válidos."
- **AND** ninguna respuesta incluye "Did you mean" ni el nombre del esquema que se sugeriría (`productos`, `limit`, `Query`, `EXPRESO`)

### Requirement: Respuestas de error sin datos internos
Ninguna respuesta de error SHALL incluir `extensions.stacktrace`, y su `message` MUST ser uno de los mensajes fijos de la dec. 30 (dec. 34).

#### Scenario: CA-12 ninguna respuesta de error incluye stacktrace y todas usan los mensajes fijos
- **GIVEN** el servidor con `NODE_ENV` `development`
- **WHEN** se provocan un rechazo por CSRF, un error de validación y un error interno
- **THEN** ninguna respuesta de error incluye `extensions.stacktrace`
- **AND** el `message` de cada error es uno de los mensajes fijos de la dec. 30

### Requirement: Máximo de alias por operación
La API SHALL aplicar una regla de validación general con un máximo de 5 alias por operación (dec. 36). Los alias dentro de fragmentos MUST contarse. Una operación que supere el máximo MUST rechazarse antes de ejecutar ningún campo, con `extensions.code` `BAD_USER_INPUT`. Origen: falla 26.

#### Scenario: CA-13 una operación con 5 alias se ejecuta
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía una operación con 5 alias
- **THEN** la respuesta no tiene errores de validación

#### Scenario: CA-14 rechaza una operación con 6 alias
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía una operación con 6 alias
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** no se ejecuta ningún campo

#### Scenario: CA-15 los alias dentro de fragmentos cuentan
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía una operación con 3 alias propios y un fragmento con 3 alias
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** no se ejecuta ningún campo

### Requirement: Batching HTTP desactivado
La API MUST rechazar una petición con un array de operaciones, sin ejecutar ninguna, con `extensions.code` `BAD_USER_INPUT`.

#### Scenario: CA-16 rechaza un POST con un array de operaciones
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía por POST un array de operaciones
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** no se ejecuta ninguna operación
