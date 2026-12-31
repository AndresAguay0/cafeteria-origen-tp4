## ADDED Requirements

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
