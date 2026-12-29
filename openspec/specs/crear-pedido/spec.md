# crear-pedido Specification

## Purpose

Permitir a cualquier visitante crear un pedido para una mesa o para retirar, con importes calculados por el servidor y persistencia completa.

## Requirements

### Requirement: Creación pública

El sistema SHALL permitir crearPedido sin exigir sesión ni rol, con mesa y cliente opcionales.

#### Scenario: CA-1 retiro sin sesión

- **GIVEN** un visitante y un producto activo
- **WHEN** envía solo un ítem de cantidad 1
- **THEN** recibe un ID, fecha de creación, mesa y cliente null y estado PENDIENTE sin errores. La base registra abierto y ambos opcionales en NULL.

#### Scenario: CA-2 mesa sin cliente

- **GIVEN** un pedido válido
- **WHEN** se indica mesaId 1 sin cliente
- **THEN** mesa.numero es 1, se guarda la mesa como texto y cliente queda en NULL.

#### Scenario: CA-3 cliente sin mesa

- **GIVEN** una sesión ADMIN y un nombre de 100 caracteres
- **WHEN** envía ese cliente sin mesa con un ítem válido
- **THEN** el pedido se crea con mesa null y devuelve el nombre completo.

#### Scenario: CA-4 opcionales nulos

- **GIVEN** un pedido válido sin sesión
- **WHEN** se envían mesaId y cliente explícitamente null
- **THEN** se crea un pedido para retirar sin cliente ni errores.

#### Scenario: CA-5 límite superior de mesa y privacidad

- **GIVEN** un visitante sin sesión
- **WHEN** envía mesaId 20 y cliente Ana y solicita ambos campos
- **THEN** se guarda Ana, mesa.numero vale 20 y cliente se devuelve null sin errores.

### Requirement: Validación de la entrada

El sistema SHALL validar con Zod los datos que llegan al resolver y rechazar entradas inválidas sin crear pedidos.

#### Scenario: CA-6 veinte ítems y cantidades máximas

- **GIVEN** 20 productos activos
- **WHEN** se envían 20 renglones con cantidad 20 cada uno
- **THEN** se crean 20 renglones con 20 unidades cada uno.

#### Scenario: CA-7 lista vacía

- **GIVEN** un visitante
- **WHEN** se envía items vacío
- **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.

#### Scenario: CA-8 exceso de renglones

- **GIVEN** 21 renglones válidos
- **WHEN** se envían juntos
- **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.

#### Scenario: CA-9 cantidad inferior al mínimo

- **GIVEN** un producto activo
- **WHEN** se envía cantidad 0 o negativa
- **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.

#### Scenario: CA-10 cantidad superior al máximo

- **GIVEN** un producto activo
- **WHEN** se envía cantidad 21
- **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.

#### Scenario: CA-11 cantidad no entera

- **GIVEN** una operación con variables
- **WHEN** se envía cantidad 1.5 o la cadena "2" en el lugar de un Int
- **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.

#### Scenario: CA-12 mesa inexistente

- **GIVEN** un pedido válido en los demás campos
- **WHEN** se indica mesaId 0 o 21
- **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.

#### Scenario: CA-13 cliente vacío

- **GIVEN** un pedido válido en los demás campos
- **WHEN** se envía cliente vacío o compuesto solo por espacios
- **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.

#### Scenario: CA-14 cliente demasiado largo

- **GIVEN** un pedido válido en los demás campos
- **WHEN** se envía un cliente de 101 caracteres
- **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.

#### Scenario: CA-15 identificador inválido

- **GIVEN** un ítem de cantidad 1
- **WHEN** se envía productoId "abc", "0", "-1", "1.5", "2147483648" o "-2147483649"
- **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.

### Requirement: Disponibilidad y renglones

El sistema SHALL aceptar solo productos activos y conservar los renglones repetidos, con cantidades independientes.

#### Scenario: CA-16 producto inexistente

- **GIVEN** un renglón válido y otro con un ID ausente
- **WHEN** se solicita el pedido completo
- **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.

#### Scenario: CA-17 producto inactivo

- **GIVEN** un producto retirado del catálogo
- **WHEN** se solicita una unidad de ese producto
- **THEN** se recibe `extensions.code = BAD_USER_INPUT` con «Los datos enviados no son válidos.» sin crear cabecera ni ítems.

#### Scenario: CA-18 producto repetido

- **GIVEN** un muffin activo de 2500 pesos
- **WHEN** se envían dos renglones del mismo ID con cantidades 20 y 1
- **THEN** se guardan y devuelven dos renglones con esas cantidades, subtotales 50000 y 2500 y total 52500.

### Requirement: Compatibilidad REST transitoria

El sistema SHALL preservar el contrato de POST /api/pedidos hasta completar la migración general.

#### Scenario: CA-19 límite previo de REST

- **GIVEN** una petición REST válida con mesa y cliente
- **WHEN** se solicitan 100 unidades de un producto activo
- **THEN** REST devuelve HTTP 201 y conserva la cantidad y el total calculado.

#### Scenario: CA-20 obligatoriedad previa de REST

- **GIVEN** una petición REST con ítems válidos
- **WHEN** se omite mesa o se omite cliente
- **THEN** REST devuelve HTTP 400 sin crear filas y mantiene su formato de error HTTP.

### Requirement: Cálculo y persistencia atómica

El sistema SHALL usar calcularPrecio y confirmar la cabecera y sus ítems en una única transacción o revertir todas las escrituras.

#### Scenario: CA-21 confirmación e importes

- **GIVEN** Espresso Pocillo Brasil a 5020 pesos y muffin a 2500
- **WHEN** se piden dos cafés y un muffin
- **THEN** los subtotales son 10040 y 2500 y el total es 12540. Otra conexión ve una cabecera y dos ítems asociados con precios unitarios 5020 y 2500.

#### Scenario: CA-22 rollback ante fallo de escritura

- **GIVEN** dos renglones válidos y un fallo inesperado simulado al insertar el segundo
- **WHEN** se ejecuta crearPedido
- **THEN** se revierte la transacción, otra conexión no encuentra cabecera ni ítems nuevos y se recibe extensions.code = INTERNAL_SERVER_ERROR con «Error interno.» sin SQL ni trazas.

### Requirement: Efecto de CSRF sobre el alta REST del TP4
Mientras exista POST /api/pedidos la regresión SHALL variar únicamente la cabecera anti-CSRF y comprobar persistencia en ambos pasos.

#### Scenario: CA-72 rechazo y alta real
- **GIVEN** un ADMIN autenticado, token de su sesión obtenido por GraphQL, mismo origen y cuerpo válido con mesa "1", cliente de prueba y una unidad de un producto activo existente
- **WHEN** envía el POST sin token en ningún canal
- **THEN** recibe 403 con error `Token anti-CSRF inválido o faltante.` y pedidos y pedido_items quedan sin cambios
- **AND** al repetir con la misma sesión y cuerpo agregando solo X-CSRF-Token correcto recibe 201 con id nuevo y al releer hay exactamente un pedido adicional con ese id, mesa y cliente y un único ítem asociado del producto y cantidad enviados
