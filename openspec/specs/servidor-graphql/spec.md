# servidor-graphql Specification

## Purpose
Define el endpoint `/graphql` de la API de Cafetería Origen y las protecciones comunes a todas las operaciones: contexto de sesión, CSRF, errores sin datos internos, máximo de alias por operación y batching desactivado.

## Requirements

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

### Requirement: Introspección según el entorno

El servidor SHALL rechazar la introspección del esquema y de tipos en producción, permitirla en desarrollo y conservar las consultas ordinarias en producción (decisiones 30, 31, 38 y 49). Todos los escenarios usan POST `/graphql` con cuerpo `application/json`, Express, Apollo, esquema y resolvers reales.

#### Scenario: CA-25 rechaza introspección del esquema en producción
- **GIVEN** la aplicación real iniciada con `NODE_ENV=production`
- **WHEN** se envía la consulta válida `{ __schema { queryType { name } } }`
- **THEN** responde HTTP 400 en `application/json`, sin `data`, con `errors` no vacío. Cada error contiene únicamente `message` igual a «Los datos enviados no son válidos.» y `extensions` con el único par `code: "BAD_USER_INPUT"`. El cuerpo solo contiene `errors`, sin información del esquema, nombres sugeridos, trazas de pila ni detalles internos.

#### Scenario: CA-26 rechaza introspección de tipos en producción
- **GIVEN** la aplicación real iniciada con `NODE_ENV=production`
- **WHEN** se envía la consulta válida `{ __type(name: "Query") { name } }`
- **THEN** responde HTTP 400 en `application/json`, sin `data`, con `errors` no vacío. Cada error contiene únicamente `message` igual a «Los datos enviados no son válidos.» y `extensions` con el único par `code: "BAD_USER_INPUT"`. El cuerpo solo contiene `errors`, sin información del esquema, nombres sugeridos, trazas de pila ni detalles internos.

#### Scenario: CA-27 permite introspección estándar en desarrollo
- **GIVEN** la aplicación real iniciada con `NODE_ENV=development` y la introspección exenta de profundidad y costo según la decisión 49
- **WHEN** se envía la consulta completa de `getIntrospectionQuery()` de `graphql`
- **THEN** responde HTTP 200 sin `errors`, con `data.__schema.queryType.name` igual a `Query` y una lista `data.__schema.types` que incluye el objeto de tipo `Query`.

#### Scenario: CA-28 permite consultas ordinarias en producción
- **GIVEN** la aplicación real iniciada con `NODE_ENV=production`
- **WHEN** se envía `{ __typename }`
- **THEN** responde HTTP 200 sin `errors`, con el cuerpo JSON `{"data":{"__typename":"Query"}}`, lo que descarta un bloqueo general de consultas.

### Requirement: Ejecución en desarrollo de las pruebas de errores GraphQL

La batería SHALL conservar íntegramente CA-17, CA-12 y CA-22 de esta capacidad en `tests/seguridad-graphql.test.ts`, incluidos sus nombres, precondiciones, aplicaciones y aserciones. Cada cuerpo seleccionado MUST ejecutarse exactamente una vez con `NODE_ENV=development` definido antes de cargar directa o indirectamente `src/config.ts`, `src/app.ts` o construir Apollo. La ejecución MUST NOT alterar el entorno del proceso principal ni cambiar temporalmente `NODE_ENV` tras importar la aplicación.

#### Scenario: CA-29 ejecución efectiva desde testing

- **GIVEN** la batería principal acreditada de `base-testing` con `NODE_ENV=test`
- **WHEN** selecciona CA-17, CA-12 y CA-22, juntos o por separado
- **THEN** cada criterio solicitado completa sus comprobaciones en un proceso independiente en desarrollo, sin recursión ni repetición en el principal, que permanece en `test` durante y después de la ejecución incluso ante fallos
- **AND** CA-17 usa la aplicación real y las cuatro consultas originales de campo, argumento, tipo y enum. Cada lista contiene errores y todos tienen `extensions.code` igual a `BAD_USER_INPUT` y mensaje «Los datos enviados no son válidos.». Cada cuerpo completo excluye «Did you mean» y el nombre sugerido correspondiente (`productos`, `limit`, `Query`, `EXPRESO`)
- **AND** CA-12 usa `appDePrueba()` para CSRF, validación y fallo interno. Cada lista contiene errores y en todos `extensions.stacktrace` es `undefined` y el mensaje pertenece a `MENSAJES_FIJOS` original
- **AND** CA-22 envía a la aplicación real el JSON original de 102 401 bytes UTF-8 con `Café-CA-22`, recibe HTTP 413, descarta la marca en el texto y exige igualdad estructural estricta con `{"errors":[{"message":"Los datos enviados no son válidos.","extensions":{"code":"BAD_USER_INPUT"}}]}`

#### Scenario: CA-30 ejecución habitual en desarrollo

- **GIVEN** el archivo iniciado en `development` con aislamiento acreditado
- **WHEN** se ejecutan CA-17, CA-12 y CA-22 por la vía habitual
- **THEN** se ejecuta directamente una vez cada cuerpo seleccionado con el mismo nombre y todas las comprobaciones de CA-29, sin nueva delegación ni cambios en el entorno

#### Scenario: CA-31 rechazo de una ejecución sin éxito comprobado

- **GIVEN** la delegación de cualquiera de CA-17, CA-12 y CA-22
- **WHEN** falta la selección, es vacía, incorrecta o ambigua, el caso se omite, queda pendiente, se cancela, se duplica o falta evidencia de finalización satisfactoria del cuerpo exacto
- **THEN** falla la prueba principal correspondiente incluso con salida 0
- **AND** también falla ante error de arranque, aserción fallida, señal, salida distinta de cero, cierre inesperado o vencimiento del plazo, y se espera la limpieza de todos los procesos iniciados sin modificar el entorno principal

#### Scenario: CA-32 destino exclusivo de testing

- **GIVEN** el entorno principal acreditado mediante `base-testing` de E y cualquier ejecución directa o delegada de CA-17, CA-12 y CA-22
- **WHEN** se determina la configuración efectiva del proceso que cargará la aplicación
- **THEN** antes de importar la aplicación se demuestra que el proceso conserva el destino y el rol exclusivos de testing acreditados, sin valores por defecto, credenciales externas, destinos no acreditados ni inicialización de datos comunes
- **AND** si la configuración explícita, el aislamiento efectivo de red y las restricciones del rol demuestran esa conservación, no se exige otra conexión de acreditación por hijo
- **AND** si falta esa garantía se bloquea la ejecución antes de cargar la aplicación, aunque el padre haya sido acreditado

### Requirement: Cierre explícito de Apollo por aplicación

`crearApp(opciones?)` SHALL seguir devolviendo Express de forma síncrona. Cada app creada, incluida la exportada por defecto, MUST exponer `detenerApollo(): Promise<void>`, que espera el cierre del servidor Apollo asociado a esa app. El cierre SHALL funcionar sin peticiones previas y las llamadas repetidas o concurrentes MUST esperar el mismo resultado. Las aplicaciones activas conservan sus contratos HTTP, contexto y protecciones.

#### Scenario: CA-33 Supertest comprueba el cierre de la app de prueba

- **GIVEN** una app creada con `crearApp({ typeDefs, resolvers })` con una consulta de prueba cuyo resolver observa el contexto de la petición
- **WHEN** Supertest envía la consulta por POST JSON a `/graphql` sin sesión, se espera `detenerApollo()` y Supertest repite la consulta
- **THEN** la primera respuesta contiene el dato esperado sin errores y el resolver observa el contexto de la petición sin sesión
- **AND** después del cierre la consulta obtiene un error con `extensions.code` igual a `INTERNAL_SERVER_ERROR`, sin datos ni detalles internos, y el resolver no vuelve a ejecutarse

#### Scenario: CA-34 El cierre de la aplicación por defecto es independiente

- **GIVEN** el export por defecto de `src/app.ts` y otra app creada con `crearApp`, ambas utilizables con Supertest
- **WHEN** se comprueba que la consulta `{ __typename }` funciona en ambas, se espera el cierre de Apollo de la instancia por defecto y se repite la consulta
- **THEN** la instancia por defecto responde con `extensions.code` igual a `INTERNAL_SERVER_ERROR`, sin datos ni detalles internos, y la otra app sigue respondiendo correctamente

#### Scenario: CA-35 El cierre espera el arranque y admite llamadas repetidas

- **GIVEN** una app recién creada, sin peticiones previas, obtenida mediante `crearApp` o al importar por primera vez la instancia por defecto en un contexto aislado
- **WHEN** se invoca `detenerApollo()` inmediatamente y se vuelve a invocar durante y después del cierre
- **THEN** las llamadas completan tras una sola detención efectiva de su servidor Apollo, que ya no ejecuta operaciones GraphQL

### Requirement: Superficie HTTP final
La API SHALL exponer `/graphql` con Apollo Server 4 montado sobre Express con `expressMiddleware`. La superficie literal bajo `/api` SHALL limitarse a `GET /api/salud` y `POST /api/admin/imagenes`, además del manejo HTTP implícito de Express para las rutas vigentes. El resto MUST usar el 404 JSON de `/api`. El middleware de sesión, los servicios, los archivos públicos y `/uploads`, el SDL y las protecciones comunes MUST conservarse.

#### Scenario: CA-1 responde una consulta por POST application/json
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía `{ __typename }` por POST con `Content-Type` `application/json`
- **THEN** la respuesta tiene estado 200
- **AND** `data.__typename` es `"Query"`
- **AND** la respuesta no tiene errores

#### Scenario: CA-2 salud y rutas inexistentes conservan su contrato
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se pide `GET /api/salud` y una ruta inexistente bajo `/api`
- **THEN** `GET /api/salud` responde 200 con `ok: true` y `servicio: "cafeteria-origen"`
- **AND** la ruta inexistente responde 404

#### Scenario: CA-29 no quedan rutas de negocio ni de diagnóstico bajo /api
- **GIVEN** el inventario de métodos y rutas del diseño, con agentes anónimo y ADMIN, y cabeceras válidas cuando correspondían
- **WHEN** se solicitan las rutas retiradas y se comprueban los montajes efectivos de Express
- **THEN** todas devuelven 404 JSON, sin datos protegidos, efectos de negocio, sesiones nuevas, escrituras ni invocaciones del diagnóstico
- **AND** `POST /api/admin/imagenes` conserva el contrato de `imagenes-ruta` y `sesion` CA-24 a CA-32, incluido el aislamiento entre tokens

#### Scenario: CA-30 solo graphql.js realiza las peticiones del frontend
- **GIVEN** el sitio, el panel y la barra con sus scripts publicados
- **WHEN** se aplican R1 y R2 de `cliente-graphql` a los scripts y sus consumidores
- **THEN** solo `graphql.js` usa `fetch`, las operaciones de negocio usan `consultar` con documentos nombrados y variables y el único POST REST de la interfaz es el de `subirImagen`
- **AND** se conservan R3 a R6 y los recorridos aprobados, sin fallback REST

#### Scenario: CA-31 la retirada conserva la cobertura y la evidencia operativa
- **GIVEN** las selecciones funcionales y de seguridad vigentes y el inventario de casos del diseño
- **WHEN** se verifica la retirada por los perfiles ya autorizados para cada recorrido
- **THEN** cada aserción aplicable tiene un caso efectivo o un equivalente existente identificado y cada retiro tiene motivo por caso
- **AND** una selección alterada sin acreditar, un fallo, una omisión o un cierre incierto impiden acreditar la batería
- **AND** el checklist verifica los controles vigentes y la ausencia del diagnóstico, con evidencia obtenida sobre la revisión final
