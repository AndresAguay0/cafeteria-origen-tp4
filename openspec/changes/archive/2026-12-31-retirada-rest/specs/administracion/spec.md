## MODIFIED Requirements

### Requirement: Validación GraphQL de host en las regresiones TP4
Cada prueba SHALL usar `probarConexion` por POST /graphql JSON con sesión ADMIN verificada, bajo reserva cuando corresponda. MUST observar en la misma aplicación la ausencia de invocaciones al ejecutor de ping, con el doble de proceso ya aprobado.

#### Scenario: CA-75 separador de comandos
- **GIVEN** el contador de invocaciones verificado y en cero
- **WHEN** se presenta por GraphQL el mismo valor de prueba del caso reservado original
- **THEN** se rechaza con `extensions.code` `BAD_USER_INPUT`, mensaje fijo y ninguna invocación al ejecutor

#### Scenario: CA-76 encadenamiento de comandos
- **GIVEN** el contador de invocaciones verificado y en cero
- **WHEN** se presenta por GraphQL el mismo valor de prueba del caso reservado original
- **THEN** se rechaza con `extensions.code` `BAD_USER_INPUT`, mensaje fijo y ninguna invocación al ejecutor

## REMOVED Requirements

### Requirement: Respuestas REST de usuarios sin hash

**Motivo** — CA-26 a CA-28 pierden sus rutas. Se conservan la ausencia del hash en respuestas GraphQL y el rechazo de solicitar el campo.

## RENAMED Requirements

- FROM: `### Requirement: Validación REST de host en las regresiones TP4`
- TO: `### Requirement: Validación GraphQL de host en las regresiones TP4`
