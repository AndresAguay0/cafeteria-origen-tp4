# sesion-cookies Specification

## Purpose
Define cómo lee la API las cookies de una petición cuando alguna está mal codificada, para que una cookie ajena a la app no impida iniciar sesión, cerrarla ni usarla, por GraphQL o por REST.

## Requirements

### Requirement: Cookies mal codificadas ignoradas
Al leer la sesión, la API SHALL ignorar solo las cookies cuyo valor no se puede decodificar (por ejemplo `x=%`) y leer las demás, sin importar el orden (dec. 47). Una cookie `sid` mal codificada MUST tratarse como si no hubiera sesión. Una cookie mal codificada MUST NOT provocar un estado 500 ni `INTERNAL_SERVER_ERROR`. Las cookies bien codificadas MUST seguir decodificándose.

#### Scenario: CA-1 reconoce la sesión aunque haya otra cookie mal codificada
- **GIVEN** un usuario con sesión activa y su cookie `sid`
- **WHEN** consulta `yo` por GraphQL, `GET /api/auth/yo` y `GET /api/auth/csrf-token` con `x=%` antes de `sid`, y después con `x=%` detrás de `sid`
- **THEN** `yo` devuelve el usuario sin errores
- **AND** las dos rutas REST responden 200, con el usuario y con el token anti-CSRF de esa sesión

#### Scenario: CA-2 trata una cookie sid mal codificada como una petición sin sesión
- **GIVEN** una petición con la cookie `sid=%`
- **WHEN** consulta `yo` por GraphQL, `GET /api/auth/yo` y `GET /api/auth/csrf-token`
- **THEN** `yo` es `null` y la respuesta no tiene errores
- **AND** las dos rutas REST responden 401

#### Scenario: CA-3 sigue decodificando una cookie bien codificada
- **GIVEN** una sesión activa cuyo id contiene un espacio
- **WHEN** consulta `GET /api/auth/yo` con ese id codificado con `%20` en la cookie `sid`
- **THEN** la respuesta tiene estado 200 y trae el usuario de esa sesión

### Requirement: Login con una cookie mal codificada
Con credenciales válidas, `login` por GraphQL y `POST /api/auth/login` SHALL iniciar la sesión aunque la petición traiga una cookie mal codificada. Si también trae una cookie `sid` de una sesión anterior, esa sesión MUST borrarse del servidor antes de crear la nueva (dec. 32).

#### Scenario: CA-4 login por GraphQL funciona con una cookie mal codificada
- **GIVEN** un usuario existente con contraseña conocida
- **WHEN** ejecuta `login` con credenciales válidas y la cookie `x=%`, y después con la cookie `sid=%`
- **THEN** las dos respuestas tienen estado 200, no tienen errores y devuelven el usuario
- **AND** las dos setean una cookie `sid` nueva, que `yo` reconoce

#### Scenario: CA-5 login por REST funciona con una cookie mal codificada
- **GIVEN** un usuario existente con contraseña conocida
- **WHEN** envía `POST /api/auth/login` con credenciales válidas y la cookie `x=%`, y después con la cookie `sid=%`
- **THEN** las dos respuestas tienen estado 200
- **AND** las dos setean una cookie `sid` nueva, que `GET /api/auth/yo` reconoce

#### Scenario: CA-6 login borra la sesión anterior aunque haya una cookie mal codificada
- **GIVEN** un usuario con sesión activa y su cookie `sid`, en un caso por GraphQL y otro por REST
- **WHEN** inicia sesión con credenciales válidas, enviando esa cookie `sid` y `x=%`, en un caso por cada orden
- **THEN** la respuesta setea una cookie `sid` con un valor distinto del anterior
- **AND** la sesión anterior ya no existe en el servidor

### Requirement: Logout con una cookie mal codificada
`logout` por GraphQL y `POST /api/auth/logout` SHALL responder igual que si la cookie mal codificada no estuviera. Si la petición trae una sesión activa, MUST borrarla del servidor. El REST MUST seguir exigiendo el token anti-CSRF cuando hay sesión. Origen: falla 8.

#### Scenario: CA-7 logout sin sesión funciona con una cookie mal codificada
- **GIVEN** un visitante sin sesión
- **WHEN** cierra sesión por GraphQL y por REST con la cookie `x=%`, y después con la cookie `sid=%`
- **THEN** por GraphQL, `logout` devuelve `true` sin errores
- **AND** por REST, la respuesta tiene estado 200
- **AND** todas las respuestas incluyen un `Set-Cookie` que vence la cookie `sid`

#### Scenario: CA-8 logout cierra la sesión aunque haya otra cookie mal codificada
- **GIVEN** un usuario con sesión activa y su cookie `sid`, en un caso por GraphQL y otro por REST con token anti-CSRF válido
- **WHEN** cierra sesión enviando esa cookie `sid` y `x=%`, en un caso por cada orden
- **THEN** por GraphQL, `logout` devuelve `true` sin errores, y por REST, la respuesta tiene estado 200
- **AND** la sesión ya no existe en el servidor
- **AND** la respuesta incluye un `Set-Cookie` que vence la cookie `sid`

#### Scenario: CA-9 una cookie mal codificada no saltea el control anti-CSRF del logout por REST
- **GIVEN** un usuario con sesión activa y su cookie `sid`
- **WHEN** envía `POST /api/auth/logout` con esa cookie `sid` y `x=%`, sin token anti-CSRF, en un caso por cada orden
- **THEN** la respuesta tiene estado 403 y el mensaje exacto `Token anti-CSRF inválido o faltante.`
- **AND** la sesión sigue activa en el servidor
