## ADDED Requirements

### Requirement: Errores seguros en gestión de pedidos

El sistema SHALL sanear los errores de GraphQL.

#### Scenario: CA-26 Mensajes seguros

- **GIVEN** errores de permisos, entrada, ausencia e internos
- **WHEN** se inspeccionan las respuestas GraphQL
- **THEN** cada extensions.code conserva el mensaje fijo en castellano definido en el diseño sin entrada reflejada, SQL ni trazas.

## REMOVED Requirements

### Requirement: Errores y migración

**Motivo** — Se retira CA-27 con el listado y PATCH REST. Se conserva CA-26.
