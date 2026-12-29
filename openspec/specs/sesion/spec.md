# sesion Specification

## Purpose
Define el inicio de sesión, el cierre de sesión y la consulta del usuario de la sesión por GraphQL en la API de Cafetería Origen (funcionalidad 8 de la consigna), compartiendo la sesión con el REST del TP4 y manteniendo sus correcciones de seguridad.

## Requirements

### Requirement: Login con credenciales válidas
La mutación `login` SHALL verificar el usuario y la contraseña y, si son correctos, crear una sesión con la cookie `sid` del TP4, con los atributos `HttpOnly` y `SameSite=Lax`. MUST devolver el usuario con `id`, `usuario`, `nombre` y `rol`, este último con el enum GraphQL en mayúsculas. Si la petición trae una cookie `sid` de una sesión anterior, esa sesión MUST borrarse del servidor antes de crear la nueva (dec. 32).

#### Scenario: CA-1 login válido devuelve el usuario y setea la cookie de sesión
- **GIVEN** un usuario existente con contraseña conocida
- **WHEN** ejecuta `login` con ese usuario y esa contraseña
- **THEN** la respuesta no tiene errores
- **AND** `login` devuelve `id`, `usuario`, `nombre` y `rol` del usuario, con `rol` en mayúsculas
- **AND** la respuesta setea la cookie `sid` con `HttpOnly` y `SameSite=Lax`

#### Scenario: CA-2 yo devuelve el usuario después del login
- **GIVEN** un usuario que ejecutó `login` con credenciales válidas
- **WHEN** consulta `yo` con la cookie `sid` que recibió
- **THEN** la respuesta no tiene errores
- **AND** `yo` devuelve el mismo usuario que devolvió `login`

#### Scenario: CA-3 login regenera la sesión e invalida la cookie anterior
- **GIVEN** un usuario con una sesión activa y su cookie `sid`
- **WHEN** ejecuta `login` con credenciales válidas enviando esa cookie `sid`
- **THEN** la respuesta setea una cookie `sid` con un valor distinto del anterior
- **AND** `yo` con la cookie `sid` anterior devuelve `null`

### Requirement: Login inválido con mensaje genérico
Si las credenciales no son válidas, `login` MUST rechazar la petición con `extensions.code` `UNAUTHENTICATED` y el mensaje "Necesitás iniciar sesión.", con el mismo código y el mismo mensaje para un usuario inexistente, una contraseña incorrecta y un payload de inyección SQL (dec. 16 y 33). No MUST crear sesión ni setear la cookie `sid`. Origen: VUL-01 y VUL-19 en `VULNERABILIDADES.md`, falla 17.

#### Scenario: CA-4 rechaza un usuario inexistente con UNAUTHENTICATED
- **GIVEN** un nombre de usuario que no existe
- **WHEN** ejecuta `login` con ese usuario y cualquier contraseña
- **THEN** la respuesta tiene un error con `extensions.code` `UNAUTHENTICATED` y el mensaje "Necesitás iniciar sesión."
- **AND** no setea la cookie `sid`
- **AND** no incluye datos de ningún usuario

#### Scenario: CA-5 rechaza una contraseña incorrecta igual que un usuario inexistente
- **GIVEN** un usuario existente
- **WHEN** ejecuta `login` con ese usuario y una contraseña incorrecta
- **THEN** la respuesta tiene un error con `extensions.code` `UNAUTHENTICATED` y el mensaje "Necesitás iniciar sesión."
- **AND** el código y el mensaje son iguales a los de CA-4
- **AND** no setea la cookie `sid`

#### Scenario: CA-6 rechaza un payload de inyección SQL
- **GIVEN** un visitante sin sesión
- **WHEN** ejecuta `login` con `' OR 1=1 --` como usuario y cualquier contraseña
- **THEN** la respuesta tiene un error con `extensions.code` `UNAUTHENTICATED` y el mensaje "Necesitás iniciar sesión."
- **AND** no setea la cookie `sid`
- **AND** no se crea ninguna sesión en el servidor

### Requirement: Validación de la entrada del login
Si `usuario` o `contrasena` llegan vacíos, `login` MUST rechazar la petición con `extensions.code` `BAD_USER_INPUT`, con un mensaje que no repite la entrada (dec. 30). La entrada vacía MUST sumar un intento fallido al límite de intentos compartido con el REST (dec. 35).

#### Scenario: CA-7 rechaza usuario o contraseña vacíos con BAD_USER_INPUT y suma un intento fallido
- **GIVEN** un visitante sin sesión
- **WHEN** ejecuta `login` con `usuario` vacío, o con `contrasena` vacía
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** el mensaje es "Los datos enviados no son válidos." y no repite lo que se envió
- **AND** la entrada suma un intento fallido al límite compartido (dec. 35)
- **AND** no setea la cookie `sid`

### Requirement: Límite de intentos de login compartido con el REST
La API SHALL limitar los intentos fallidos de login a 5 cada 15 minutos por IP, con un solo contador para `login` de GraphQL y `POST /api/auth/login` del REST. Superado el límite, `login` MUST responder `extensions.code` `TOO_MANY_REQUESTS`, aunque las credenciales sean válidas. Los logins exitosos no MUST contar para el límite. Origen: VUL-14 en `VULNERABILIDADES.md`.

#### Scenario: CA-8 el sexto intento fallido responde TOO_MANY_REQUESTS
- **GIVEN** 5 intentos de login fallidos desde la misma IP en los últimos 15 minutos
- **WHEN** desde esa IP ejecuta `login` con credenciales válidas
- **THEN** la respuesta tiene un error con `extensions.code` `TOO_MANY_REQUESTS`
- **AND** no setea la cookie `sid`

#### Scenario: CA-9 los logins exitosos no cuentan para el límite
- **GIVEN** una IP que hizo varios logins exitosos y menos de 5 fallidos en los últimos 15 minutos
- **WHEN** desde esa IP ejecuta `login` con credenciales válidas
- **THEN** la respuesta no tiene errores
- **AND** setea la cookie `sid`

### Requirement: Intentos de login con alias
Cada `login` con alias que se ejecuta dentro de una operación SHALL contar como un intento para el límite de intentos. Como `login` es `Usuario!`, el primer `login` que falla corta los siguientes de la misma operación (dec. 39). Una operación con más alias que el máximo general MUST rechazarse antes de ejecutarse, con `extensions.code` `BAD_USER_INPUT`. El máximo lo define el change `servidor-graphql` (dec. 36: 5). Origen: falla 26.

#### Scenario: CA-10 una operación con varios login inválidos suma un solo intento
- **GIVEN** una IP sin intentos fallidos en los últimos 15 minutos
- **WHEN** ejecuta una operación con varios `login` con alias y credenciales inválidas, sin superar el máximo de alias
- **THEN** se ejecuta solo el primer `login`, porque `login` es `Usuario!` y su error corta los siguientes
- **AND** la respuesta tiene un error con `extensions.code` `UNAUTHENTICATED` y `data` `null`
- **AND** el contador de esa IP suma un solo intento fallido
- **AND** al llegar a 5 intentos fallidos, los `login` siguientes responden `extensions.code` `TOO_MANY_REQUESTS`

#### Scenario: CA-11 rechaza una operación con más alias que el máximo
- **GIVEN** el máximo de alias por operación definido en `servidor-graphql`
- **WHEN** se envía una operación con más `login` con alias que ese máximo
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** no se ejecuta ningún `login`
- **AND** no setea la cookie `sid` ni crea ninguna sesión

### Requirement: Logout cierra la sesión en el servidor
La mutación `logout` SHALL borrar la sesión del servidor y la cookie `sid`, y devolver `true`. Sin sesión, MUST devolver `true` sin errores.

#### Scenario: CA-12 logout con sesión la cierra en el servidor
- **GIVEN** un usuario con sesión activa
- **WHEN** ejecuta `logout` con su cookie `sid`
- **THEN** `logout` devuelve `true` y la respuesta no tiene errores
- **AND** `yo` con la misma cookie `sid` devuelve `null`

#### Scenario: CA-13 logout borra la cookie de sesión
- **GIVEN** un usuario con sesión activa
- **WHEN** ejecuta `logout` con su cookie `sid`
- **THEN** la respuesta incluye un `Set-Cookie` que vence la cookie `sid`

#### Scenario: CA-14 logout sin sesión devuelve true
- **GIVEN** un visitante sin sesión
- **WHEN** ejecuta `logout`
- **THEN** `logout` devuelve `true`
- **AND** la respuesta no tiene errores

### Requirement: Logout protegido contra CSRF
La API MUST rechazar un `logout` enviado como petición simple (`Content-Type` `text/plain`, `application/x-www-form-urlencoded` o `multipart/form-data`, sin cabecera de preflight) o por GET, sin ejecutarlo, mediante la `csrfPrevention` de Apollo. El rechazo MUST tener `extensions.code` `BAD_USER_INPUT` (dec. 34). Origen: falla 8.

#### Scenario: CA-15 rechaza un logout enviado como petición simple
- **GIVEN** un usuario con sesión activa
- **WHEN** se envía `logout` por POST con `Content-Type` `text/plain` y su cookie `sid`, sin cabecera de preflight
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** `logout` no se ejecuta
- **AND** `yo` con la misma cookie `sid` sigue devolviendo el usuario

#### Scenario: CA-16 rechaza un logout enviado por GET
- **GIVEN** un usuario con sesión activa
- **WHEN** se envía `logout` por GET con su cookie `sid`
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** `logout` no se ejecuta
- **AND** `yo` con la misma cookie `sid` sigue devolviendo el usuario

### Requirement: Cookie de sesión compartida con el TP4
GraphQL y `/api/auth/*` SHALL usar la misma cookie `sid` y el mismo almacén de sesiones. Una sesión iniciada por cualquiera de los dos MUST reconocerse en el otro, y un logout por GraphQL MUST cerrarla también para el REST.

#### Scenario: CA-17 el REST reconoce un login hecho por GraphQL
- **GIVEN** un usuario que ejecutó `login` por GraphQL con credenciales válidas
- **WHEN** pide `GET /api/auth/yo` con la cookie `sid` que recibió
- **THEN** la respuesta tiene estado 200
- **AND** incluye el mismo usuario

#### Scenario: CA-18 GraphQL reconoce un login hecho por el REST
- **GIVEN** un usuario que inició sesión con `POST /api/auth/login` con credenciales válidas
- **WHEN** consulta `yo` por GraphQL con la cookie `sid` que recibió
- **THEN** la respuesta no tiene errores
- **AND** `yo` devuelve el mismo usuario

#### Scenario: CA-19 un logout por GraphQL cierra la sesión para el REST
- **GIVEN** un usuario con sesión activa
- **WHEN** ejecuta `logout` por GraphQL con su cookie `sid`
- **THEN** `GET /api/auth/yo` con la misma cookie `sid` responde 401

### Requirement: yo devuelve el usuario de la sesión o null
La query `yo` SHALL devolver el usuario de la sesión, con `rol` en mayúsculas. Si no hay sesión, si la sesión venció o si la cookie `sid` no corresponde a ninguna sesión, MUST devolver `null` sin errores (dec. 6).

#### Scenario: CA-20 yo sin sesión devuelve null
- **GIVEN** un visitante sin sesión
- **WHEN** consulta `yo`
- **THEN** `yo` es `null`
- **AND** la respuesta no tiene errores

#### Scenario: CA-21 yo con sesión de rol CLIENTE devuelve el usuario
- **GIVEN** un usuario con sesión activa y rol CLIENTE
- **WHEN** consulta `yo` con su cookie `sid`
- **THEN** la respuesta no tiene errores
- **AND** `yo` devuelve el usuario con `rol` `CLIENTE`

#### Scenario: CA-22 yo con sesión vencida devuelve null
- **GIVEN** una cookie `sid` de una sesión vencida
- **WHEN** consulta `yo` con esa cookie
- **THEN** `yo` es `null`
- **AND** la respuesta no tiene errores

#### Scenario: CA-23 yo con una cookie que no corresponde a ninguna sesión devuelve null
- **GIVEN** una cookie `sid` con un valor que no corresponde a ninguna sesión
- **WHEN** consulta `yo` con esa cookie
- **THEN** `yo` es `null`
- **AND** la respuesta no tiene errores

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

### Requirement: Consulta del token CSRF propio

La API SHALL ofrecer `Query.csrfToken: String` sin argumentos para cualquier rol. MUST usar la misma lectura por petición que `yo`. En los escenarios de consulta se utiliza POST /graphql con application/json y una operación válida dentro de los límites. Todas esas respuestas MUST tener HTTP 200 y omitir `errors`.

#### Scenario: CA-24 consulta anónima
- **GIVEN** una petición sin cookie de sesión
- **WHEN** ejecuta `query ObtenerCsrfToken { csrfToken }`
- **THEN** recibe exactamente `{"data":{"csrfToken":null}}`

#### Scenario: CA-25 token de una sesión vigente
- **GIVEN** una sesión activa con un token conocido y su cookie sid
- **WHEN** consulta csrfToken y yo en la misma operación
- **THEN** recibe exactamente el token almacenado y la identidad de esa misma sesión

#### Scenario: CA-26 cookie inutilizable
- **GIVEN** por separado sid vacía, mal codificada, desconocida o alterada sin coincidencia en el almacén
- **WHEN** consulta csrfToken con cada variante
- **THEN** cada respuesta coincide con la de CA-24

#### Scenario: CA-27 aislamiento entre sesiones
- **GIVEN** dos sesiones independientes A y B con tokens distintos conocidos
- **WHEN** consulta csrfToken en peticiones sucesivas con las cookies A, B y A
- **THEN** recibe exclusivamente los tokens de A, B y A en ese orden

#### Scenario: CA-28 sesión invalidada o vencida
- **GIVEN** una cookie de una sesión destruida y otra de una sesión cuyo vencimiento ya llegó
- **WHEN** consulta csrfToken por separado con cada cookie
- **THEN** ambas respuestas coinciden con CA-24 y ninguna sesión queda activa

#### Scenario: CA-29 lectura sin renovación
- **GIVEN** una sesión válida con su estado registrado antes de la consulta
- **WHEN** consulta dos veces csrfToken con la misma cookie
- **THEN** ambas lecturas devuelven el token original sin Set-Cookie, altas, sustitución ni cambios en el usuario, token o fechas de la sesión

### Requirement: Transición de la obtención del token para imágenes

El panel SHALL usar la consulta nombrada mediante el cliente común para la subida autorizada. La API MUST conservar la validación CSRF de la subida y retirar el GET de obtención al terminar la transición.

#### Scenario: CA-30 obtención previa en el panel
- **GIVEN** un ADMIN que solicita una subida con una imagen permitida
- **WHEN** el panel ejecuta `query ObtenerCsrfToken { csrfToken }` mediante consultar
- **THEN** solo tras una respuesta GraphQL exitosa con csrfToken de tipo cadena no vacía y sin cambio de sesión detectado envía un único POST a /api/admin/imagenes con cookies del mismo origen y el token en X-CSRF-Token, sin consultar el GET anterior
- **AND** ante null, token vacío o en blanco, respuesta inválida, error o cambio de sesión detectado por la aplicación descarta el resultado y omite el POST
- **AND** el panel no lee la sid HttpOnly ni persiste el token. Si la sesión cambia sin que lo detecte, el servidor comprueba la sesión efectiva del POST y rechaza la subida sin escritura si falta la sesión o el token no le corresponde, según CA-31 para el cruce entre sesiones

#### Scenario: CA-31 comprobación del token en la subida
- **GIVEN** dos sesiones ADMIN A y B con tokens distintos obtenidos por GraphQL, mismo origen y un PNG válido
- **WHEN** B envía POST /api/admin/imagenes con X-CSRF-Token de A y luego con el de B
- **THEN** el primer intento recibe 403 con `Token anti-CSRF inválido o faltante.` sin escritura y el segundo recibe 201 con la URL de la imagen guardada

#### Scenario: CA-32 retiro definitivo del GET
- **GIVEN** el panel y las pruebas migrados
- **WHEN** se solicita GET /api/auth/csrf-token con y sin sesión
- **THEN** ambos pedidos reciben 404 con `Ruta no encontrada.` sin token y la consulta GraphQL sigue cumpliendo CA-24 y CA-25
