## MODIFIED Requirements

### Requirement: Cookies mal codificadas ignoradas
Al leer la sesión, la API SHALL ignorar solo las cookies cuyo valor no se puede decodificar (por ejemplo `x=%`) y leer las demás, sin importar el orden (dec. 47). Una cookie `sid` mal codificada MUST tratarse como si no hubiera sesión. Una cookie mal codificada MUST NOT provocar un estado 500 ni `INTERNAL_SERVER_ERROR`. Las cookies bien codificadas MUST seguir decodificándose.

#### Scenario: CA-1 reconoce la sesión aunque haya otra cookie mal codificada
- **GIVEN** una sesión activa con usuario, sid y token conocidos
- **WHEN** el mismo agente consulta por separado `yo` y `query ObtenerCsrfToken { csrfToken }` por GraphQL y GET /api/auth/yo con `x=%` antes y después de la sid en dos recorridos
- **THEN** en ambos órdenes cada operación GraphQL responde 200 sin errors, con yo.usuario igual al usuario esperado y data.csrfToken igual al token almacenado respectivamente
- **AND** GET /api/auth/yo responde 200 con usuario.username de esa sesión en ambos órdenes

#### Scenario: CA-2 trata una cookie sid mal codificada como una petición sin sesión
- **GIVEN** una petición con la cookie `sid=%`
- **WHEN** el mismo agente consulta por separado `yo` y `query ObtenerCsrfToken { csrfToken }` por GraphQL y GET /api/auth/yo con esa cookie
- **THEN** ambas operaciones GraphQL responden 200 sin errors con data.yo y data.csrfToken presentes y null respectivamente
- **AND** GET /api/auth/yo responde 401

#### Scenario: CA-3 sigue decodificando una cookie bien codificada
- **GIVEN** una sesión activa cuyo id contiene un espacio
- **WHEN** consulta `GET /api/auth/yo` con ese id codificado con `%20` en la cookie `sid`
- **THEN** la respuesta tiene estado 200 y trae el usuario de esa sesión
