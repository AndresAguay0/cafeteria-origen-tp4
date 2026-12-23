## ADDED Requirements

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
