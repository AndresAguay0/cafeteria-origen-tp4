## ADDED Requirements

### Requirement: Transporte de sesión y de la subida protegida
El auxiliar SHALL enviar `POST /api/admin/imagenes` con token propio leído según CA-66 a CA-68. MUST preservar las peticiones negativas deliberadas y el rechazo ante pérdida de sesión. Las operaciones GraphQL MUST conservar la prevención de CSRF de Apollo y usar el transporte JSON aprobado.

#### Scenario: CA-69 el único POST REST autenticado conserva las protecciones de imágenes
- **GIVEN** una sesión ADMIN verificada y el auxiliar de subida
- **WHEN** se prepara una carga válida y se prueban por separado el token omitido y el token de otra sesión
- **THEN** la escritura válida usa el token propio, y cada rechazo se observa sin que el auxiliar reponga el token ni escriba archivos, según `imagenes-ruta` y CA-31

#### Scenario: CA-70 sesión y pedidos usan GraphQL directamente
- **GIVEN** los casos de login inicial y repetido y de alta de pedido pública, con agentes aislados y el rol aprobado para cualquier cambio de estado
- **WHEN** el participante envía `login`, `crearPedido` y `cambiarEstadoPedido` con sus variables válidas
- **THEN** cada operación se envía solamente a `POST /graphql` JSON con cookies aplicables, sin lectura previa de token, y confirma HTTP 200, datos esperados y ausencia de errores

#### Scenario: CA-71 cierre y reutilización de sid
- **GIVEN** un BARISTA que inició sesión por GraphQL y cuya identidad y token propio fueron comprobados
- **WHEN** ejecuta `logout` por GraphQL y vuelve a presentar la sid original
- **THEN** el cierre devuelve `true` sin errores y vence la cookie; `yo` y `csrfToken` devuelven campos presentes con valor null sin errores y el almacén confirma la invalidación

## MODIFIED Requirements

### Requirement: Validación de la entrada del login
Si `usuario` o `contrasena` llegan vacíos, `login` MUST rechazar la petición con `extensions.code` `BAD_USER_INPUT`, con un mensaje que no repite la entrada (dec. 30). La entrada vacía MUST sumar un intento fallido al límite de intentos (dec. 35).

#### Scenario: CA-7 rechaza usuario o contraseña vacíos con BAD_USER_INPUT y suma un intento fallido
- **GIVEN** un visitante sin sesión
- **WHEN** ejecuta `login` con `usuario` vacío, o con `contrasena` vacía
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** el mensaje es "Los datos enviados no son válidos." y no repite lo que se envió
- **AND** la entrada suma un intento fallido al límite compartido (dec. 35)
- **AND** no setea la cookie `sid`

### Requirement: Límite de intentos de login
La API SHALL limitar los intentos fallidos de login a 5 cada 15 minutos por IP, para `login` de GraphQL. Superado el límite, `login` MUST responder `extensions.code` `TOO_MANY_REQUESTS`, aunque las credenciales sean válidas. Los logins exitosos no MUST contar para el límite. Origen: VUL-14 en `VULNERABILIDADES.md`.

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

## REMOVED Requirements

### Requirement: Cookie de sesión compartida con el TP4

**Motivo** — CA-17 a CA-19 exigían interoperar con `/api/auth`. Se conserva la cookie compartida por GraphQL y la subida protegida mediante `imagenes-ruta`, `sesion` CA-31 y la invalidación de CA-12 y CA-71.

### Requirement: Logout REST autenticado del TP4

**Motivo** — CA-71 pasa al requisito de transporte y conserva identidad, token previo, invalidación y reutilización de la sid por GraphQL.

### Requirement: Transporte de las operaciones TP4

**Motivo** — Los verbos de negocio del auxiliar dejan de existir. CA-69 a CA-71 se trasladan al transporte final.

## RENAMED Requirements

- FROM: `### Requirement: Límite de intentos de login compartido con el REST`
- TO: `### Requirement: Límite de intentos de login`
