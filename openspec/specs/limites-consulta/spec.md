# limites-consulta Specification

## Purpose
Define los límites de profundidad y de costo de las operaciones GraphQL, que se aplican antes de ejecutar cualquier campo. Origen: fallas 27 y 28.

## Requirements

### Requirement: Profundidad máxima por operación
La API SHALL aceptar operaciones de hasta 6 niveles de campos. El campo raíz cuenta como 1 y los campos sin subcampos también cuentan. Los campos dentro de fragmentos MUST contarse. Una operación que supere el máximo MUST rechazarse antes de ejecutar ningún campo, con `extensions.code` `BAD_USER_INPUT`. Origen: falla 27.

#### Scenario: CA-1 acepta una operación de profundidad 6
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía `{ pedido(id: 1) { mesa { pedidos(limit: 1) { mesa { pedidos(limit: 1) { id } } } } } }`
- **THEN** la respuesta no tiene errores

#### Scenario: CA-2 rechaza una operación de profundidad 7 con BAD_USER_INPUT
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía `{ pedido(id: 1) { mesa { pedidos(limit: 1) { mesa { pedidos(limit: 1) { mesa { numero } } } } } } }`
- **THEN** la respuesta tiene estado HTTP 400 y un error con `extensions.code` `BAD_USER_INPUT`
- **AND** no se ejecuta ningún campo

#### Scenario: CA-3 los campos dentro de fragmentos cuentan para la profundidad
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía la operación de CA-2 repartida entre fragmentos con nombre y un fragmento en línea
- **THEN** la respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** no se ejecuta ningún campo

### Requirement: Costo máximo por operación
La API SHALL aceptar operaciones de costo 1000 como máximo. Cada campo cuesta 1 más el costo de sus subcampos. En un campo con argumento `limit`, el costo de los subcampos MUST multiplicarse por `limit`. Si `limit` se omite o es `null`, vale 50 (dec. 9). Una operación que supere el máximo MUST rechazarse antes de ejecutar ningún campo, con `extensions.code` `TOO_MANY_REQUESTS` y estado HTTP 429. Origen: falla 28.

#### Scenario: CA-4 acepta una operación de costo 1000
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía una operación con `productos(limit: 100)` y 9 campos sin subcampos (901), y `resenas(limit: 98) { id }` (99)
- **THEN** la respuesta no tiene errores

#### Scenario: CA-5 rechaza una operación de costo 1001 con TOO_MANY_REQUESTS
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía la operación de CA-4 con `resenas(limit: 99) { id }` (100)
- **THEN** la respuesta tiene estado HTTP 429 y un error con `extensions.code` `TOO_MANY_REQUESTS`
- **AND** no se ejecuta ningún campo

#### Scenario: CA-6 un limit omitido o null cuenta como 50
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía `{ pedidos { mesa { pedidos { id } } } }` (2601), después con `limit: null` en las dos listas, y después con `limit: 5` en las dos (36)
- **THEN** las dos primeras respuestas tienen un error con `extensions.code` `TOO_MANY_REQUESTS`
- **AND** la tercera no tiene errores

#### Scenario: CA-7 el costo usa el valor de las variables en cada petición
- **GIVEN** la operación `query ($limit: Int) { pedidos(limit: $limit) { mesa { pedidos(limit: $limit) { id } } } }`
- **WHEN** se envía con `limit` 1 (4) y después, con el mismo documento, con `limit` 100 (10201)
- **THEN** la primera respuesta no tiene errores
- **AND** la segunda tiene un error con `extensions.code` `TOO_MANY_REQUESTS`
- **AND** si la variable se declara con valor por defecto 1 y no se envía, la respuesta no tiene errores

#### Scenario: CA-8 cada uso de un fragmento suma su costo
- **GIVEN** un fragmento sobre `Pedido` con 5 campos sin subcampos
- **WHEN** se envía una operación que lo usa en 3 alias de `pedidos` (753), y otra que lo usa en 4 (1004)
- **THEN** la primera respuesta no tiene errores
- **AND** la segunda tiene un error con `extensions.code` `TOO_MANY_REQUESTS`

#### Scenario: CA-9 un limit fuera de rango no baja el costo ni cambia su error
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envía `resenas` con todos sus campos y `limit` 0, -1, 101 o 1000000
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** una operación que supera el costo máximo se rechaza con `TOO_MANY_REQUESTS` aunque incluya otra lista con `limit` -1000

### Requirement: Consultas del panel y de la barra dentro de los límites
Las operaciones previstas para el panel de administración y la barra MUST pasar los dos límites con los `limit` de sus diseños.

#### Scenario: CA-10 las consultas del panel pasan los dos límites
- **GIVEN** las consultas `ConsultarResumenAdmin` con `limit` 5, `ConsultarProductosAdmin`, `ConsultarPedidosAdmin` y `ConsultarResenasAdmin` con `limit` 50 y con 100, `ConsultarProductoEdicion`, `ConsultarReportesAdmin`, `ConsultarVentasPorOrigen` y `ConsultarUsuariosAdmin`
- **WHEN** se envía cada una por separado
- **THEN** ninguna respuesta tiene errores

#### Scenario: CA-11 la consulta de la barra pasa los dos límites
- **GIVEN** la consulta `ConsultarBarra`, con los pedidos `PENDIENTE` y `EN_PREPARACION`, sus ítems y su mesa
- **WHEN** se envía con `limit` 50 (802)
- **THEN** la respuesta no tiene errores

### Requirement: Introspección exenta
Los campos `__schema` y `__type`, con sus subcampos, MUST NOT contar para la profundidad ni para el costo. Los demás campos de la misma operación MUST contarse. La exención no cambia cuándo está activa la introspección (dec. 38).

#### Scenario: CA-12 la consulta estándar de introspección pasa los dos límites
- **GIVEN** el servidor con `NODE_ENV` `development`
- **WHEN** se envía la consulta estándar de introspección de `graphql`
- **THEN** la respuesta no tiene errores y `data.__schema` tiene el esquema

#### Scenario: CA-13 agregar introspección no evita los límites
- **GIVEN** el servidor con `NODE_ENV` `development`
- **WHEN** se envía la operación de CA-2 con un campo `__schema` agregado, y la primera de CA-6 con un campo `__schema` agregado
- **THEN** la primera respuesta tiene un error con `extensions.code` `BAD_USER_INPUT`
- **AND** la segunda tiene un error con `extensions.code` `TOO_MANY_REQUESTS`
- **AND** no se ejecuta ningún campo

### Requirement: Mensajes fijos de los límites
El rechazo por profundidad MUST usar el mensaje "Los datos enviados no son válidos." y el rechazo por costo MUST usar "La consulta supera el costo permitido." (dec. 30 y 49). Ninguno MUST incluir el valor calculado, el máximo ni nombres del esquema.

#### Scenario: CA-14 los rechazos por profundidad y costo usan su mensaje fijo
- **GIVEN** el servidor con `/graphql` montado
- **WHEN** se envían la operación de CA-2 y la de CA-5
- **THEN** la primera respuesta tiene un solo error, con el mensaje "Los datos enviados no son válidos."
- **AND** la segunda tiene un solo error, con el mensaje "La consulta supera el costo permitido."
- **AND** cada error tiene solo `message` y `extensions.code`

#### Scenario: CA-15 los demás TOO_MANY_REQUESTS conservan su mensaje
- **GIVEN** un resolver de `login` que lanza un error con `extensions.code` `TOO_MANY_REQUESTS`
- **WHEN** se ejecuta `login`
- **THEN** el mensaje del error es "Demasiados intentos. Probá más tarde."

### Requirement: Ejecución en desarrollo de las pruebas de introspección y límites

La batería SHALL conservar íntegramente CA-12 y CA-13 de esta capacidad en `tests/seguridad-limites-consulta.test.ts`, incluidos sus nombres, precondiciones, aplicaciones y aserciones. Cada cuerpo seleccionado MUST ejecutarse exactamente una vez con `NODE_ENV=development` definido antes de cargar directa o indirectamente `src/config.ts`, `src/app.ts` o construir Apollo. La ejecución MUST NOT alterar el entorno del proceso principal ni cambiar temporalmente `NODE_ENV` tras importar la aplicación.

#### Scenario: CA-21 ejecución efectiva desde testing

- **GIVEN** la batería principal acreditada de `base-testing` con `NODE_ENV=test`
- **WHEN** selecciona CA-12 y CA-13, juntos o por separado
- **THEN** cada criterio solicitado completa sus comprobaciones en un proceso independiente en desarrollo, sin recursión ni repetición en el principal, que permanece en `test` durante y después de la ejecución incluso ante fallos
- **AND** CA-12 usa `appDePrueba()` y `getIntrospectionQuery()` sin recortes, exige `errores(res.body)` estrictamente igual en estructura a `[]` y `data.__schema.queryType.name` igual a `Query`
- **AND** CA-13 usa una misma `appDePrueba()` y agrega `__schema { queryType { name } }` a las operaciones originales de profundidad 7 y costo 2601. Comprueba conjuntamente los códigos `extensions.code` respectivos `BAD_USER_INPUT` y `TOO_MANY_REQUESTS` y `ejecuciones() === 0` tras ambas

#### Scenario: CA-22 ejecución habitual en desarrollo

- **GIVEN** el archivo iniciado en `development` con aislamiento acreditado
- **WHEN** se ejecutan CA-12 y CA-13 por la vía habitual
- **THEN** se ejecuta directamente una vez cada cuerpo seleccionado con el mismo nombre y todas las comprobaciones de CA-21, sin nueva delegación ni cambios en el entorno

#### Scenario: CA-23 rechazo de una ejecución sin éxito comprobado

- **GIVEN** la delegación de cualquiera de CA-12 y CA-13
- **WHEN** falta la selección, es vacía, incorrecta o ambigua, el caso se omite, queda pendiente, se cancela, se duplica o falta evidencia de finalización satisfactoria del cuerpo exacto
- **THEN** falla la prueba principal correspondiente incluso con salida 0
- **AND** también falla ante error de arranque, aserción fallida, señal, salida distinta de cero, cierre inesperado o vencimiento del plazo, y se espera la limpieza de todos los procesos iniciados sin modificar el entorno principal

#### Scenario: CA-24 protección efectiva durante toda la ejecución

- **GIVEN** cualquier ejecución directa o delegada de CA-12 y CA-13
- **WHEN** `node:test` inicia el archivo exacto en su proceso independiente auténtico
- **THEN** `tests/aislar-pg.cjs` intacto bloquea `connect` y `query` de `Pool` y `Client` antes de cargar la aplicación y hasta la salida, con identidad e integridad verificadas y cero intentos
- **AND** se conservan el SDL real, los resolvers sustituidos y contadores originales. La falta de protección o cualquier intento, aunque se capture la excepción, hace fallar la ejecución. El proceso MUST NOT simular `NODE_TEST_CONTEXT` ni otras condiciones internas
