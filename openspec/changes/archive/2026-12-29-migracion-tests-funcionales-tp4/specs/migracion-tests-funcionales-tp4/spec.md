## Purpose

Acreditar las aserciones funcionales del TP4 que aún faltan en GraphQL y conservar las equivalencias y contratos HTTP enumerados en design.md.

## ADDED Requirements

### Requirement: Sesiones por rol

Cada escenario de esta capacidad SHALL corresponder a una prueba independiente con su CA en el nombre. Cada operación exitosa MUST usar POST /graphql JSON real, HTTP 200, sin errors y con los campos de data presentes. La preparación de los nuevos casos SHALL prescindir de REST. Cada prueba MUST preservar datos previos y verificar la retirada individual de sus registros y sesiones aun ante fallo, en el entorno aislado de base-testing.

#### Scenario: CA-1 Ingreso ADMIN
- **GIVEN** un usuario ADMIN exclusivo y un agente sin sesión
- **WHEN** envía login con sus credenciales válidas
- **THEN** login devuelve su id, usuario y rol ADMIN, entrega sid no vacía y yo con esa cookie confirma la misma identidad y rol

#### Scenario: CA-2 Cierre MOZO
- **GIVEN** login real de un MOZO exclusivo y yo que confirma su identidad y rol con la sid obtenida
- **WHEN** ejecuta logout con esa sesión
- **THEN** devuelve true, vence la cookie y yo al reenviar la sid original devuelve null

### Requirement: Catálogo histórico

La prueba SHALL comparar literales independientes del cálculo de la aplicación y exigir coincidencias exactas por nombre.

#### Scenario: CA-3 Nombres y precios en la lista pública
- **GIVEN** el catálogo de referencia de 20 activos y un visitante
- **WHEN** consulta productos sin filtros con nombre y precio
- **THEN** aparecen una sola vez Espresso Pocillo Colombia, Espresso Pocillo Brasil, Espresso Taza grande Etiopía, Filtrado Pocillo Brasil, Filtrado Taza grande Etiopía, Muffin de chocolate y Porción de torta selva negra
- **AND** los últimos seis tienen respectivamente precios enteros 5020, 11140, 4040, 9200, 2500 y 4200

### Requirement: Importes de pedidos reales

Cada caso SHALL resolver los ID por nombre exacto en productos, exigir un resultado inequívoco y crear su propio pedido mediante crearPedido. MUST registrar el ID nuevo antes de las demás aserciones y comprobar productos, cantidades y subtotales sin depender del orden de líneas.

#### Scenario: CA-4 Pedido mixto de Ana
- **GIVEN** dos Espresso Pocillo Colombia y un Muffin de chocolate
- **WHEN** un visitante crea el pedido para Ana en mesa 3
- **THEN** obtiene mesa.numero 3, estado PENDIENTE, cliente null, exactamente dos líneas con subtotales 11480 y 2500 respectivamente y total 13980
- **AND** un MOZO autenticado consulta pedido por ese ID y obtiene cliente Ana

#### Scenario: CA-5 Tres filtrados
- **GIVEN** tres unidades de Filtrado Taza grande Brasil
- **WHEN** un visitante crea el pedido para Beto en mesa 1
- **THEN** obtiene una línea de cantidad 3, precio unitario 6700, subtotal y total 20100

#### Scenario: CA-6 Lectura posterior de la compra de Caro
- **GIVEN** un pedido creado para Caro en mesa 7 con un Espresso Taza grande Etiopía
- **WHEN** un BARISTA autenticado consulta pedido por el ID devuelto en otra petición
- **THEN** obtiene ese ID, cliente Caro y exactamente una línea del producto solicitado con cantidad 1, subtotal 11140 y total del pedido 11140

### Requirement: Efecto observable sobre facturación

La prueba SHALL usar lecturas ADMIN del mismo alcance sin escritores concurrentes. MUST fallar ante errores, datos ausentes, null, tipos incorrectos, NaN, infinitos o fracciones, sin coerciones, omisiones ni retornos anticipados exitosos.

#### Scenario: CA-7 Incremento por un único pedido
- **GIVEN** una lectura sin filtros de facturacion con facturado F y pedidos N enteros finitos, y el ID inequívoco de Espresso Pocillo Brasil obtenido por productos
- **WHEN** se crea por crearPedido un único pedido para Test en mesa 9 con dos unidades y se vuelve a consultar facturacion sin filtros
- **THEN** la creación devuelve un ID nuevo y total entero 10040 y la segunda lectura devuelve exactamente facturado F + 10040 y pedidos N + 1, ambos enteros finitos
- **AND** después de retirar ese pedido y sus ítems se recuperan F y N
