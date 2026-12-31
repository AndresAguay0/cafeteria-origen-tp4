## ADDED Requirements

### Requirement: Login GraphQL con una cookie mal codificada
Con credenciales válidas, `login` por GraphQL SHALL iniciar la sesión aunque la petición traiga una cookie mal codificada. Si también trae una cookie `sid` de una sesión anterior, esa sesión MUST borrarse del servidor antes de crear la nueva (dec. 32).

#### Scenario: CA-4 login por GraphQL funciona con una cookie mal codificada
- **GIVEN** un usuario existente con contraseña conocida
- **WHEN** ejecuta `login` con credenciales válidas y la cookie `x=%`, y después con la cookie `sid=%`
- **THEN** las dos respuestas tienen estado 200, no tienen errores y devuelven el usuario
- **AND** las dos setean una cookie `sid` nueva, que `yo` reconoce

#### Scenario: CA-6 login borra la sesión anterior aunque haya una cookie mal codificada
- **GIVEN** un usuario con sesión activa y su cookie `sid`
- **WHEN** inicia sesión con credenciales válidas, enviando esa cookie `sid` y `x=%`, en un caso por cada orden
- **THEN** la respuesta setea una cookie `sid` con un valor distinto del anterior
- **AND** la sesión anterior ya no existe en el servidor

### Requirement: Logout GraphQL con una cookie mal codificada
`logout` por GraphQL SHALL responder igual que si la cookie mal codificada no estuviera. Si la petición trae una sesión activa, MUST borrarla del servidor. Origen: falla 8.

#### Scenario: CA-7 logout sin sesión funciona con una cookie mal codificada
- **GIVEN** un visitante sin sesión
- **WHEN** cierra sesión por GraphQL con la cookie `x=%`, y después con la cookie `sid=%`
- **THEN** por GraphQL, `logout` devuelve `true` sin errores
- **AND** todas las respuestas incluyen un `Set-Cookie` que vence la cookie `sid`

#### Scenario: CA-8 logout cierra la sesión aunque haya otra cookie mal codificada
- **GIVEN** un usuario con sesión activa y su cookie `sid`
- **WHEN** cierra sesión enviando esa cookie `sid` y `x=%`, en un caso por cada orden
- **THEN** por GraphQL, `logout` devuelve `true` sin errores
- **AND** la sesión ya no existe en el servidor
- **AND** la respuesta incluye un `Set-Cookie` que vence la cookie `sid`

#### Scenario: CA-9 una cookie mal codificada no afecta la prevención de CSRF en logout
- **GIVEN** una sesión activa y una cookie ajena mal codificada antes o después de la sid
- **WHEN** intenta `logout` como petición simple según `sesion` CA-15
- **THEN** Apollo rechaza con HTTP 400 y `extensions.code` `BAD_USER_INPUT`, y la sesión sigue activa en el servidor

## MODIFIED Requirements

### Requirement: Cookies mal codificadas ignoradas
Al leer la sesión, la API SHALL ignorar solo las cookies cuyo valor no se puede decodificar (por ejemplo `x=%`) y leer las demás, sin importar el orden (dec. 47). Una cookie `sid` mal codificada MUST tratarse como si no hubiera sesión. Una cookie mal codificada MUST NOT provocar un estado 500 ni `INTERNAL_SERVER_ERROR`. Las cookies bien codificadas MUST seguir decodificándose.

#### Scenario: CA-1 reconoce la sesión aunque haya otra cookie mal codificada
- **GIVEN** una sesión activa con usuario, sid y token conocidos
- **WHEN** el mismo agente consulta por separado `yo` y `query ObtenerCsrfToken { csrfToken }` por GraphQL con `x=%` antes y después de la sid en dos recorridos
- **THEN** en ambos órdenes cada operación GraphQL responde 200 sin errors, con yo.usuario igual al usuario esperado y data.csrfToken igual al token almacenado respectivamente

#### Scenario: CA-2 trata una cookie sid mal codificada como una petición sin sesión
- **GIVEN** una petición con la cookie `sid=%`
- **WHEN** el mismo agente consulta por separado `yo` y `query ObtenerCsrfToken { csrfToken }` por GraphQL con esa cookie
- **THEN** ambas operaciones GraphQL responden 200 sin errors con data.yo y data.csrfToken presentes y null respectivamente

#### Scenario: CA-3 sigue decodificando una cookie bien codificada
- **GIVEN** una sesión activa cuyo id contiene un espacio
- **WHEN** consulta `yo` por GraphQL con ese id codificado con `%20` en la cookie `sid`
- **THEN** la respuesta tiene HTTP 200, sin errores, y `data.yo` identifica al usuario de esa sesión

## REMOVED Requirements

### Requirement: Login con una cookie mal codificada

**Motivo** — CA-5 duplicaba CA-4 por el login retirado. Se conservan CA-4 y CA-6.

### Requirement: Logout con una cookie mal codificada

**Motivo** — Se conservan CA-7 y CA-8 en GraphQL y CA-9 usa la prevención de Apollo.
