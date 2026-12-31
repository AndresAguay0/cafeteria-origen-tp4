## ADDED Requirements

### Requirement: Limpieza ante los resultados de las regresiones GraphQL de creación

Cada ejecución reservada de CA-19 y cada subcaso de CA-20 SHALL distinguir rechazo sin escritura, alta propia acreditada y resultado incierto. La limpieza MUST conservar las aserciones, los datos enviados y todos los fallos. Solo un ID válido devuelto en `data.crearPedido.id` y acreditado como nuevo y propio habilita el borrado parametrizado. Quedan prohibidos los selectores por coincidencias, la limpieza global, el reset y el seed.

#### Scenario: CA-4 Alta al máximo con coincidencias previas (selección CA-19)
- **GIVEN** una compra de 20 unidades del producto de la fixture, mesa 3, cliente exclusivo y un pedido anterior coincidente con sus ítems
- **WHEN** se ejecuta `crearPedido` por GraphQL
- **THEN** se registra de inmediato el ID nuevo y propio, se confirma HTTP 200 sin errores y se verifican cantidad 20 e importe
- **AND** solo se borra ese pedido con sus ítems, mediante SQL parametrizado, y se conservan todas las filas anteriores

#### Scenario: CA-5 Fallo funcional posterior al alta de CA-19
- **GIVEN** un ID propio registrado antes de las aserciones
- **WHEN** falla una aserción de estado HTTP, respuesta GraphQL, ítems, cantidad o importe
- **THEN** se limpia por ese ID y se conserva el fallo original

#### Scenario: CA-6 Casos independientes de campos opcionales y rechazo (selección CA-20)
- **GIVEN** las fixtures aprobadas con coincidencias previas
- **WHEN** se ejecuta `crearPedido` sin mesa y sin cliente en peticiones independientes con ítems válidos, y se prueba por separado una cantidad 21
- **THEN** cada omisión válida confirma un único pedido con el campo ausente y se limpia únicamente su ID acreditado
- **AND** cantidad 21 da `BAD_USER_INPUT` sin nuevas filas ni intentos de borrado, con los conteos de pedidos e ítems intactos

#### Scenario: CA-7 Alta inesperada acreditada en el rechazo de CA-20
- **GIVEN** el subcaso de cantidad 21
- **WHEN** se produce un alta inesperada con un ID nuevo y propio verificable
- **THEN** se registra antes de comprobar la ausencia de escrituras, se limpia por ID parametrizado y el caso sigue fallando

#### Scenario: CA-8 Falta de evidencia de propiedad

- **GIVEN** un alta esperada, una creación inesperada o un resultado anómalo en cualquiera de los casos
- **WHEN** falta el ID, es inválido, ya existía, no corresponde al alta, hay varias altas posibles o no se puede verificar la propiedad
- **THEN** el caso falla sin intentar borrar, informa la causa y cualquier posible residuo, y conserva los errores funcionales
- **AND** ni una marca coincidente ni una diferencia de filas permiten reconstruir el ID para borrar

#### Scenario: CA-9 Error durante la limpieza

- **GIVEN** una creación propia acreditada con o sin fallo funcional previo
- **WHEN** falla el borrado, no afecta exactamente un pedido o falla la comprobación del estado final
- **THEN** el caso falla e informa el error de limpieza y el posible residuo junto con todo fallo original sin ampliar el borrado

#### Scenario: CA-10 Pérdida de garantías de aislamiento

- **GIVEN** una ejecución sin garantía de exclusividad, identidad efectiva o privilegios autorizados
- **WHEN** se intenta iniciar el caso o limpiar un alta
- **THEN** se interrumpe antes de la escritura afectada y se reporta el riesgo sin exponer secretos ni descartar errores anteriores

## MODIFIED Requirements

### Requirement: Las suites dejan la base como la encontraron
Al terminar, `tests/pedidos.test.ts` y `tests/reportes.test.ts` SHALL dejar `pedidos` y `pedido_items` con las mismas filas que al empezar. La limpieza MUST usar SQL parametrizado.

#### Scenario: CA-1 los cinco casos históricos de pedidos.test.ts no dejan pedidos nuevos
- **GIVEN** la base con un conjunto de pedidos e ítems
- **WHEN** el proceso hijo ejecuta los cinco casos funcionales de `tests/pedidos.test.ts`
- **THEN** la suite termina en verde
- **AND** `pedidos` y `pedido_items` tienen exactamente los mismos ids que antes de ejecutarla

#### Scenario: CA-2 reportes.test.ts no deja pedidos nuevos
- **GIVEN** la base con un conjunto de pedidos e ítems
- **WHEN** se ejecuta `tests/reportes.test.ts` completo
- **THEN** la suite termina en verde
- **AND** `pedidos` y `pedido_items` tienen exactamente los mismos ids que antes de ejecutarla

### Requirement: La limpieza solo borra lo que creó la suite
La limpieza MUST borrar solo los pedidos cuyo id devolvió `data.crearPedido.id` y cuya propiedad se acreditó durante la suite, y MUST NOT elegir qué borrar por el cliente ni por la mesa. Un pedido que ya existía MUST quedar sin cambios, aunque tenga el mismo cliente y la misma mesa que uno de prueba.

#### Scenario: CA-3 conserva un pedido previo con los mismos datos que uno de prueba
- **GIVEN** un pedido previo con `cliente` `Ana` y `mesa` `3`, y otro con `cliente` `Test` y `mesa` `9`, cada uno con un ítem
- **WHEN** los procesos hijos ejecutan los cinco casos funcionales de `tests/pedidos.test.ts` y la suite completa `tests/reportes.test.ts` migrada
- **THEN** los dos pedidos previos y sus ítems siguen en la base, sin cambios
- **AND** al terminar, el test borra esos dos pedidos previos

### Requirement: Cobertura conjunta de los recorridos histórico y reservado

La batería SHALL cubrir los cinco casos funcionales de pedidos, la suite de reportes migrada y los casos CA-19 y CA-20 de pedidos con todos sus subcasos. La ejecución de las selecciones CA-19 y CA-20 MUST realizarse mediante la reserva exclusiva conforme a `adopcion-reserva-limpieza-pedidos`, con sus comprobaciones propias de restitución del estado anterior. Las selecciones reservadas MUST NOT delegarse a la vía histórica.

#### Scenario: CA-11 la cobertura de limpieza exige ambos recorridos
- **GIVEN** la batería funcional con los recorridos histórico y reservado
- **WHEN** se verifica la cobertura de limpieza de pedidos y reportes
- **THEN** CA-1 y CA-3 conservan las comprobaciones de limpieza y propiedad sobre los cinco casos funcionales de pedidos, y CA-2 conserva su recorrido completo de reportes
- **AND** CA-19 y CA-20, incluidos los subcasos de alta sin mesa y sin cliente y los rechazos de entrada, comprueban la restitución del estado anterior en el recorrido acreditado
- **AND** la batería falla si se omite un caso o subcaso requerido, o si una selección reservada se delega por la vía histórica

### Requirement: Adopción efectiva de la reserva exclusiva

La ejecución de CA-19 y CA-20 SHALL utilizar la infraestructura de reserva exclusiva mediante un participante acreditado, conexiones autorizadas y garantías vigentes durante las operaciones afectadas.

#### Scenario: CA-AD-1 Acreditación efectiva

- **GIVEN** una ejecución sin proveedor reservado, participante autorizado o reserva vigente
- **WHEN** se intenta preparar o ejecutar CA-19 o CA-20
- **THEN** se rechaza la operación antes de la escritura afectada
- **AND** se informa el motivo sin exponer secretos

#### Scenario: CA-AD-2 Operaciones autorizadas

- **GIVEN** un participante acreditado para el destino y propósito correspondientes
- **WHEN** se realiza una operación de preparación, petición, persistencia o limpieza
- **THEN** se utilizan las capacidades y conexiones autorizadas
- **AND** se comprueban la identidad y los privilegios efectivos
- **AND** la limpieza transaccional conserva el cliente acreditado

#### Scenario: CA-AD-3 Pérdida de garantías

- **GIVEN** una ejecución inicialmente acreditada
- **WHEN** se pierde la reserva, la identidad efectiva o los privilegios autorizados
- **THEN** se bloquean las operaciones posteriores afectadas
- **AND** se conservan los errores originales
- **AND** ante incertidumbre sobre una escritura enviada se mantiene la barrera correspondiente

### Requirement: Verificación aislada de la adopción

La adopción SHALL verificarse mediante regresiones aisladas que ejerciten el mecanismo real de acreditación con dependencias simuladas y preserven los criterios originales de limpieza.

#### Scenario: CA-AD-4 Regresiones aisladas

- **GIVEN** las regresiones existentes de CA-4 a CA-10
- **WHEN** se verifica la adopción mediante Vitest
- **THEN** se utiliza el mecanismo real de acreditación con puertos simulados
- **AND** no se accede a PostgreSQL, Docker, red ni aplicación real
- **AND** no se modifican las aserciones funcionales originales para obtener resultados favorables

#### Scenario: CA-AD-5 Preservación de regresiones

- **GIVEN** los casos migrados y selecciones previamente aprobadas
- **WHEN** se integra la adopción de CA-19 y CA-20
- **THEN** se conservan los datos, aserciones y subcasos de limpieza, con los valores y resultados aprobados para GraphQL
- **AND** no se modifican los auxiliares compartidos ni las selecciones sin aprobación independiente

#### Scenario: CA-AD-6 Bloqueo operativo

- **GIVEN** una adopción con evidencia aislada favorable pero sin acreditación operativa completa
- **WHEN** se intenta habilitar una ejecución real afectada
- **THEN** se mantiene el bloqueo
- **AND** se exige la integración revisada y la acreditación del perfil autorizado

## REMOVED Requirements

### Requirement: Limpieza ante los resultados de las regresiones REST de creación

**Motivo** — Se conservan CA-4 a CA-10 y las guardas de la selección reservada usando los límites y resultados aprobados de `crearPedido`.
