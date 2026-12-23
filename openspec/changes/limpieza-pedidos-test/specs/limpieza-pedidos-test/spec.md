# Spec Delta

## Purpose

Define que las suites funcionales de pedidos y reportes borren los pedidos que crean, sin tocar los que no crearon.

## ADDED Requirements

### Requirement: Las suites dejan la base como la encontraron
Al terminar, `tests/pedidos.test.ts` y `tests/reportes.test.ts` SHALL dejar `pedidos` y `pedido_items` con las mismas filas que al empezar. La limpieza MUST usar SQL parametrizado.

#### Scenario: CA-1 los cinco casos históricos de pedidos.test.ts no dejan pedidos nuevos
- **GIVEN** la base con un conjunto de pedidos e ítems
- **WHEN** el proceso hijo ejecuta los cinco casos históricos de `tests/pedidos.test.ts`
- **THEN** la suite termina en verde
- **AND** `pedidos` y `pedido_items` tienen exactamente los mismos ids que antes de ejecutarla

#### Scenario: CA-2 reportes.test.ts no deja pedidos nuevos
- **GIVEN** la base con un conjunto de pedidos e ítems
- **WHEN** se ejecuta `tests/reportes.test.ts` completo
- **THEN** la suite termina en verde
- **AND** `pedidos` y `pedido_items` tienen exactamente los mismos ids que antes de ejecutarla

### Requirement: La limpieza solo borra lo que creó la suite
La limpieza MUST borrar solo los pedidos cuyo id devolvió `POST /api/pedidos` durante la suite, y MUST NOT elegir qué borrar por el cliente ni por la mesa. Un pedido que ya existía MUST quedar sin cambios, aunque tenga el mismo cliente y la misma mesa que uno de prueba.

#### Scenario: CA-3 conserva un pedido previo con los mismos datos que uno de prueba
- **GIVEN** un pedido previo con `cliente` `Ana` y `mesa` `3`, y otro con `cliente` `Test` y `mesa` `9`, cada uno con un ítem
- **WHEN** los procesos hijos ejecutan los cinco casos históricos de `tests/pedidos.test.ts` y la suite completa `tests/reportes.test.ts`
- **THEN** los dos pedidos previos y sus ítems siguen en la base, sin cambios
- **AND** al terminar, el test borra esos dos pedidos previos

### Requirement: Cobertura conjunta de los recorridos histórico y reservado

La batería SHALL cubrir los cinco casos históricos de pedidos, la suite de reportes y los casos CA-19 y CA-20 de pedidos con todos sus subcasos. La ejecución de CA-19 y CA-20 MUST realizarse mediante la reserva exclusiva conforme a `adopcion-reserva-limpieza-pedidos`, con sus comprobaciones propias de restitución del estado anterior. Las selecciones reservadas MUST NOT delegarse a la vía histórica.

#### Scenario: CA-11 la cobertura de limpieza exige ambos recorridos
- **GIVEN** la batería funcional con los recorridos histórico y reservado
- **WHEN** se verifica la cobertura de limpieza de pedidos y reportes
- **THEN** CA-1 y CA-3 conservan las comprobaciones de limpieza y propiedad sobre los cinco casos históricos de pedidos, y CA-2 conserva su recorrido completo de reportes
- **AND** CA-19 y CA-20, incluidos los subcasos sin mesa y sin cliente, comprueban la restitución del estado anterior en el recorrido acreditado
- **AND** la batería falla si se omite un caso o subcaso requerido, o si una selección reservada se delega por la vía histórica
