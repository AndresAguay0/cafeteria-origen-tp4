# Spec Delta

## Purpose

Proporcionar convenciones compartidas para ejecutar y aislar tests Vitest junto a las suites existentes de Node Test Runner, incluyendo pruebas de frontend, resolvers y servidor.

## ADDED Requirements

### Requirement: Descubrimiento aislado de suites
Las suites Vitest y Node Test Runner SHALL descubrir únicamente los archivos asignados a su runner. Ningún runner MUST ejecutar accidentalmente una suite escrita para el otro.

#### Scenario: CA-1 Vitest descubre sus suites nuevas
- **GIVEN** suites Vitest ubicadas bajo la ruta dedicada acordada y tests existentes de Node Test Runner en `tests/`
- **WHEN** se ejecuta `npm run test:vitest`
- **THEN** se ejecutan las suites Vitest de la ruta dedicada y no se ejecuta ningún archivo de Node Test Runner

#### Scenario: CA-2 Node Test Runner conserva las suites existentes
- **GIVEN** los archivos de Node Test Runner que actualmente forman parte de `npm test`, `test:seguridad` y `test:todo`, junto con suites Vitest nuevas
- **WHEN** se ejecuta cada comando Node Test Runner
- **THEN** se ejecutan sus suites Node Test Runner previstas y no se descubren ni ejecutan suites Vitest

### Requirement: Entornos de ejecución explícitos
Las suites Vitest SHALL usar Node por defecto y MUST poder seleccionar un entorno DOM únicamente en las suites que lo requieren.

#### Scenario: CA-3 Suite sin anotación usa Node
- **GIVEN** una suite Vitest sin configuración de entorno individual
- **WHEN** la suite consulta sus capacidades de ejecución
- **THEN** dispone del entorno Node y no recibe un DOM global

#### Scenario: CA-4 Suite de frontend solicita DOM
- **GIVEN** una suite frontend marcada para entorno DOM
- **WHEN** Vitest ejecuta esa suite
- **THEN** dispone de `window`, `document` y `localStorage`, mientras las demás suites mantienen el entorno Node

### Requirement: Comandos de test previsibles
El comando `test:vitest` SHALL ejecutar Vitest una vez y finalizar con código de salida distinto de cero ante fallos. `npm test` SHALL integrar progresivamente las suites Vitest y Node existentes sin omitir suites previamente seleccionadas.

#### Scenario: CA-5 Ejecución Vitest sin watch
- **GIVEN** una o más suites Vitest seleccionadas
- **WHEN** se ejecuta `npm run test:vitest` en una terminal sin interacción
- **THEN** Vitest ejecuta una sola corrida, no queda en modo watch y propaga el resultado de éxito o fallo

#### Scenario: CA-6 npm test conserva y combina suites
- **GIVEN** la selección actual de suites de `npm test` y las suites Vitest incorporadas
- **WHEN** se ejecuta `npm test`
- **THEN** se ejecutan todas las suites previamente seleccionadas y las suites Vitest acordadas, y un fallo de cualquiera hace fallar el comando

#### Scenario: CA-7 Comandos de uso diario conservan su alcance
- **GIVEN** los scripts existentes `test:todo`, `test:seguridad` y `check:security`
- **WHEN** se ejecuta cada script luego de incorporar la configuración Vitest
- **THEN** `test:todo` abarca las suites existentes y nuevas, `test:seguridad` conserva la batería de seguridad y `check:security` mantiene su resultado y alcance previos

#### Scenario: CA-8 Requisito de ejecución sin Docker pendiente de base aislada
- **GIVEN** Vitest y Node Test Runner ejecutados por separado, y la futura base de datos de testing aún no especificada
- **WHEN** `npm test` prepara ambos procesos
- **THEN** Vitest corre con `NODE_ENV=test`, Node Test Runner conserva el entorno heredado del proceso padre, no comparten estado de proceso, el entorno de Vitest no contiene variables `DB_*` y un guard tipado impide consultas reales mediante `pg`; la ejecución integral sin Docker queda explícitamente pendiente de la spec de base de testing

### Requirement: Mocks reutilizables y aislados
La infraestructura SHALL permitir doubles tipados para servicios, contexto GraphQL, transporte y estado frontend, sin introducir `any` en los helpers ni relajar los tipos existentes.

#### Scenario: CA-9 Mocks reutilizables tipados
- **GIVEN** un test unitario de resolver o frontend que reemplaza un servicio, contexto GraphQL o `fetch`
- **WHEN** el test crea su doble mediante los helpers compartidos
- **THEN** el doble conserva los tipos de la interfaz reemplazada y los errores de tipos se detectan sin usar `any`

#### Scenario: CA-10 Estado restaurado entre tests
- **GIVEN** un test que modifica mocks, temporizadores, `fetch`, propiedades globales o `localStorage`
- **WHEN** el test termina, incluso con una aserción fallida
- **THEN** se restauran implementaciones, temporizadores y valores previos, y el siguiente test empieza sin estado mutable residual

### Requirement: Pruebas compartidas de Apollo y Express
La infraestructura SHALL ofrecer patrones reutilizables para probar operaciones mediante `server.executeOperation` y peticiones HTTP mediante Supertest, usando las fábricas existentes sin alterar la configuración de seguridad del servidor.

#### Scenario: CA-11 Ejecución directa de operación GraphQL
- **GIVEN** un servidor Apollo creado con el SDL y resolvers de prueba
- **WHEN** un test ejecuta una operación con contexto explícito mediante `executeOperation`
- **THEN** puede verificar datos y errores GraphQL sin iniciar una conexión a la base de desarrollo

#### Scenario: CA-12 Integración HTTP con Supertest
- **GIVEN** una app de prueba creada con `crearApp` y SDL/resolvers de prueba
- **WHEN** Supertest envía una operación a `/graphql`
- **THEN** se verifican transporte, middleware y contexto de la app existente sin cambiar Apollo ni sus protecciones, y el ApolloServer asociado queda detenido en teardown mediante un handle de ciclo de vida aprobado

### Requirement: Autoverificación de la infraestructura
La configuración SHALL incluir pruebas mínimas que comprueben selección de entornos y aislamiento de estado compartido.

#### Scenario: CA-13 Verificación de entorno y restauración
- **GIVEN** la configuración Vitest y los helpers de aislamiento
- **WHEN** se ejecutan sus pruebas de infraestructura
- **THEN** se verifica un caso Node, un caso DOM selectivo y la restauración de mocks, temporizadores y estado global entre casos
