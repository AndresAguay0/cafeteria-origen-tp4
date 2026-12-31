## ADDED Requirements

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

## REMOVED Requirements

### Requirement: Endpoint /graphql

**Motivo** — Sustituye el requisito de coexistencia y conserva CA-1 y las comprobaciones de salud y 404 de CA-2.
