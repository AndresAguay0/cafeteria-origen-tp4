# Cierre de Apollo en aplicaciones Express

## ADDED Requirements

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
