## ADDED Requirements

### Requirement: Adopción efectiva de la reserva exclusiva

La ejecución de CA-19 y CA-20 SHALL utilizar la infraestructura de reserva exclusiva mediante un participante acreditado, conexiones autorizadas y garantías vigentes durante las operaciones afectadas.

#### Scenario: CA-AD-1 Acreditación efectiva

- **GIVEN** una ejecución sin proveedor reservado, participante autorizado o reserva vigente
- **WHEN** se intenta preparar o ejecutar CA-19 o CA-20
- **THEN** se rechaza la operación antes de la escritura afectada
- **AND** se informa el motivo sin exponer secretos

#### Scenario: CA-AD-2 Operaciones autorizadas

- **GIVEN** un participante acreditado para el destino y propósito correspondientes
- **WHEN** se realiza una operación de preparación, petición, persistencia o limpieza
- **THEN** se utilizan las capacidades y conexiones autorizadas
- **AND** se comprueban la identidad y los privilegios efectivos
- **AND** la limpieza transaccional conserva el cliente acreditado

#### Scenario: CA-AD-3 Pérdida de garantías

- **GIVEN** una ejecución inicialmente acreditada
- **WHEN** se pierde la reserva, la identidad efectiva o los privilegios autorizados
- **THEN** se bloquean las operaciones posteriores afectadas
- **AND** se conservan los errores originales
- **AND** ante incertidumbre sobre una escritura enviada se mantiene la barrera correspondiente

### Requirement: Verificación aislada de la adopción

La adopción SHALL verificarse mediante regresiones aisladas que ejerciten el mecanismo real de acreditación con dependencias simuladas y preserven los criterios originales de limpieza.

#### Scenario: CA-AD-4 Regresiones aisladas

- **GIVEN** las regresiones existentes de CA-4 a CA-10
- **WHEN** se verifica la adopción mediante Vitest
- **THEN** se utiliza el mecanismo real de acreditación con puertos simulados
- **AND** no se accede a PostgreSQL, Docker, red ni aplicación real
- **AND** no se modifican las aserciones funcionales originales para obtener resultados favorables

#### Scenario: CA-AD-5 Preservación de regresiones

- **GIVEN** los casos REST y selecciones previamente aprobados
- **WHEN** se integra la adopción de CA-19 y CA-20
- **THEN** se conservan los datos, aserciones y subcasos originales
- **AND** no se modifican los auxiliares compartidos ni las selecciones sin aprobación independiente

#### Scenario: CA-AD-6 Bloqueo operativo

- **GIVEN** una adopción con evidencia aislada favorable pero sin acreditación operativa completa
- **WHEN** se intenta habilitar una ejecución real afectada
- **THEN** se mantiene el bloqueo
- **AND** se exige la integración revisada y la acreditación del perfil autorizado