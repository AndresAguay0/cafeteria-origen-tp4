# Consulta pública de pedidos

## Purpose

Permitir que cualquier visitante siga su compra y consulte los importes registrados sin acceder a datos restringidos.

## ADDED Requirements

### Requirement: Detalle público

El sistema SHALL devolver el pedido solicitado sin exigir sesión.

#### Scenario: CA-1 Consulta sin sesión

- **GIVEN** un pedido de mesa 3 con dos líneas y un visitante
- **WHEN** consulta pedido(id) con su ID como entero y como cadena
- **THEN** ambas respuestas contienen el mismo ID, mesa.numero 3, fecha de creación, estado, productos, cantidades, subtotales y total sin errores.

#### Scenario: CA-2 Retiro

- **GIVEN** un pedido sin mesa
- **WHEN** se solicita mesa { pedidos { id } } sin sesión
- **THEN** mesa es null sin errores y se conserva el pedido.

#### Scenario: CA-3 Estados

- **GIVEN** pedidos en abierto, preparando, listo, entregado y cancelado
- **WHEN** se consulta cada estado
- **THEN** se obtiene respectivamente PENDIENTE, EN_PREPARACION, LISTO, ENTREGADO y CANCELADO.

### Requirement: Identificación y errores

El sistema SHALL distinguir la ausencia y el dominio del ID de los errores de GraphQL.

#### Scenario: CA-4 Pedido inexistente

- **GIVEN** un ID válido sin pedido
- **WHEN** se consulta ese ID
- **THEN** data.pedido es null sin errores y no se buscan ítems.

#### Scenario: CA-5 ID fuera de dominio

- **GIVEN** valores ID como "", "abc", "1.5", "1e2", " 1", "0", "-1" y "2147483648"
- **WHEN** se consulta cada uno sin sesión
- **THEN** data.pedido es null sin errores y no se ejecuta SQL para buscar el pedido, sus ítems ni sus productos. Se excluyen las consultas de infraestructura ajenas al pedido.

#### Scenario: CA-6 Coerción o validación

- **GIVEN** el argumento omitido, null, un booleano o una variable ID! con valor fraccionario
- **WHEN** se envía cada consulta
- **THEN** se rechaza antes del resolver con extensions.code BAD_USER_INPUT y «Los datos enviados no son válidos.» sin reflejar la entrada.

#### Scenario: CA-7 SQL parametrizado

- **GIVEN** los límites válidos 1 y 2147483647 y un pedido con ítems
- **WHEN** se observan las lecturas de cada consulta
- **THEN** ambos límites llegan a la búsqueda y todos los valores de pedido, ítems y productos se ligan como parámetros separados del SQL.

#### Scenario: CA-8 Fallo inesperado

- **GIVEN** un fallo interno simulado al leer la cabecera
- **WHEN** se consulta un ID válido
- **THEN** pedido es null con extensions.code INTERNAL_SERVER_ERROR y «Error interno.» sin SQL, trazas ni detalles técnicos.

### Requirement: Importes históricos

El sistema SHALL conservar las líneas y los importes originales independientemente del catálogo actual.

#### Scenario: CA-9 Cambio de precio

- **GIVEN** dos unidades a 300 y una a 200 con total 800
- **WHEN** cambian los precios del catálogo y se consulta el detalle
- **THEN** los unitarios guardados siguen en 300 y 200, los subtotales son 600 y 200 y el total es 800.

#### Scenario: CA-10 Producto desactivado

- **GIVEN** un producto desactivado después de comprarlo
- **WHEN** se piden producto { id nombre }, cantidad, subtotal y total
- **THEN** el producto asociado sigue presente sin errores y se conservan la cantidad y los importes originales.

#### Scenario: CA-11 Lectura por lote

- **GIVEN** pedidos con una y varias líneas con productos distintos y repetidos
- **WHEN** se consultan los productos de cada pedido
- **THEN** los productos se leen por lote con identificadores parametrizados, sin consultas individuales por ítem. Cada línea conserva el producto correspondiente.

### Requirement: Privacidad por campo

El sistema SHALL controlar cada acceso a Pedido.cliente y Mesa.pedidos incluso mediante alias o fragmentos.

#### Scenario: CA-12 Cliente oculto sin sesión

- **GIVEN** un pedido con cliente registrado
- **WHEN** se consulta estado y cliente con alias sin sesión
- **THEN** cliente bajo su alias es null sin errores, el nombre no aparece en la respuesta y el estado sigue visible.

#### Scenario: CA-13 Cliente oculto con rol CLIENTE

- **GIVEN** un pedido con cliente registrado
- **WHEN** se consulta estado y cliente con alias con rol CLIENTE
- **THEN** cliente bajo su alias es null sin errores, el nombre no aparece en la respuesta y el estado sigue visible.

#### Scenario: CA-14 Personal autorizado

- **GIVEN** sesiones BARISTA, MOZO y ADMIN
- **WHEN** cada rol pide cliente en pedidos con y sin nombre
- **THEN** recibe el nombre guardado o null si falta, sin errores.

#### Scenario: CA-15 Lista restringida sin sesión

- **GIVEN** un pedido con mesa y otros pedidos
- **WHEN** se solicita estado y mesa.pedidos mediante un fragmento sin sesión
- **THEN** extensions.code es UNAUTHENTICATED, mesa queda en null, el estado permanece y no se consultan ni exponen los otros pedidos.

#### Scenario: CA-16 Lista restringida con rol CLIENTE

- **GIVEN** un pedido con mesa y otros pedidos
- **WHEN** se solicita estado y mesa.pedidos mediante un fragmento con rol CLIENTE
- **THEN** extensions.code es FORBIDDEN, mesa queda en null, el estado permanece y no se consultan ni exponen los otros pedidos.

#### Scenario: CA-17 Mesa autorizada

- **GIVEN** pedidos de dos mesas y sesiones BARISTA, MOZO y ADMIN
- **WHEN** cada rol solicita mesa.pedidos desde el detalle
- **THEN** se autoriza a cada rol, se delega la consulta al listado compartido de gestión de pedidos para esa mesa y se devuelven solo sus pedidos sin errores.

### Requirement: Compatibilidad transitoria

El sistema SHALL mantener el contrato REST de detalle durante la migración.

#### Scenario: CA-18 Detalle REST

- **GIVEN** la consulta GraphQL disponible
- **WHEN** el front usa GET /api/pedidos/:id con un ID existente, uno no numérico y uno válido ausente
- **THEN** se mantienen el 200 con el formato previo de pedido e ítems, el 400 y el 404 respectivamente.
