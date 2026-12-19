# gestion-pedidos Specification

## Purpose

Permitir al personal consultar pedidos por mesa y estado y aplicar únicamente las transiciones autorizadas, incluso ante solicitudes concurrentes.

## Requirements

### Requirement: Acceso al listado

El sistema SHALL exigir BARISTA, MOZO o ADMIN en Query.pedidos y Mesa.pedidos antes de consultar el listado.

#### Scenario: CA-1 Listado restringido para un visitante sin sesión

- **GIVEN** un visitante sin sesión y un pedido con mesa
- **WHEN** se consulta por separado pedidos y pedido.mesa.pedidos mediante alias y fragmentos
- **THEN** cada consulta devuelve extensions.code UNAUTHENTICATED sin ejecutar el listado. En la raíz data es null y en el detalle mesa es null con el estado del pedido visible.

#### Scenario: CA-2 Listado restringido para una sesión CLIENTE

- **GIVEN** una sesión CLIENTE y un pedido con mesa
- **WHEN** se consulta por separado pedidos y pedido.mesa.pedidos mediante alias y fragmentos
- **THEN** cada consulta devuelve extensions.code FORBIDDEN sin ejecutar el listado. En la raíz data es null y en el detalle mesa es null con el estado del pedido visible.

#### Scenario: CA-3 Personal autorizado

- **GIVEN** sesiones BARISTA, MOZO y ADMIN y pedidos de dos mesas
- **WHEN** cada rol consulta el listado general y el de una mesa
- **THEN** recibe todos los pedidos pertinentes sin errores y el listado anidado solo contiene los de la mesa padre.

#### Scenario: CA-4 Sin coincidencias

- **GIVEN** personal habilitado y una selección sin resultados
- **WHEN** se consulta una colección vacía o se filtra por un estado sin coincidencias en una mesa
- **THEN** se devuelve [] sin errores.

### Requirement: Filtros, orden y límites

El sistema SHALL filtrar, ordenar por ID numérico y luego limitar ambos listados.

Solo `Query.pedidos` admite `orden: OrdenPedido = DESC` (`ASC` o `DESC`). La omisión y `null` equivalen a `DESC` (decisión 50).

`Mesa.pedidos` conserva solo `estado` y `limit` y siempre ordena en forma descendente.

La incorporación de `orden` y el soporte de `ASC` corresponden a [cola-barra, CA-1 a CA-7](../../../cola-barra/specs/cola-barra/spec.md).

#### Scenario: CA-5 Filtros nulos

- **GIVEN** pedidos de mesa y para retirar
- **WHEN** se omiten los filtros y luego se envían como null
- **THEN** ambas consultas generales incluyen retiros y producen los mismos resultados. En Mesa.pedidos se conserva siempre la mesa padre.

#### Scenario: CA-6 Mesa válida

- **GIVEN** pedidos de mesas 1, 2 y 20 y para retirar
- **WHEN** se consulta pedidos con mesaId 1 y luego 20
- **THEN** cada resultado contiene solo pedidos de la mesa indicada y excluye retiros.

#### Scenario: CA-7 Mesa inválida

- **GIVEN** una sesión autorizada
- **WHEN** se prueba mesaId 0, negativo o 21
- **THEN** se obtiene extensions.code BAD_USER_INPUT sin ejecutar el listado.

#### Scenario: CA-8 Estado y representación

- **GIVEN** pedidos en abierto, preparando, listo, entregado y cancelado
- **WHEN** se filtra en ambos listados por PENDIENTE, EN_PREPARACION, LISTO, ENTREGADO y CANCELADO respectivamente
- **THEN** cada filtro incluye solo las filas correspondientes y devuelve el enum solicitado.

#### Scenario: CA-9 Filtros combinados

- **GIVEN** dos mesas con estados distintos y compartidos
- **WHEN** se combina `mesaId` con `estado` en `Query.pedidos` con orden efectivo `DESC` y se consulta el mismo estado desde `Mesa.pedidos` para esa mesa, con igual límite efectivo
- **THEN** ambos resultados coinciden en contenido y orden descendente por ID numérico y cumplen las dos condiciones.

#### Scenario: CA-10 Límite predeterminado

- **GIVEN** más de 100 coincidencias en una mesa
- **WHEN** se omite `limit` y se repite con `null` en ambos listados para esa mesa, con orden efectivo `DESC` en `Query.pedidos`
- **THEN** se obtienen los mismos 50 ID numéricos más altos en orden descendente.

#### Scenario: CA-11 Límites válidos

- **GIVEN** más de 100 coincidencias en una mesa intercaladas con pedidos de otro estado
- **WHEN** se filtra por estado para esa mesa con `limit` 1, 7 y 100 en ambos listados, con orden efectivo `DESC` en `Query.pedidos`
- **THEN** se devuelven respectivamente los 1, 7 y 100 mayores ID numéricos coincidentes en orden descendente.

#### Scenario: CA-12 Límites rechazados

- **GIVEN** personal autorizado
- **WHEN** se envía limit 0, negativo o 101 en ambos campos
- **THEN** se obtiene extensions.code BAD_USER_INPUT sin ejecutar el listado.

#### Scenario: CA-13 Lectura parametrizada y detalle

- **GIVEN** varios pedidos con productos repetidos e inactivos
- **WHEN** se listan con filtros y límite solicitando cliente, ítems, productos, subtotales y total
- **THEN** mesa, estado, límite e identificadores se ligan como parámetros SQL. Se conservan líneas e importes históricos y se resuelven los productos por lote sin consultas por fila.

#### Scenario: CA-14 Estado persistido desconocido

- **GIVEN** un pedido con estado fuera del enum
- **WHEN** se pide su estado en ambos listados sin filtro de estado
- **THEN** se obtiene extensions.code INTERNAL_SERVER_ERROR y «Error interno.» sin exponer el valor almacenado.

### Requirement: Autorización y entrada de cambiarEstadoPedido

El sistema SHALL restringir la mutación a BARISTA y ADMIN y preservar el pedido ante todo rechazo.

#### Scenario: CA-15 Mutación rechazada para un visitante sin sesión

- **GIVEN** un visitante sin sesión y un pedido PENDIENTE
- **WHEN** se solicita EN_PREPARACION
- **THEN** se devuelve extensions.code UNAUTHENTICATED antes de acceder al pedido y el estado permanece PENDIENTE.

#### Scenario: CA-16 Mutación rechazada para una sesión MOZO o CLIENTE

- **GIVEN** una sesión MOZO o CLIENTE y un pedido PENDIENTE
- **WHEN** se solicita EN_PREPARACION
- **THEN** se devuelve extensions.code FORBIDDEN antes de acceder al pedido y el estado permanece PENDIENTE.

#### Scenario: CA-17 ID inválido

- **GIVEN** una sesión habilitada
- **WHEN** se envía un ID vacío, con espacios, texto, signo, fracción, exponente, cero o superior a 2147483647
- **THEN** se responde con extensions.code BAD_USER_INPUT sin acceder al pedido.

#### Scenario: CA-18 Pedido inexistente

- **GIVEN** personal habilitado y un ID decimal válido sin fila
- **WHEN** se solicita cambiar su estado
- **THEN** se devuelve extensions.code NOT_FOUND sin modificar datos.

#### Scenario: CA-19 Validación de GraphQL

- **GIVEN** una operación con argumento obligatorio ausente o null, tipo incompatible o enum desconocido
- **WHEN** se envía la mutación o un filtro de estado inválido
- **THEN** se devuelve extensions.code BAD_USER_INPUT antes de ejecutar el resolver.

### Requirement: Ciclo de vida

El sistema SHALL aplicar atómicamente solo los cuatro cambios permitidos y conservar los demás datos del pedido.

#### Scenario: CA-20 Preparación y entrega

- **GIVEN** sesiones BARISTA y ADMIN y pedidos PENDIENTE con mesa, cliente, varias líneas y un producto cuyo precio cambió y que se desactivó después de la compra
- **WHEN** cada rol avanza su pedido a EN_PREPARACION, luego LISTO y luego ENTREGADO solicitando en cada mutación id, estado, creadoEn, mesa { numero }, cliente, items { producto { id nombre } cantidad subtotal } y total
- **THEN** cada respuesta devuelve sin errores el mismo ID, el nuevo estado, la fecha original, la mesa, el cliente autorizado y todas las líneas con el ID y nombre de cada producto, incluido el inactivo. Se conservan cantidades, subtotales históricos y total original. Se persisten preparando, listo y entregado en orden sin modificar los precios unitarios guardados ni los demás datos del pedido.

#### Scenario: CA-21 Cancelación inicial

- **GIVEN** un pedido PENDIENTE y personal habilitado para modificarlo
- **WHEN** se solicita CANCELADO
- **THEN** la respuesta devuelve CANCELADO y queda guardado cancelado.

#### Scenario: CA-22 Transiciones inválidas

- **GIVEN** los cinco estados conocidos y usuarios habilitados
- **WHEN** se prueban los 21 pares de origen y destino ajenos a las cuatro transiciones permitidas, incluidas repeticiones, retrocesos, saltos y salidas de estados finales
- **THEN** cada intento devuelve extensions.code BAD_USER_INPUT y conserva la fila original.

#### Scenario: CA-23 Modificación de estado desconocido

- **GIVEN** un pedido con estado persistido ajeno al enum y una sesión autorizada
- **WHEN** se solicita un destino válido
- **THEN** se obtiene extensions.code BAD_USER_INPUT y se conserva el valor original.

#### Scenario: CA-24 Transiciones concurrentes

- **GIVEN** un pedido PENDIENTE y dos solicitudes autorizadas independientes
- **WHEN** una solicita EN_PREPARACION y la otra CANCELADO sobre el mismo ID con ejecución solapada
- **THEN** exactamente una tiene éxito y la otra devuelve extensions.code BAD_USER_INPUT. Una lectura posterior confirma el estado de la única ganadora, cualquiera sea el orden.

#### Scenario: CA-25 Escritura parametrizada y reversión

- **GIVEN** un pedido PENDIENTE
- **WHEN** se observa la transición autorizada y se simula un fallo después de actualizar y antes de confirmar
- **THEN** ID y estado se ligan como parámetros SQL. Se devuelve extensions.code INTERNAL_SERVER_ERROR y el pedido sigue PENDIENTE sin bloqueos pendientes.

### Requirement: Errores y migración

El sistema SHALL sanear los errores de GraphQL y preservar transitoriamente el contrato REST.

#### Scenario: CA-26 Mensajes seguros

- **GIVEN** errores de permisos, entrada, ausencia e internos
- **WHEN** se inspeccionan las respuestas GraphQL
- **THEN** cada extensions.code conserva el mensaje fijo en castellano definido en el diseño sin entrada reflejada, SQL ni trazas.

#### Scenario: CA-27 Compatibilidad REST

- **GIVEN** más de 100 pedidos y uno abierto
- **WHEN** el front consulta GET /api/pedidos con y sin mesa y PATCH /api/pedidos/:id/estado con preparando
- **THEN** se conservan formato, estados HTTP y orden del listado anterior sin límite GraphQL implícito. El cambio válido sigue devolviendo preparando.
