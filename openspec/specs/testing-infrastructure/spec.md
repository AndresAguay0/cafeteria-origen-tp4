# testing-infrastructure Specification

## Purpose

Proporcionar convenciones compartidas para ejecutar y aislar tests Vitest junto a las suites existentes de Node Test Runner, incluyendo pruebas de frontend, resolvers y servidor.

## Requirements

### Requirement: Descubrimiento aislado de suites
Las suites Vitest y Node Test Runner SHALL descubrir únicamente los archivos asignados a su runner. Ningún runner MUST ejecutar accidentalmente una suite escrita para el otro.

#### Scenario: CA-1 Vitest descubre sus suites nuevas y excluye Node
- **GIVEN** fixtures Vitest y Node Test Runner aislados, identificables por marcadores observables, fuera de las rutas de suites reales; las suites reales Node, incluidas las que dependen de PostgreSQL, no forman parte del fixture
- **WHEN** una comprobación funcional usa una configuración y directorio temporal de fixtures para invocar una sola vez el descubridor Vitest
- **THEN** se verifica que se ejecuta el fixture Vitest seleccionado y se excluye el fixture Node; la comprobación no vuelve a invocar el comando bajo prueba, no descubre ni importa suites reales Node y no conecta con PostgreSQL

#### Scenario: CA-2 Node Test Runner conserva las suites existentes
- **GIVEN** las selecciones Node Test Runner para el proceso funcional `test:node`, `test:seguridad` y la selección raíz completa de `test:node:todo`, junto con la referencia versionada `tests/vitest/fixtures/approved-node-selections.json`, independiente de `package.json`
- **WHEN** se comparan exactamente las selecciones explícitas y el inventario real `tests/*.test.ts` con la referencia, y se ejecutan fixtures aislados generados desde ella
- **THEN** los marcadores confirman que cada selección ejecuta exactamente sus fixtures Node y excluye Vitest, subdirectorios y suites ajenas; la validación posterior conserva la ejecución de todas las suites Node reales. La referencia enumera las selecciones funcional, seguridad y totalidad de suites Node raíz. Los PR que incorporan, reemplazan o eliminan suites Node actualizan la referencia y los scripts correspondientes; las eliminaciones se justifican en el PR, especialmente durante la migración REST a GraphQL. Estas actualizaciones ordinarias del inventario no requieren rediseñar la especificación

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

#### Scenario: CA-5 Ejecución Vitest no interactiva y propagación de salida
- **GIVEN** fixtures aislados de Vitest que permiten observar la ejecución y controlar resultados de éxito y fallo
- **WHEN** se invoca `npm run test:vitest` desde un proceso sin interacción, sin entrada de terminal
- **THEN** comprobaciones funcionales verifican que el proceso finaliza sin quedar en watch, ejecuta una sola corrida y propaga los códigos de salida de éxito y de fallo de Vitest al proceso invocador; los tests nuevos también superan una comprobación estática de TypeScript en modo estricto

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

La API de doubles compartidos SHALL exportarse desde `tests/vitest/helpers/doubles.ts`:

```ts
export function crearMockFuncion<F extends (...args: never[]) => unknown>(): Mock<F>;

export interface ContextoMockOptions {
  usuario?: Contexto['usuario'];
  configurarReq?: (req: Contexto['req']) => void;
  configurarRes?: (res: Contexto['res']) => void;
}

export function crearContextoMock(opciones?: ContextoMockOptions): Contexto;
export function crearMockFetch(): Mock<typeof fetch>;
```

`crearMockFuncion` SHALL fallar explícitamente si se invoca antes de configurarse y SHALL permitir configurar respuestas, rechazos e implementaciones mediante la API tipada de Vitest. La firma se derivará del servicio mediante `typeof servicio.funcion`; cubre funciones síncronas y asíncronas y no invoca servicios reales. `crearMockFetch` SHALL rechazar si se invoca sin configuración y nunca llamar al `fetch` real. Toda implementación proporcionada por una prueba SHALL evitar red y PostgreSQL.

`crearContextoMock` SHALL crear un `Contexto` independiente en cada invocación. Por defecto `usuario` será `null`. `req` y `res` se obtendrán al invocar una aplicación Express aislada con instancias inicializadas de Node HTTP y un middleware tipado que capture ambos objetos. No se iniciará un servidor escuchando ni se conectará un socket. Las opciones permitirán configurar `usuario`, request y response mediante callbacks tipados. Los campos de request/sesión y el comportamiento de response que necesite cada caso se configurarán explícitamente. El helper no simulará un transporte HTTP activo.

Los contratos de `scripts/vitest-pg-guard.ts` y `scripts/vitest-state-setup.ts` SHALL estar incluidos en el proyecto TypeScript estricto de Vitest. El setup de restauración SHALL cargarse después del guard mediante `setupFiles` con `sequence.setupFiles: 'list'`.

- **GIVEN** un test unitario de resolver o frontend que reemplaza un servicio, contexto GraphQL o `fetch`
- **WHEN** el test crea su doble con `crearMockFuncion`, `crearContextoMock` o `crearMockFetch` de los helpers compartidos, derivando mediante `typeof` el contrato real del servicio cuando corresponda
- **THEN** cada doble conserva los parámetros y retornos del contrato real, las llamadas incompatibles producen un diagnóstico de TypeScript y las respuestas y errores configurados conservan esos tipos, sin usar `any`

- El helper de contexto y los fixtures que invoquen directamente una aplicación Express mediante `IncomingMessage` y `ServerResponse` deben inicializar `req.url = '/'` y `req.method = 'GET'` antes de invocar la aplicación, para permitir la ejecución del middleware sin utilizar transporte HTTP real.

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
