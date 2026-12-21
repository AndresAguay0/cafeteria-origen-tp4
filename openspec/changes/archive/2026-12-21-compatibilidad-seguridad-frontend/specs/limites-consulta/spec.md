## MODIFIED Requirements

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

## ADDED Requirements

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
