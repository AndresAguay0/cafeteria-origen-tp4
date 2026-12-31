# migracion-tests-funcionales-tp4 Specification

## Purpose

Acreditar las aserciones funcionales del TP4 que aún faltan en GraphQL y conservar las equivalencias y contratos HTTP enumerados en design.md.

## Requirements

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

### Requirement: Adopción reservada de la migración funcional

La ejecución de CA-1 a CA-7 SHALL utilizar la infraestructura de
reserva exclusiva mediante una selección acreditada, un participante
autorizado y capacidades vigentes para cada propósito.

#### Scenario: CA-AM-1 Selección y acreditación previa

- **GIVEN** una ejecución sin reserva vigente, con selección incorrecta o modo incompatible
- **WHEN** se intenta iniciar la suite funcional
- **THEN** se rechaza con salida de error antes de cargar la suite o aplicación, construir pools, preparar datos o iniciar el listener
- **AND** no se amplían autorizaciones de otros consumidores

#### Scenario: CA-AM-2 Preparación acreditada

- **GIVEN** un destino privado admitido y capacidades autorizadas de preparación
- **WHEN** se establece el catálogo y las mesas de referencia
- **THEN** se comprueban los datos requeridos y la propiedad de los recursos incorporados
- **AND** se preservan los registros anteriores
- **AND** no se ejecutan reset, seed ni operaciones destructivas globales
- **AND** las incompatibilidades impiden continuar

### Requirement: Usuarios, sesiones y peticiones reservadas

La adopción SHALL preservar las garantías de usuarios exclusivos
y utilizar conexiones y peticiones HTTP acreditadas durante
todo el recorrido.

#### Scenario: CA-AM-3 Usuarios exclusivos

- **GIVEN** un caso que requiere un usuario exclusivo
- **WHEN** se realiza su alta, utilización y baja
- **THEN** se comprueban entorno, destino, identidad y privilegios del cliente efectivo
- **AND** se conserva la propiedad por ID, nombre y hash
- **AND** se verifica la ausencia de residuos propios sin alterar usuarios anteriores
- **AND** no se fabrican metadatos ni se debilitan guardas

#### Scenario: CA-AM-4 Sesiones propias

- **GIVEN** un usuario exclusivo y agentes independientes
- **WHEN** se realiza login, logout o finaliza el caso con error
- **THEN** se identifican y retiran únicamente las sesiones propias antes de eliminar el usuario
- **AND** se contempla la pérdida de la respuesta del login
- **AND** ante propiedad o resultado incierto se mantiene la reserva sin borrar a ciegas

#### Scenario: CA-AM-5 Peticiones GraphQL reales

- **GIVEN** un participante acreditado y un servidor HTTP privado
- **WHEN** se ejecutan los siete casos funcionales
- **THEN** las operaciones utilizan POST /graphql con JSON, variables tipadas y cookies propias
- **AND** se preservan los controles de sesión y csrfPrevention
- **AND** las conexiones de aplicación utilizan capacidades reservadas
- **AND** no se utiliza REST para preparar o ejecutar los casos

### Requirement: Propiedad y restauración lógica

La adopción SHALL acreditar los pedidos propios y preservar
los registros anteriores mediante limpieza individual transaccional.

#### Scenario: CA-AM-6 Limpieza de pedidos acreditados

- **GIVEN** una instantánea lógica previa y un pedido creado por el caso
- **WHEN** se recibe su ID y posteriormente finaliza el caso
- **THEN** se acredita el ID antes de las restantes aserciones
- **AND** se retiran únicamente sus ítems y cabecera mediante SQL parametrizado
- **AND** se conserva el mismo cliente acreditado durante la limpieza transaccional
- **AND** se verifica la igualdad del estado lógico afectado con el previo
- **AND** CA-7 verifica la recuperación exacta de facturación y cantidad de pedidos

#### Scenario: CA-AM-7 Fallo o pérdida de garantías

- **GIVEN** un fallo del caso, pérdida de acreditación, ID ausente o resultado de escritura incierto
- **WHEN** se intenta finalizar el recorrido
- **THEN** se bloquean las operaciones que carecen de garantías
- **AND** no se seleccionan recursos para borrar por cliente, mesa, prefijo o marca
- **AND** se conservan los errores originales y de limpieza
- **AND** ante incertidumbre se mantiene la barrera persistente

### Requirement: Verificación e integración controladas

La adopción SHALL verificarse mediante regresiones aisladas,
selecciones aprobadas y evidencia operativa diferenciada.

#### Scenario: CA-AM-8 Regresiones aisladas

- **GIVEN** Vitest con sus guardas y puertos simulados
- **WHEN** se verifican acreditación, preparación, sesiones, propiedad, pérdida y cierre
- **THEN** se ejercitan los mecanismos reales de control
- **AND** no se accede a PostgreSQL, Docker, red ni aplicación real
- **AND** se preservan las regresiones existentes
- **AND** no se debilitan las aserciones funcionales

#### Scenario: CA-AM-9 Integración al runner

- **GIVEN** una selección y delegación expresamente aprobadas
- **WHEN** se incorpora la suite al runner correspondiente
- **THEN** cada CA autorizado se ejecuta exactamente una vez
- **AND** se conserva el modo efectivo requerido antes de importar la suite
- **AND** Vitest no descubre la suite operativa
- **AND** no se habilitan modalidades incompatibles ni se alteran selecciones ajenas sin aprobación

#### Scenario: CA-AM-10 Validación y cierre

- **GIVEN** una implementación revisada, un perfil autorizado y custodia vigente
- **WHEN** se ejecutan los siete casos y finaliza el participante
- **THEN** se registra el resultado auténtico de cada CA
- **AND** se acredita la limpieza de los recursos propios y la preservación de los anteriores
- **AND** se confirma el cierre de procesos, listeners, conexiones y sesión de control
- **AND** solo se libera la reserva tras acreditar el cierre seguro
- **AND** el resultado no autoriza automáticamente otras suites ni baterías generales
