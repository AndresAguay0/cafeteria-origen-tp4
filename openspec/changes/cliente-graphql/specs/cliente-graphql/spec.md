# Cliente GraphQL

## Purpose

Ofrecer un contrato común para enviar operaciones GraphQL y distinguir los datos utilizables de los errores de transporte y del servidor.

## ADDED Requirements

### Requirement: Envío centralizado de operaciones

El cliente SHALL exponer únicamente `globalThis.consultar(operacion, variables)` y `globalThis.subirImagen(entrada, csrfToken)`, manteniendo privadas sus funciones auxiliares. Cada pantalla MUST definir su operación GraphQL nombrada como constante y pasar los valores del usuario únicamente en variables. La subida de imágenes constituye la única excepción REST autorizada de este cliente.

#### Scenario: CA-1 Una solicitud por invocación
- **GIVEN** el script clásico cargado y una consulta o mutación nombrada
- **WHEN** la pantalla invoca `globalThis.consultar` una vez
- **THEN** el cliente envía un único POST a `/graphql` con `Content-Type: application/json` y un objeto JSON como cuerpo. Las únicas funciones globales publicadas por el script son `consultar` y `subirImagen`.

#### Scenario: CA-2 Documento y variables separados
- **GIVEN** la mutación `CrearPedido` y un objeto de variables con `input.items`
- **WHEN** se envía el pedido
- **THEN** el campo `query` conserva el documento completo con su nombre y `variables` conserva el objeto anidado con las cantidades numéricas

#### Scenario: CA-3 El texto de búsqueda no cambia la consulta
- **GIVEN** una constante `BuscarProductos` y dos búsquedas distintas, una con comillas, llaves y saltos de línea
- **WHEN** se envían ambas búsquedas
- **THEN** los dos documentos son idénticos a la constante y cada texto se recupera íntegro únicamente en `variables.filtro.texto`

#### Scenario: CA-18 Operaciones administrativas constantes
- **GIVEN** las operaciones GraphQL nombradas de `admin.js`
- **WHEN** el panel prepara una consulta o mutación
- **THEN** cada consumidor recibe por referencia un documento declarado con `const`, sin literales en la llamada ni interpolación de valores del usuario
- **AND** al extraer las operaciones se conserva literalmente el texto de cada documento y se mantienen sus variables, consumidores y posiciones de los argumentos

### Requirement: Sesión del mismo origen

El cliente SHALL delegar en el navegador el envío de las cookies existentes del mismo origen sin leer ni copiar el identificador de sesión.

#### Scenario: CA-4 Consulta con sesión existente
- **GIVEN** una cookie de sesión del sitio administrada por el navegador
- **WHEN** se invoca la consulta nombrada `ConsultarYo`
- **THEN** la solicitud permite credenciales del mismo origen y el cliente no inserta el identificador en la URL, el cuerpo ni encabezados manuales

### Requirement: Entrega de datos confirmados

La promesa SHALL resolverse con el objeto `data` solo ante HTTP 2xx, con datos válidos y sin errores. Un campo nullable puede valer `null`.

#### Scenario: CA-5 Éxito con campos opcionales
- **GIVEN** una respuesta HTTP 200 con `{"data":{"yo":null}}` sin errores
- **WHEN** el cliente procesa la respuesta
- **THEN** la promesa se resuelve con `{"yo":null}` y la pantalla puede reconocer que no hay sesión

### Requirement: Errores GraphQL en cualquier respuesta HTTP

El cliente MUST rechazar con una instancia nativa de `Error` ante un arreglo de errores no vacío, incluso con datos parciales. SHALL usar la primera entrada, conservar el código esperado en `extensions.code` y su `message` público válido. Los casos de respaldo se definen en CA-12.

#### Scenario: CA-6 Pedido rechazado con HTTP 200
- **GIVEN** HTTP 200 con `data: null` y un error con `extensions.code` igual a `BAD_USER_INPUT` y un mensaje público válido
- **WHEN** se procesa la respuesta de `CrearPedido`
- **THEN** la promesa se rechaza con un `Error` que conserva `extensions.code` igual a `BAD_USER_INPUT` y el mensaje público recibido

#### Scenario: CA-7 Identidad del error esperado
- **GIVEN** errores individuales con mensajes públicos válidos y `extensions.code` igual a `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND` o `TOO_MANY_REQUESTS`
- **WHEN** se procesa cada respuesta
- **THEN** cada `Error` conserva su `extensions.code` y su `message` original, incluso si el texto simulado difiere del predeterminado del servidor

#### Scenario: CA-8 Error GraphQL con HTTP no exitoso
- **GIVEN** HTTP 400 o 405 con un mensaje público válido y `extensions.code` igual a `BAD_USER_INPUT`
- **WHEN** se interpreta el cuerpo JSON
- **THEN** se rechaza con un `Error` que conserva `BAD_USER_INPUT` y el mensaje recibido pese al estado HTTP

#### Scenario: CA-9 Datos parciales y varios errores
- **GIVEN** HTTP 200 con datos parciales y dos errores con mensajes públicos válidos y `extensions.code` igual a `FORBIDDEN` y `NOT_FOUND`, en ese orden
- **WHEN** el cliente interpreta la respuesta
- **THEN** la promesa se rechaza con un `Error` que conserva el mensaje del primer error y `extensions.code` igual a `FORBIDDEN`, sin devolver los datos parciales

### Requirement: Fallos seguros de comunicación y del servidor

El cliente MUST usar instancias nativas de `Error` con mensajes de respaldo y descartar cuerpos crudos, causas y trazas del servidor. Los fallos locales SHALL carecer de `extensions`.

#### Scenario: CA-10 Fallo de red
- **GIVEN** una solicitud que falla antes de recibir respuesta
- **WHEN** el navegador informa una excepción de red
- **THEN** rechaza con un `Error` sin `extensions` y con «No se pudo conectar con el servidor.» sin reenviar la excepción

#### Scenario: CA-11 Respuesta inutilizable
- **GIVEN** JSON ilegible, un cuerpo sin objeto `data` ni errores, un campo `errors` mal formado o HTTP no exitoso con datos sin error GraphQL
- **WHEN** el cliente procesa cada variante
- **THEN** rechaza con un `Error` sin `extensions` y con «Respuesta inválida del servidor.»

#### Scenario: CA-12 Mensajes inválidos y errores inesperados
- **GIVEN** un primer error con uno de los cinco códigos de CA-6 y CA-7 y mensaje ausente, de otro tipo, vacío o solo con espacios en blanco, o bien un código interno, desconocido o ausente con posibles detalles técnicos
- **WHEN** se procesa el error
- **THEN** para un código esperado el `Error` conserva `extensions.code` y usa «No se pudo completar la operación.». Para `INTERNAL_SERVER_ERROR`, código desconocido o ausente usa `extensions.code` igual a `INTERNAL_SERVER_ERROR` y «Error interno.». En ambos casos descarta los detalles del servidor

### Requirement: Transporte centralizado de imágenes

El cliente SHALL centralizar la subida de imágenes mediante
`globalThis.subirImagen(entrada, csrfToken)`, utilizando
exclusivamente POST `/api/admin/imagenes`.

#### Scenario: CA-13 Subida protegida
- **GIVEN** una entrada con nombre, contenidoBase64 y un token CSRF válido obtenido mediante GraphQL
- **WHEN** se invoca subirImagen
- **THEN** se envía un único POST a `/api/admin/imagenes` con Content-Type application/json, credentials same-origin y el token en X-CSRF-Token
- **AND** el cuerpo contiene únicamente nombre y contenidoBase64

#### Scenario: CA-14 Token ausente o inválido
- **GIVEN** un token ausente, nulo, no textual, vacío o compuesto exclusivamente por espacios
- **WHEN** se invoca subirImagen
- **THEN** se rechaza la operación sin realizar ninguna solicitud HTTP ni obtener automáticamente otro token

#### Scenario: CA-15 Confirmación de subida
- **GIVEN** una respuesta HTTP 201 con una URL de imagen autorizada y una cantidad válida de bytes
- **WHEN** se procesa la respuesta
- **THEN** la promesa se resuelve con los datos confirmados de la imagen
- **AND** una respuesta inválida no se interpreta como una subida exitosa

#### Scenario: CA-16 Fallos seguros de subida
- **GIVEN** un rechazo HTTP, un fallo de red o una respuesta inválida
- **WHEN** el cliente procesa el resultado
- **THEN** rechaza con una instancia nativa de Error sin exponer detalles internos ni repetir automáticamente la solicitud
- **AND** permite distinguir los rechazos de autenticación y autorización

#### Scenario: CA-17 Alcance y privacidad
- **GIVEN** el transporte centralizado de imágenes
- **WHEN** se utiliza desde una pantalla
- **THEN** no permite elegir otra ruta HTTP, leer la cookie sid, persistir el token CSRF ni consultar el antiguo GET de obtención del token
- **AND** se conservan los comportamientos de CA-1 a CA-12
