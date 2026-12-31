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
- **GIVEN** el documento real `ConsultarBarra($estadoPendientes: EstadoPedido!, $estadoPreparacion: EstadoPedido!, $limit: Int!)` de barra.js con `pendientes` y `enPreparacion` sobre `pedidos`, cada uno con su estado, `orden: ASC`, `limit: $limit` y selección `id estado mesa { numero } items { cantidad producto { nombre } }`
- **WHEN** se envía por las protecciones reales con `estadoPendientes: PENDIENTE`, `estadoPreparacion: EN_PREPARACION` y `limit: 50` por columna (profundidad 4, dos alias, costo 802)
- **THEN** se obtiene HTTP 200 sin errores GraphQL, ambas listas conformes al SDL y exactamente dos ejecuciones del resolver sustituido, una por alias con su estado, orden ASC y límite 50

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

### Requirement: Compatibilidad HTTP de las operaciones del frontend
CA-11 y CA-16 a CA-20 MUST detectar desvíos del documento real o aprobado y enviar solo query y variables por POST /graphql con protecciones reales. Cada caso MUST verificar HTTP 200 sin errors, datos según SDL y una llamada por raíz al sustituto con variables y argumentos esperados. Toda ejecución aislada del archivo MUST bloquear y hacer fallar cualquier intento de conexión o consulta PostgreSQL desde antes de importar hasta salir, incluso si se captura el error.

#### Scenario: CA-16 catálogo con filtros combinados
- **GIVEN** `ObtenerCatalogo` de app.js con `$filtro: FiltroProductos` y selección `id nombre tipo tamanio variedad { nombre } descripcion precio`
- **WHEN** se envía filtro con tipo EXPRESO, origen Brasil y texto café
- **THEN** se acepta y productos recibe los tres filtros y devuelve la lista controlada

#### Scenario: CA-16 consulta sin sesión
- **GIVEN** `ConsultarSesion` de sesion.js con `yo { id usuario nombre rol }`
- **WHEN** se envía sin cookie y con variables vacías
- **THEN** se acepta y el sustituto de yo devuelve explícitamente null

#### Scenario: CA-16 inicio de sesión sintético
- **GIVEN** `IniciarSesion` de sesion.js con usuario y contrasena de tipo String! exclusivamente sintéticos
- **WHEN** se envían ambas variables separadas del documento
- **THEN** se acepta y login devuelve id, usuario, nombre y rol controlados sin autenticar, crear usuarios o sesiones ni alterar el contador de intentos

#### Scenario: CA-16 cierre de sesión
- **GIVEN** `CerrarSesion` de sesion.js
- **WHEN** se envía con variables vacías
- **THEN** se acepta y logout sin argumentos devuelve true sin modificar sesiones

#### Scenario: CA-17 creación de pedido con máximos legítimos
- **GIVEN** `CrearPedido($input: NuevoPedidoInput!)` de frontend-carrito-pedidos CA-12 con `crearPedido(input: $input) { id estado total mesa { numero } }`
- **WHEN** se envían juntos mesaId numérico 20, cliente normalizado de 100 caracteres y 20 ítems de cantidad 20 con productoId textual decimal canónico entre 1 y 2147483647
- **THEN** el JSON enviado mide como máximo 102400 bytes UTF-8, se acepta y crearPedido recibe el input íntegro y devuelve una confirmación controlada con estado PENDIENTE y mesa 20 sin crear pedidos ni verificar precios

#### Scenario: CA-18 seguimiento público
- **GIVEN** `ConsultarPedido($id: ID!)` de frontend-carrito-pedidos CA-21 con solo `pedido(id: $id) { id estado mesa { numero } items { producto { nombre } cantidad subtotal } total }`, sin Pedido.cliente ni Mesa.pedidos
- **WHEN** se envía sin sesión el id textual "1"
- **THEN** se acepta y pedido devuelve el id solicitado, estado, mesa con número, al menos un ítem con nombre de producto, cantidad y subtotal, y el total controlado

#### Scenario: CA-19 consulta de reseñas
- **GIVEN** `ConsultarResenas($limit: Int!)` de frontend-resenas con `resenas(limit: $limit) { autor texto puntaje }`
- **WHEN** se envía limit 50
- **THEN** el JSON enviado mide como máximo 102400 bytes UTF-8, se acepta y resenas recibe 50 y devuelve la lista controlada

#### Scenario: CA-19 publicación multibyte
- **GIVEN** `PublicarResena($texto: String!, $puntaje: Int!)` de frontend-resenas con `crearResena(texto: $texto, puntaje: $puntaje) { id }`
- **WHEN** se envían puntaje 5 y 500 veces U+1F600, exactamente 500 puntos de código sin autor
- **THEN** el JSON enviado mide como máximo 102400 bytes UTF-8, se acepta y crearResena recibe texto y puntaje intactos y devuelve un id controlado sin publicar

#### Scenario: CA-19 publicación con expansión de JSON
- **GIVEN** el mismo documento PublicarResena y 250 pares de comilla doble y barra inversa, permitidos por la decisión 42
- **WHEN** se envían esos 500 puntos de código con puntaje 5
- **THEN** el contenido escapado del texto ocupa 1000 bytes sin las comillas delimitadoras, el JSON enviado mide como máximo 102400 bytes UTF-8, se acepta y crearResena recibe el texto original y puntaje 5 y devuelve un id controlado sin publicar

#### Scenario: CA-20 cambio de estado desde barra
- **GIVEN** `CambiarEstadoBarra($id: ID!, $estado: EstadoPedido!)` de barra.js con `cambiarEstadoPedido(id: $id, estado: $estado) { id estado }`
- **WHEN** se envía el id textual "1" con destino EN_PREPARACION para un pendiente simulado
- **THEN** se acepta y cambiarEstadoPedido recibe ambos valores y los devuelve sin modificar pedidos reales
