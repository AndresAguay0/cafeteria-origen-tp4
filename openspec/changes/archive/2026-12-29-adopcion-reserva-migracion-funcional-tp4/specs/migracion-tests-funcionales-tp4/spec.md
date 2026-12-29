## ADDED Requirements

### Requirement: Adopción reservada de la migración funcional

La ejecución de CA-1 a CA-7 SHALL utilizar la infraestructura de
reserva exclusiva mediante una selección acreditada, un participante
autorizado y capacidades vigentes para cada propósito.

#### Scenario: CA-AM-1 Selección y acreditación previa

- **GIVEN** una ejecución sin reserva vigente, con selección incorrecta o modo incompatible
- **WHEN** se intenta iniciar la suite funcional
- **THEN** se rechaza con salida de error antes de cargar la suite o aplicación, construir pools, preparar datos o iniciar el listener
- **AND** no se amplían autorizaciones de otros consumidores

#### Scenario: CA-AM-2 Preparación acreditada

- **GIVEN** un destino privado admitido y capacidades autorizadas de preparación
- **WHEN** se establece el catálogo y las mesas de referencia
- **THEN** se comprueban los datos requeridos y la propiedad de los recursos incorporados
- **AND** se preservan los registros anteriores
- **AND** no se ejecutan reset, seed ni operaciones destructivas globales
- **AND** las incompatibilidades impiden continuar

### Requirement: Usuarios, sesiones y peticiones reservadas

La adopción SHALL preservar las garantías de usuarios exclusivos
y utilizar conexiones y peticiones HTTP acreditadas durante
todo el recorrido.

#### Scenario: CA-AM-3 Usuarios exclusivos

- **GIVEN** un caso que requiere un usuario exclusivo
- **WHEN** se realiza su alta, utilización y baja
- **THEN** se comprueban entorno, destino, identidad y privilegios del cliente efectivo
- **AND** se conserva la propiedad por ID, nombre y hash
- **AND** se verifica la ausencia de residuos propios sin alterar usuarios anteriores
- **AND** no se fabrican metadatos ni se debilitan guardas

#### Scenario: CA-AM-4 Sesiones propias

- **GIVEN** un usuario exclusivo y agentes independientes
- **WHEN** se realiza login, logout o finaliza el caso con error
- **THEN** se identifican y retiran únicamente las sesiones propias antes de eliminar el usuario
- **AND** se contempla la pérdida de la respuesta del login
- **AND** ante propiedad o resultado incierto se mantiene la reserva sin borrar a ciegas

#### Scenario: CA-AM-5 Peticiones GraphQL reales

- **GIVEN** un participante acreditado y un servidor HTTP privado
- **WHEN** se ejecutan los siete casos funcionales
- **THEN** las operaciones utilizan POST /graphql con JSON, variables tipadas y cookies propias
- **AND** se preservan los controles de sesión y csrfPrevention
- **AND** las conexiones de aplicación utilizan capacidades reservadas
- **AND** no se utiliza REST para preparar o ejecutar los casos

### Requirement: Propiedad y restauración lógica

La adopción SHALL acreditar los pedidos propios y preservar
los registros anteriores mediante limpieza individual transaccional.

#### Scenario: CA-AM-6 Limpieza de pedidos acreditados

- **GIVEN** una instantánea lógica previa y un pedido creado por el caso
- **WHEN** se recibe su ID y posteriormente finaliza el caso
- **THEN** se acredita el ID antes de las restantes aserciones
- **AND** se retiran únicamente sus ítems y cabecera mediante SQL parametrizado
- **AND** se conserva el mismo cliente acreditado durante la limpieza transaccional
- **AND** se verifica la igualdad del estado lógico afectado con el previo
- **AND** CA-7 verifica la recuperación exacta de facturación y cantidad de pedidos

#### Scenario: CA-AM-7 Fallo o pérdida de garantías

- **GIVEN** un fallo del caso, pérdida de acreditación, ID ausente o resultado de escritura incierto
- **WHEN** se intenta finalizar el recorrido
- **THEN** se bloquean las operaciones que carecen de garantías
- **AND** no se seleccionan recursos para borrar por cliente, mesa, prefijo o marca
- **AND** se conservan los errores originales y de limpieza
- **AND** ante incertidumbre se mantiene la barrera persistente

### Requirement: Verificación e integración controladas

La adopción SHALL verificarse mediante regresiones aisladas,
selecciones aprobadas y evidencia operativa diferenciada.

#### Scenario: CA-AM-8 Regresiones aisladas

- **GIVEN** Vitest con sus guardas y puertos simulados
- **WHEN** se verifican acreditación, preparación, sesiones, propiedad, pérdida y cierre
- **THEN** se ejercitan los mecanismos reales de control
- **AND** no se accede a PostgreSQL, Docker, red ni aplicación real
- **AND** se preservan las regresiones existentes
- **AND** no se debilitan las aserciones funcionales

#### Scenario: CA-AM-9 Integración al runner

- **GIVEN** una selección y delegación expresamente aprobadas
- **WHEN** se incorpora la suite al runner correspondiente
- **THEN** cada CA autorizado se ejecuta exactamente una vez
- **AND** se conserva el modo efectivo requerido antes de importar la suite
- **AND** Vitest no descubre la suite operativa
- **AND** no se habilitan modalidades incompatibles ni se alteran selecciones ajenas sin aprobación

#### Scenario: CA-AM-10 Validación y cierre

- **GIVEN** una implementación revisada, un perfil autorizado y custodia vigente
- **WHEN** se ejecutan los siete casos y finaliza el participante
- **THEN** se registra el resultado auténtico de cada CA
- **AND** se acredita la limpieza de los recursos propios y la preservación de los anteriores
- **AND** se confirma el cierre de procesos, listeners, conexiones y sesión de control
- **AND** solo se libera la reserva tras acreditar el cierre seguro
- **AND** el resultado no autoriza automáticamente otras suites ni baterías generales
