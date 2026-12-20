## ADDED Requirements

### Requirement: Lectura del token en auxiliares TP4
El lector SHALL usar exclusivamente el mismo agente HTTP de la operación, con su cookie efectiva, mediante POST /graphql application/json sin token REST. MUST enviar una sola consulta por lectura y omitir sondeos REST, HTML, caché y reintentos.

```graphql
query ObtenerCsrfToken {
  csrfToken
}
```

#### Scenario: CA-66 lectura autenticada
- **GIVEN** una sesión vigente de token conocido
- **WHEN** se observa la petición del lector y su respuesta real
- **THEN** se registra únicamente la consulta nombrada con esa sid y HTTP 200 sin errors, y el lector devuelve la cadena original no vacía de data.csrfToken sin generar ni renovar la sesión

#### Scenario: CA-67 ausencia explícita
- **GIVEN** agentes sin sesión válida, por ausencia de cookie o sesión destruida
- **WHEN** consultan y reciben HTTP 200 con `{"data":{"csrfToken":null}}` sin errors
- **THEN** el lector devuelve null y el auxiliar elegido para la operación autenticada falla antes de escribir, sin reintentar como anónimo

#### Scenario: CA-68 respuesta inesperada
- **GIVEN** por separado error de transporte, estado distinto de 200, cuerpo ilegible, errors incluso con datos, data ausente o null, campo ausente, tipo distinto de cadena o null, cadena vacía o en blanco
- **WHEN** se intenta preparar una escritura autenticada con cada respuesta simulada
- **THEN** cada intento falla explícitamente sin revelar secretos, sin devolver null, sin otra búsqueda y sin enviar la escritura

### Requirement: Transporte de las operaciones TP4
El caso SHALL elegir explícitamente el recorrido autenticado o anónimo antes de adquirir el token. El auxiliar autenticado MUST NOT pasar al recorrido anónimo ante null o pérdida de la cookie. Las pruebas negativas deliberadas MUST poder omitir o alterar el token sin que el auxiliar lo reponga. GraphQL MUST conservar csrfPrevention de Apollo sin exigir el token REST.

#### Scenario: CA-69 cuatro verbos con sesión
- **GIVEN** un agente con sesión vigente y token obtenido según CA-66
- **WHEN** se observa cada auxiliar protegido POST, PUT, PATCH y DELETE
- **THEN** cada escritura lleva la misma sid y el token propio únicamente en X-CSRF-Token, conserva URL, parámetros y cuerpo de negocio y no agrega _csrf ni expone el token en registros
- **AND** si antes del envío se pierde la sid o falta un token válido, el auxiliar autenticado falla y no envía ninguna escritura, incluso en rutas que aceptan anónimos

#### Scenario: CA-70 flujos sin adquisición previa
- **GIVEN** login REST inicial o repetido, alta y cambio de estado de pedido elegidos explícitamente como anónimos con agente sin sesión, y operaciones GraphQL JSON válidas de sesión
- **WHEN** se observan las solicitudes de cada flujo
- **THEN** se envían directamente sin búsqueda previa ni token REST, conservando cookies aplicables y las respuestas originales para datos válidos, login 200, alta 201, cambio 200 y GraphQL 200 sin errors

### Requirement: Logout REST autenticado del TP4
La regresión SHALL acreditar el cierre efectivo en servidor y cliente.

#### Scenario: CA-71 cierre y reutilización de sid
- **GIVEN** BARISTA con login 200, sid activa, GET /api/auth/yo 200 con su identidad y token propio según CA-66
- **WHEN** envía POST /api/auth/logout del mismo origen con esa sesión y X-CSRF-Token
- **THEN** recibe 200 con `{"mensaje":"Sesión cerrada."}` y Set-Cookie que vence sid en Path=/, y la entrada original desaparece del almacén
- **AND** al reenviar explícitamente la sid original GET /api/auth/yo responde 401 y ObtenerCsrfToken responde HTTP 200 con data.csrfToken presente y null sin errors
