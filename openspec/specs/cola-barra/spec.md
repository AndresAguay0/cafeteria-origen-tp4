# cola-barra Specification

## Purpose

Permitir al personal recuperar los pedidos de menor ID de cada estado activo sin cambiar el orden predeterminado del panel ni de las mesas.

## Requirements

### Requirement: Dirección del listado raíz

Solo `Query.pedidos` SHALL admitir `orden: OrdenPedido = DESC`. El enum contiene exclusivamente `ASC` y `DESC`. El valor nulo equivale a `DESC`.

#### Scenario: CA-1 Compatibilidad del orden descendente

- **GIVEN** un ADMIN y pedidos coincidentes con ID 2, 9 y 10
- **WHEN** consulta con límite 2 omitiendo el orden, enviando `null` literal, una variable nula y `DESC` explícito
- **THEN** las cuatro respuestas contienen los ID 10 y 9 en ese orden.

#### Scenario: CA-2 Dirección desconocida

- **GIVEN** un BARISTA y una dirección ajena a `OrdenPedido`
- **WHEN** la envía como literal de enum y luego mediante una variable
- **THEN** cada operación se rechaza antes del resolver con `extensions.code` `BAD_USER_INPUT` y «Los datos enviados no son válidos.» sin reflejar la entrada.

#### Scenario: CA-3 Aislamiento del listado por mesa

- **GIVEN** un MOZO y una mesa con pedidos 2, 9 y 10
- **WHEN** pide el primer pedido raíz de esa mesa en `ASC` y dentro de él `mesa { pedidos(limit: 1) { id } }`
- **THEN** obtiene 2 en la raíz y 10 en la mesa. Una segunda operación que agrega `orden: ASC` al campo anidado se rechaza antes de ejecutarse con `extensions.code` `BAD_USER_INPUT`.

### Requirement: Selección ordenada y segura

El listado SHALL aplicar los filtros, ordenar por ID numérico en la dirección solicitada y finalmente limitar. La dirección SQL MUST elegirse entre valores fijos permitidos sin interpolar la entrada del usuario.

#### Scenario: CA-4 Filtros antes del corte

- **GIVEN** un BARISTA, pedidos pendientes 2, 9 y 10 en mesa 3, el 1 pendiente en otra mesa y el 3 listo en mesa 3
- **WHEN** pide los pendientes de mesa 3 con `orden: ASC` y límite 2
- **THEN** obtiene exactamente 2 y 9, en ese orden.

#### Scenario: CA-5 Dirección SQL controlada

- **GIVEN** una consulta autorizada con mesa, estado y límite y un registro de las lecturas del listado
- **WHEN** se ejecuta en ambas direcciones y luego con una variable de orden inválida
- **THEN** las lecturas válidas usan únicamente las variantes fijas `ASC` y `DESC` con los filtros y el límite parametrizados. La variante inválida devuelve `extensions.code` `BAD_USER_INPUT` sin ejecutar el listado.

### Requirement: Cobertura de la cola activa

`ConsultarBarra` SHALL conservar la autorización de cada campo y seleccionar independientemente los 50 menores ID de cada estado con el documento mínimo de `frontend-barra` CA-6 y CA-7.

#### Scenario: CA-6 Dos columnas con más de 50 coincidencias

- **GIVEN** un BARISTA, 51 pedidos por estado activo con ID intercalados, mesas, retiros y pedidos de otros estados, sin escrituras concurrentes
- **WHEN** ejecuta en una operación `pendientes` para `PENDIENTE` y `enPreparacion` para `EN_PREPARACION` sobre `pedidos`, ambos con `orden: ASC`, límite 50 y sin filtro de mesa
- **THEN** cada alias devuelve sin errores sus 50 ID menores en orden ascendente con sus propias relaciones y excluye el mayor de su estado. La operación usa 2 alias, profundidad 4 y costo 802 dentro de los máximos 5, 6 y 1000.

#### Scenario: CA-7 El orden no amplía el acceso

- **GIVEN** la operación válida de CA-6 con datos existentes
- **WHEN** se solicita sin sesión y después con una sesión CLIENTE
- **THEN** se obtiene respectivamente `extensions.code` `UNAUTHENTICATED` y `FORBIDDEN`, con `data` nulo y sin lecturas de la cola en ambos casos.
