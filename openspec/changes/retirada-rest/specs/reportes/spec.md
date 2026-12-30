## ADDED Requirements

### Requirement: Período y resultados sin filtros
En los cuatro reportes, `desde` y `hasta` SHALL ser fechas existentes con formato `AAAA-MM-DD`, interpretadas en hora de Argentina (`America/Argentina/Buenos_Aires`), y filtrar por la fecha de creación del pedido con los dos días completos incluidos (dec. 10, 27 y 53). Omitidas o `null`, ese extremo no se limita. Una fecha inválida, o `desde` posterior a `hasta`, MUST rechazarse con `extensions.code` `BAD_USER_INPUT`.

#### Scenario: CA-10 el período incluye los dos días completos en hora de Argentina
- **GIVEN** un ADMIN con sesión
- **AND** pedidos creados, en hora de Argentina, a las 00:00:00 del día `desde` y a las 23:59:59 del día `hasta`
- **AND** pedidos creados un segundo antes del primero y un segundo después del segundo
- **WHEN** consulta los cuatro reportes con ese `desde` y ese `hasta`
- **THEN** los cuatro cuentan los dos primeros pedidos y no cuentan los otros dos

#### Scenario: CA-11 los reportes aceptan un solo extremo
- **GIVEN** un ADMIN con sesión
- **AND** pedidos en tres días distintos, anteriores a cualquier otro pedido de la base
- **WHEN** consulta los cuatro reportes solo con `hasta` en el segundo día, y después solo con `desde` en el segundo día
- **THEN** la primera respuesta cuenta los pedidos del primer y el segundo día, y no los del tercero
- **AND** la segunda cuenta todos los pedidos de la base, menos los del primer día
- **AND** enviar `null` en el otro extremo da el mismo resultado que omitirlo

#### Scenario: CA-12 resultados sin filtros sobre un conjunto conocido
- **GIVEN** un ADMIN con sesión y una fixture aislada de pedidos e ítems con importes, tipos, cantidades y empate de producto conocidos
- **WHEN** consulta los cuatro reportes por GraphQL sin `desde` ni `hasta`
- **THEN** los resultados completos coinciden con los importes redondeados, las unidades agrupadas, el ticket promedio y el desempate de menor ID calculados independientemente a partir de la fixture

#### Scenario: CA-13 rechaza fechas inválidas con BAD_USER_INPUT
- **GIVEN** un ADMIN con sesión
- **WHEN** consulta cada uno de los cuatro reportes con `desde` o `hasta` `2026-02-30`, `0000-01-01`, `16/12/2026`, `2026-12-16T00:00:00Z`, `2026-1-5`, `abc` o vacío, y después con `desde` posterior a `hasta`
- **THEN** cada respuesta tiene un error con `extensions.code` `BAD_USER_INPUT` y no trae datos

## REMOVED Requirements

### Requirement: Período de los reportes

**Motivo** — Se conserva el período y CA-12 usa resultados de referencia independientes.
