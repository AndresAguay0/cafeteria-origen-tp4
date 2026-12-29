# integracion-runners-reserva Specification

## Purpose

Integrar las selecciones reservadas autorizadas en las baterías generales, conservar su cobertura y acreditar la ejecución y el cierre en los perfiles aprobados.

## Requirements

### Requirement: Integración controlada de las baterías generales

Los mecanismos generales de ejecución SHALL conservar la cobertura
existente y delegar únicamente las selecciones autorizadas.

#### Scenario: CA-1 Selección completa y sin duplicaciones

- **GIVEN** una batería con inventario y delegaciones aprobadas
- **WHEN** el runner prepara la ejecución
- **THEN** cada caso previsto se asigna exactamente una vez
- **AND** una selección incompleta, duplicada o incompatible impide
  informar una ejecución completa exitosa.

#### Scenario: CA-2 Admisión y aislamiento

- **GIVEN** una selección que requiere reserva exclusiva
- **WHEN** falta acreditar su destino, modo o autorización
- **THEN** se rechaza antes de cargar la suite afectada
- **AND** no se utiliza el recorrido histórico como alternativa.

#### Scenario: CA-3 Compatibilidad de ejecución sin Docker

- **GIVEN** un entorno local de testing autorizado
- **WHEN** se ejecuta npm test
- **THEN** se conserva la ejecución sin depender de Docker
- **AND** Vitest permanece aislado de PostgreSQL y de los
  adaptadores operativos.

#### Scenario: CA-4 Resultado y cierre

- **GIVEN** una batería con recorridos autorizados
- **WHEN** falla un caso, una admisión o el cierre supervisado
- **THEN** la batería informa un resultado no exitoso
- **AND** conserva los diagnósticos y las garantías de retención
  de la infraestructura existente.

#### Scenario: CA-5 Validación funcional completa en Docker

- **GIVEN** una misma revisión con el inventario funcional aprobado, el
  piloto Docker de pedidos acreditado y la delegación histórica autorizada
  para un destino Docker privado distinto
- **WHEN** se valida la batería funcional completa en Docker
- **THEN** CA-19 y CA-20 de pedidos se ejecutan en el piloto reservado,
  incluidos los subcasos sin mesa y sin cliente, y Node ejecuta una vez el
  resto del inventario, incluidos los cinco casos históricos de pedidos
  y las regresiones de limpieza con sus procesos hijos
- **AND** Vitest ejecuta una vez su selección habitual en un contenedor
  aislado, con las guardas vigentes y sin acceso a PostgreSQL ni a Docker
- **AND** el resultado conjunto acredita la revisión, los casos y los
  cierres de los tres tramos. Una omisión, duplicación en la selección,
  fallo o cierre incierto impide informar éxito conforme a CA-1 a CA-4.

#### Scenario: CA-6 Batería local acreditada en Linux

- **GIVEN** el perfil local existente acreditado para PostgreSQL 16 privado
  en Ubuntu WSL2 con systemd, con el inventario funcional aprobado
- **WHEN** se ejecuta `npm test` con el runtime Linux
- **THEN** el runner usa la misma reserva para CA-19 y CA-20 de pedidos
  en `NODE_ENV=test` y, tras confirmar su liberación, ejecuta el complemento
  histórico autorizado con su selección, modos y supervisión vigentes
- **AND** cada caso del inventario se ejecuta una vez y Vitest mantiene su
  selección aislada sin acceso a PostgreSQL ni a los adaptadores operativos.

#### Scenario: CA-7 Rechazo de evidencia local insuficiente en Linux

- **GIVEN** una entrada Linux para el perfil local con constancia ausente,
  vencida o contradictoria, o sin evidencia suficiente del servicio, la
  instancia, la frontera de escritura, el registro o el ámbito supervisado
- **WHEN** el runner intenta acreditar la ejecución
- **THEN** rechaza antes de conectar o cargar la suite afectada y no delega
  el recorrido rechazado a otro adaptador ni al runner histórico.

#### Scenario: CA-8 Pérdida de garantías y recuperación en Linux

- **GIVEN** una ejecución Linux admitida con una marca persistente propia
- **WHEN** se pierde la custodia, la supervisión o la reserva, o queda incierto
  el resultado de una escritura o el cierre de un recurso del recorrido
- **THEN** se bloquean las operaciones que requieren la acreditación afectada,
  se informa el fallo y se retiene la marca ante incertidumbre
- **AND** otra invocación al mismo destino queda bloqueada mientras persista
  la marca. Solo la recuperación existente, autorizada por Ailén para esa
  marca y revisión y con la evidencia de `reserva-exclusiva-testing`, puede
  levantar la retención.
