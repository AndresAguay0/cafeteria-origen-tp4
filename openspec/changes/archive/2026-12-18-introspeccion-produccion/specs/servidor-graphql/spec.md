# Spec Delta

## ADDED Requirements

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
