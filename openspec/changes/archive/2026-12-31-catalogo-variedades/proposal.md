# Proposal

## Why

El SDL declara `Query.variedades`, y el panel vigente la solicita en `ConsultarProductosAdmin`, pero GraphQL todavía no la resuelve. Al completarla, esa operación administrativa puede recuperar los productos y sus opciones de origen en una sola consulta GraphQL.

## What Changes

- Agregar el contrato de la consulta GraphQL pública `variedades`, con nombres distintos no nulos en el orden existente y descripciones provenientes de `NOTAS_ORIGEN`.
- Reutilizar el servicio de variedades existente con sus filtros y su orden. La respuesta REST de variedades corresponde a la transición. Retirar su comprobación de la tarea 4.1 no autoriza cambios en el comportamiento de la ruta mientras siga vigente.
- Proponer al equipo que una variedad persistida ajena a `NOTAS_ORIGEN` se trate como una inconsistencia interna. La operación fallará con `INTERNAL_SERVER_ERROR` y el mensaje saneado «Error interno.» incluso si solo se solicita el nombre.
- Cubrir acceso público, resultado vacío y la operación `ConsultarProductosAdmin` con productos y variedades.

## Capabilities

### New Capabilities

- `catalogo-variedades`: consulta GraphQL pública de los orígenes disponibles y compatibilidad con la operación del panel.

### Modified Capabilities

Ninguna. `catalogo-productos` excluyó expresamente esta consulta; su comportamiento queda en una capacidad independiente.

## Impact

La implementación futura afectará el resolver GraphQL de variedades y sus pruebas. Reutilizará `catalogo.variedades()`, `NOTAS_ORIGEN` y `formatError`. Se conservan el SDL, los tipos generados, las restricciones de PostgreSQL, el panel, las dependencias y la infraestructura de pruebas. El retiro de la ruta REST queda fuera del alcance de este cambio. CA-5 se reproducirá con un doble del servicio sin escribir datos inconsistentes.
