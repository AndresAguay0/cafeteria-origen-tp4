# Spec Delta

## Purpose

Define que las suites funcionales de pedidos y reportes borren los pedidos que crean, sin tocar los que no crearon.

## ADDED Requirements

### Requirement: Las suites dejan la base como la encontraron
Al terminar, `tests/pedidos.test.ts` y `tests/reportes.test.ts` SHALL dejar `pedidos` y `pedido_items` con las mismas filas que al empezar. La limpieza MUST usar SQL parametrizado.

#### Scenario: CA-1 pedidos.test.ts no deja pedidos nuevos
- **GIVEN** la base con un conjunto de pedidos e ítems
- **WHEN** se ejecuta `tests/pedidos.test.ts` completo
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
- **WHEN** se ejecutan `tests/pedidos.test.ts` y `tests/reportes.test.ts`
- **THEN** los dos pedidos previos y sus ítems siguen en la base, sin cambios
- **AND** al terminar, el test borra esos dos pedidos previos
