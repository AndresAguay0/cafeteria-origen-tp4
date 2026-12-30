# Design

## Context

Ver `proposal.md` para la motivación y `specs/testing-infrastructure/spec.md` para los contratos CA-1 a CA-13.

Estado relevante:

- El proyecto usa Node Test Runner para archivos `tests/*.test.ts`; `npm test` y `test:seguridad` enumeran actualmente conjuntos concretos, mientras `test:todo` cubre los tests de raíz.
- Los tests de integración existentes importan `tests/helpers.ts`, que usa PostgreSQL. Los nuevos unitarios no deben importarlo ni cargar el `export default app` si no lo necesitan.
- `src/app.ts` expone `crearApp({ typeDefs, resolvers })`; `src/graphql/servidor.ts` expone `crearServidor({ typeDefs, resolvers })`. Estas fábricas permiten probar la configuración existente con SDL y resolvers de prueba, aunque no tienen el mismo ciclo de vida (ver decisión 6).
- Las specs activas de frontend requieren Node para el cliente aislado y suites DOM selectivas con temporizadores simulados, promesas controlables, almacenamiento y globales restaurados.
- `tsconfig.json` actualmente fija `strict: true`, `lib: ["ES2022"]` y `types: ["node"]`; no declara `DOM`. `include` abarca `tests/**/*.ts` y scripts TypeScript.
- Node observado en el entorno: v22.23.3. `AGENTS.md` establece Node 22; `package.json` actualmente declara `engines.node >=20`.

## Goals / Non-Goals

**Goals:**

- Establecer una frontera de descubrimiento explícita entre Vitest y Node Test Runner.
- Hacer que nuevas suites puedan correr unitarias y de resolvers sin conectarse a PostgreSQL.
- Conservar temporalmente las suites y aserciones de Node existentes y dar a `npm test` un resultado agregado que no omita una familia por un fallo en la otra.
- Dar patrones para ejecutar Apollo directamente y probar la app Express sin cambiar el servidor.

**Non-Goals:**

- Resolver todavía la ejecución integral de `npm test` sin Docker: las suites de persistencia requieren una base y se definirán en una especificación posterior.
- Migrar tests de Node Test Runner, escribir los tests funcionales del cliente GraphQL, cambiar resolvers, servidor, SDL, seguridad o agregar Playwright.
- Configurar Code Generator o generar tipos.

## Decisions

### 1. Versiones de dependencias

#### Corrección por revisión humana de los tests generados

La revisión humana de los tests generados por el agente identificó avisos de seguridad asociados a las versiones propuestas inicialmente. La auditoría informó ocho vulnerabilidades en total, cinco de producción. Esta evidencia motiva actualizar Vitest de `5.0.0` a `5.0.5` y Vite de `6.4.1` a `6.4.6`, manteniendo `jsdom@26.1.0` y el requisito acordado de Node. No se afirma que la actualización elimine los avisos: su efectividad deberá comprobarse con una nueva auditoría después de la instalación.

Durante la auditoría original de `npm audit` se identificaron los avisos de `@vitest/mocker` [GHSA-qxg6-89mg-rqv8 / CVE-2026-112949](https://github.com/advisories/GHSA-qxg6-89mg-rqv8) y [GHSA-xp26-3454-mjgp / CVE-2026-112950](https://github.com/advisories/GHSA-xp26-3454-mjgp). El primero afecta `@vitest/mocker` desde `2.1.0-beta.7` hasta antes de `4.1.12`, y desde `5.0.0-beta.1` hasta antes de `5.0.3`; el segundo afecta desde `4.1.11` hasta antes de `4.1.12`, y desde `5.0.0-rc.2` hasta antes de `5.0.3`. Ambos indican como versiones corregidas `4.1.12` y `5.0.3`, respectivamente para sus ramas. Por tanto, el `@vitest/mocker` correspondiente a Vitest 5.0.0 cae en los rangos afectados y 5.0.5 es posterior a la versión corregida indicada. La efectividad concreta deberá confirmarse mediante una nueva auditoría después de instalar las dependencias; no se consideran solucionadas todavía.

Como referencias consultadas posteriormente, y no como hallazgos atribuidos a la auditoría original, se registran [GHSA-p4f5-76q4-ffq7 / CVE-2026-140097](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7), que afecta Vite hasta 6.4.5 y fija la rama en 6.4.6, y [GHSA-p458-7748-mcp3 / CVE-2026-112948](https://github.com/advisories/GHSA-p458-7748-mcp3), que afecta `@vitest/browser` y `@vitest/ui` anteriores a 5.0.5 si esos paquetes forman parte de la instalación/uso. La cuenta de ocho vulnerabilidades totales y cinco de producción corresponde al resultado de auditoría registrado y no se atribuye únicamente a estos avisos.

- Los metadatos publicados de Vitest 5 declaran Node `^22.12.0 || ^24.0.0 || >=26.0.0` y peer dependency Vite `^6.4.0 || ^7.0.0 || ^8.0.0`; `vite` es peer **no opcional**. Proponer `vite@6.4.6` como devDependency directa: satisface el rango publicado. Las versiones propuestas son `vitest@5.0.5` y `vite@6.4.6`, compatibles con el requisito acordado de Node 22 (mínimo 22.12.0 para Vitest). La imagen Docker `node:22-alpine` flota el parche: la implementación debe comprobar `node --version` dentro del contenedor y exigir `>=22.12.0`; si no lo cumple, queda bloqueada hasta acordar actualizar/pinear la imagen o cambiar versiones. La nueva auditoría posterior a la instalación comprobará la efectividad de la actualización de seguridad.
- `jsdom@26.1.0` declara Node `>=18`, por lo que es compatible con Node v22.23.3 y la línea de Docker Node 22. Se usará solo en archivos de suite frontend seleccionados. Su peer `canvas@^3` es opcional y no se requiere para `window`, `document` ni `localStorage`.
- Vitest ejecuta/transpila TypeScript, pero eso no sustituye el typecheck. Mantener `strict` y `noEmit`; añadir un `tsconfig.vitest.json` que extienda el actual y mantenga `strict: true`, con `lib: ["ES2022", "DOM"]`, `types: ["node"]` e inclusión explícita de `vitest.config.ts` y `tests/vitest/**/*.ts`. Excluir `tests/vitest/**/*.ts` del `tsconfig.json` base para que no se chequeen con `lib` sin DOM; ampliar `npm run typecheck` para ejecutar ambos `tsc --noEmit -p ...`. Las suites de frontend, mocks y la configuración quedan así sometidos a comprobación estática; no agregar `any` ni desactivar checks. Los scripts frontend clásicos `.js` siguen fuera del typecheck estático existente.
- **Corrección documentada tras la fase verde de CA-1 a CA-5:** el typecheck estricto de Vitest detectó TS2339 en CA-5, porque `result.error?.code` intenta leer `code` de un valor tipado como `Error`, que no declara esa propiedad. Para corregir CA-5, comprobar la existencia de `code` mediante estrechamiento seguro de tipos antes de leerlo. No usar `any`, desactivar comprobaciones ni cambiar el comportamiento esperado ni sus aserciones funcionales.
- La comprobación estática estricta de TypeScript es complementaria a la ejecución en Vitest y debe realizarse antes de cerrar cada futuro ciclo rojo: cada test nuevo debe ejecutar sus aserciones funcionales y compilar con `strict: true`. Usar el proyecto TypeScript apropiado cuando exista; mientras la configuración definitiva no esté disponible, usar una comprobación temporal equivalente que cubra los tests nuevos sin relajar tipos ni cambiar la configuración del proyecto.
- Dependencias propuestas, exactas y justificadas: `vitest@5.0.5` (runner/mocks), `vite@6.4.6` (peer requerido no opcional por Vitest 5) y `jsdom@26.1.0` (DOM selectivo). El ajuste de Vitest y Vite responde a los avisos de seguridad documentados arriba, sujetos a nueva auditoría tras instalar. No agregar `@vitest/coverage-v8` porque hoy no existe cobertura configurada, `@testing-library/*` porque los criterios describen DOM directo, `@types/jsdom` porque el DOM se tipa mediante `lib` del tsconfig exclusivo, ni un agregador npm porque se propone usar APIs de Node.

Metadatos contrastados con los manifiestos versionados de [`vitest@5.0.5`](https://github.com/vitest-dev/vitest/blob/v5.0.5/packages/vitest/package.json) y [`vite@6.4.6`](https://github.com/vitejs/vite/blob/v6.4.6/packages/vite/package.json), y el registro publicado de [`jsdom@26.1.0`](https://registry.npmjs.org/jsdom/26.1.0). Las versiones iniciales `vitest@5.0.0` y `vite@6.4.1` se conservan como historial de la corrección motivada por los avisos citados. El `@types/node` actual (`^22.10.0`) satisface el peer opcional `^22.0.0` publicado por Vitest 5; la versión existente de TypeScript se validará mediante los dos proyectos `tsc`, no por la mera transpilación del runner.

**Decisión requerida del equipo:** el stack y `AGENTS.md` dicen Node 22, pero `package.json` anuncia soporte desde Node 20 y Vitest 5 eleva el mínimo de sus comandos a Node 22.12. El runtime actual cumple; la declaración `engines.node >=20` permitiría versiones que no ejecutan Vitest 5. El equipo debe aprobar elevar el mínimo efectivo (idealmente reflejarlo después en `engines`) o rechazar esta combinación de versiones. Esta especificación no cambia `package.json` ni resuelve la decisión unilateralmente.

Alternativa descartada: usar Vitest 5 sin declarar Vite o asumir que npm siempre instala el peer transitivo. El manifiesto de Vitest 5 marca Vite como peer no opcional. También se descarta la última versión flotante de jsdom, cuyo mínimo puede subir dentro de Node 22.

### 2. Convención de archivos y selección de runner

- Conservar los tests existentes en `tests/` y sus nombres `*.test.ts`.
- Ubicar las suites nuevas bajo `tests/vitest/` y nombrarlas `*.vitest.test.ts` (o `*.vitest.test.js` para scripts clásicos sin TypeScript). Las suites que necesitan DOM se nombran `*.dom.vitest.test.ts` y declaran el entorno jsdom en el propio archivo. El resto hereda Node.
- Configurar Vitest para incluir solo `tests/vitest/**/*.vitest.test.{ts,js}`. Mantener Node Test Runner con los patrones/listas actuales, que no recorren el subdirectorio dedicado. No cambiar imports de `node:test` ni adaptar su aserción.
- Mantener las selecciones Node aprobadas en `tests/vitest/fixtures/approved-node-selections.json`, independiente de `package.json`, con las listas funcional y de seguridad, y el inventario completo de suites raíz. CA-2 compara las selecciones explícitas con las listas y contrasta el inventario real `tests/*.test.ts` con la lista raíz. CA-2, CA-6 y CA-7 generan fixtures y esperan conjuntos exactos de marcadores desde esta referencia; los comandos bajo prueba no generan sus propias expectativas.
- Cada PR que incorpore, reemplace o elimine suites Node actualiza esta referencia y los scripts correspondientes. Las eliminaciones se justifican en el PR, especialmente durante la migración REST a GraphQL. Estos cambios ordinarios de inventario no requieren una nueva revisión de la especificación.
- Queda pendiente diagnosticar por qué CA-6 y CA-7 se informaron exitosos aunque sus arrays y fixtures parecen no incluir las cuatro suites Node añadidas recientemente. No se atribuye una causa hasta comprobarlo durante la corrección de esos tests.

Alternativa descartada: escanear todo `tests/**/*.test.*` desde ambos runners; se podrían ejecutar archivos escritos para un runner bajo la semántica del otro, duplicar casos o romper hooks.

### 3. Comandos y agregación

- `test:vitest` ejecutará `vitest run`, nunca el modo interactivo watch.
- Extraer la selección actual Node de `npm test` a un comando explícito equivalente. `npm test` invocará un pequeño agregador Node que lanza Vitest y Node Test Runner como procesos separados, espera ambos y devuelve fallo si cualquiera falla. Así un rojo de Vitest no evita ejecutar la suite Node y viceversa, y no se agrega una dependencia de orquestación.
- `test:todo` conservará el descubrimiento actual de tests Node de raíz y agregará la corrida Vitest. `test:seguridad` conservará su conjunto de seguridad explícito. `check:security` no debe tener cambios de comportamiento; se comprobará que los nuevos archivos de infraestructura no activen falsos positivos.
- El agregador recopilará los resultados de procesos y será portable entre Windows y Linux; no construirá comandos mediante concatenación de shell. La verificación cubrirá un fallo simulado de cada runner para confirmar que el otro igualmente se ejecuta.
- Vitest se ejecutará en un proceso hijo propio con `NODE_ENV=test` explícito (Vitest también lo establece si no está definido). El proceso del agregador no cambia su entorno. El hijo de Node Test Runner recibirá una copia intacta del entorno padre (en Compose, `NODE_ENV=development`; fuera de Compose, conserva la ausencia de la variable y el default vigente). Son procesos separados: ninguna suite comparte `process.env` mutable con la otra.
- El proceso Vitest no heredará variables `DB_*` y un setup temprano reemplazará `pg.Pool` por un doble tipado cuya consulta falle explícitamente. Esto impide que una suite Vitest nueva pueda abrir una conexión a la base de desarrollo incluso si importa accidentalmente código de servicios. Las suites de integración que necesitan base quedan fuera hasta la spec de base aislada.

Alternativa descartada: encadenar comandos con `&&`; al fallar el primero se omitirían los tests restantes de la corrida.

### 4. Mocks tipados y limpieza

- La API compartida vive en `tests/vitest/helpers/doubles.ts`:
  - `crearMockFuncion<F extends (...args: never[]) => unknown>(): Mock<F>` deriva la firma del servicio mediante `typeof servicio.funcion`. Cubre funciones síncronas y asíncronas. El comportamiento inicial lanza un error explícito `CA9_MOCK_NOT_CONFIGURED`; no invoca la función real. Las respuestas, rechazos e implementaciones se configuran mediante la API tipada del mock.
  - `crearMockFetch(): Mock<typeof fetch>` rechaza con `CA9_FETCH_NOT_CONFIGURED` hasta que la prueba configura una respuesta, rechazo o implementación tipada. Nunca delega al `fetch` real. Las implementaciones provistas por pruebas tampoco deben acceder a red o PostgreSQL.
  - `crearContextoMock(opciones?: ContextoMockOptions): Contexto` recibe `usuario?`, `configurarReq?: (req: Contexto['req']) => void` y `configurarRes?: (res: Contexto['res']) => void`. `usuario` vale `null` por defecto. Cada invocación crea una aplicación Express aislada, una instancia `Socket` no conectada, un `IncomingMessage` y un `ServerResponse`; inicializa `req.url = '/'` y `req.method = 'GET'` antes de invocar la aplicación con esas instancias y un middleware tipado captura los objetos ya inicializados por Express. No llama a `listen`, no abre conexiones ni importa `src/app.ts`. Los callbacks configuran explícitamente los campos y comportamientos que requiera el test. Los objetos no representan un transporte HTTP activo. Los fixtures de prueba que construyan solicitudes Express mediante el mismo mecanismo deben inicializar también esos campos. Una comprobación aislada durante la fase verde identificó que, sin ellos, el middleware no se ejecutaba y el test no llegaba a comprobar el comportamiento del mock.
- Los tests de resolver derivan las firmas desde los módulos de servicios concretos y validan los objetos parciales con `satisfies Pick<Servicio, ...>`. No importan `tests/helpers.ts`. No se inventan interfaces paralelas ni se agrega `any`.
- Los tests frontend usan `typeof fetch`; el setup conserva y restaura la referencia y el descriptor previos, incluida la ausencia previa de la propiedad. El mismo mecanismo preserva el descriptor de `globalThis.consultar`. Para otros globals, los tests usan `vi.stubGlobal`.
- El setup `scripts/vitest-state-setup.ts` se carga después de `scripts/vitest-pg-guard.ts`. `vitest.config.ts` declara ambos en ese orden y fija `sequence.setupFiles: 'list'`. CA-1 usa la configuración real con `--root` temporal: la ruta basada en `__dirname` sigue apuntando al setup del proyecto. CA-6 a CA-8 copian la configuración y `scripts/`, por lo que la misma ruta encuentra la copia. CA-5 usa una configuración mínima propia y no depende de estos setups.
- La limpieza toma snapshots antes de cada test y se ejecuta desde `afterEach`, también después de una aserción fallida. El orden es: (1) `vi.restoreAllMocks()`, (2) `vi.resetAllMocks()`, (3) `vi.unstubAllGlobals()`, (4) restaurar los descriptores de `fetch` y `globalThis.consultar` o eliminar propiedades que antes no existían, (5) en jsdom solamente, restaurar los valores previos de `localStorage`, y (6) comprobar `vi.isFakeTimers()`; si es verdadero, intentar `vi.clearAllTimers()` y `vi.useRealTimers()` como operaciones independientes.
- Cada operación de restauración se intenta independientemente. Un error se registra y no impide continuar con las demás operaciones; los errores acumulados se informan al final. Dentro de localStorage, limpiar y restaurar cada entrada también se intenta separadamente. En Node no se consulta el almacenamiento global.
- La limpieza de mocks no llama a `vi.unmock('pg')`, `vi.doUnmock('pg')` ni `vi.resetModules()`. Una comprobación aislada verifica que el guard siga rechazando `Pool` después de `restoreAllMocks` y `resetAllMocks`. El test pasa al Pool un `Client` independiente de seguridad que nunca llama a `super.connect()`; compara el error específico del guard con el sentinel del doble y cierra todos los Pools en `finally`.
- Los helpers y setups se comprueban en proyectos TypeScript estrictos. `tsconfig.json` excluye `scripts/vitest-pg-guard.ts` y `scripts/vitest-state-setup.ts`; `tsconfig.vitest.json` los incluye explícitamente con `vitest.config.ts` y `tests/vitest/**/*.ts`, `strict`, Node y DOM. El typecheck ordinario debe pasar.
- En la fase roja, los helpers exportan los contratos aprobados con cuerpos centinela `CA9_HELPER_NOT_IMPLEMENTED`. Las pruebas los importan y fallan al invocarlos; no hay errores de importación o tipado. Un fixture positivo verifica resolución de módulos y configuración, además de compilar llamadas válidas para un servicio async (`catalogo.obtener`), uno sync (`sesion.cerrarSesion`), `Contexto` y `fetch`. Un fixture negativo llama a `catalogo.obtener({})` mediante el mock derivado con `typeof catalogo.obtener` y exige `TS2345` asociado al archivo y a esa expresión concreta. Ambos se compilan con el `tsc` local y se eliminan en `finally`; el typecheck normal se ejecuta después de limpiarlos.
- Las verificaciones CA-10 usan procesos hijos aislados. En un caso, un test muta estado y termina correctamente; el siguiente comprueba el estado inicial. En otro, el primer test termina con un fallo deliberado con marcador conocido y el siguiente comprueba la restauración. El padre valida el marcador intencional y distingue cualquier fallo adicional por fuga.

Alternativa descartada: limpiar solo llamadas de mocks globalmente. Eso no restaura implementaciones, timers o propiedades globales y deja contaminación entre suites.

### 5. Tipos de suites y configuración

El `tsconfig.json` base no se ampliará con DOM. Durante la implementación se excluirá la ruta nueva `tests/vitest/**/*.ts` de su `include` efectivo y un `tsconfig.vitest.json` estricto la verificará junto con `vitest.config.ts`, con las librerías ES2022 y DOM. `npm run typecheck` conservará el chequeo existente y añadirá el segundo proyecto TypeScript; ambos deben pasar. El archivo de configuración usará tipos de `vitest/config` y no `any`. No se habilitará `allowJs` para simular que los scripts clásicos frontend tienen cobertura de tipos.

Alternativa descartada: agregar `DOM` al `tsconfig.json` compartido, porque cambiaría el entorno de tipos de todas las suites Node y podría ocultar usos accidentales de APIs de navegador.

### 6. Helpers Apollo y Supertest

- Un helper para `executeOperation` recibirá/creará un Apollo `server` mediante `crearServidor`, usará SDL/resolvers pequeños de test y pasará un `Contexto` tipado por invocación. Ejecutará `server.stop()` en teardown.
- En CA-11 se conserva el formato público de errores definido en las [decisiones 30 y 31](../../../../decisiones.md#L34-L35).
- Importar `src/app.ts` tiene un efecto lateral: evalúa `export default crearApp()`. Esto crea una app real, importa rutas y servicios y crea un pool `pg` (la conexión efectiva ocurre al consultar); al crear la app, `crearServidor` inicia Apollo en segundo plano. La importación no llama `app.listen` ni `inicializarBase`; eso ocurre desde `src/server.ts`, que los tests no deben importar.
- `crearServidor` devuelve el `ApolloServer` que inicia en segundo plano, por lo que un test directo puede llamar `stop()` en teardown. En cambio, cada llamada a `crearApp` crea y captura su ApolloServer dentro del middleware, devuelve solo `Express` y no expone un cierre. Supertest puede usar la app sin abrir un socket HTTP, pero no puede cerrar el ApolloServer oculto por medio de la API actual.
- **Bloqueo CA-12:** no se puede prometer cierre garantizado de los servidores creados por `crearApp` sin una adaptación productiva que exponga un handle de ciclo de vida o una fábrica `{ app, stop }`. No introducir esa adaptación en esta especificación de testing. Antes de implementar CA-12, el equipo debe aprobar una spec/cambio separado o aceptar explícitamente otro seam que permita detener Apollo; hasta entonces no crear repetidamente apps de Supertest ni declarar resuelto su teardown.
- Las pruebas unitarias de módulos no importarán el export default de `src/app.ts` ni `src/server.ts`. Las pruebas Apollo directas usarán el resultado manejable de `crearServidor`. El helper Supertest no importará el helper funcional con PostgreSQL; su factibilidad y teardown quedan sujetos al bloqueo anterior.
- Los helpers no reemplazarán validación, middleware, contexto, `formatError`, CSRF ni protecciones de Apollo; para comprobarlos se usa el montaje existente.
- La suite de infraestructura verificará el recorrido directo y HTTP con operaciones de prueba sin servicios de datos.

Alternativa descartada: inventar una fábrica paralela del servidor para tests; duplicaría la configuración de Apollo ya centralizada en `src/graphql/servidor.ts`. Tampoco se alterará `crearApp` sin aprobación para resolver el handle oculto.

### 7. Requisito sin Docker y compatibilidad

Esta etapa solo garantiza ejecución sin Docker para suites que no usan PostgreSQL. `npm test` mantendrá la selección funcional existente, que hoy utiliza PostgreSQL. La ejecución integral sin Docker depende de una futura base de testing aislada y no se marca como completada aquí. Los tests unitarios nuevos nunca apuntarán a `DB_HOST` ni importarán el pool mediante helpers funcionales.

Se conservarán los scripts de seguridad y checklist. El checklist se ejecutará durante la validación, ya que examina código y configuraciones del repositorio.

## Risks / Trade-offs

- [Vitest 5 requiere Node 22.12 o superior y el proyecto declara `engines.node >=20`] → el runtime normativo del repositorio es Node 22 y el runtime observado cumple; verificar Node en Docker y documentar el mínimo efectivo de tests. Si el grupo necesita ejecutar tests con Node 20 o Node 22 anterior a 22.12, requerirá revisar las versiones en una decisión explícita.
- [`node:22-alpine` no fija su parche de Node] → comprobar el runtime efectivo en Docker antes de instalar y bloquear si es menor que 22.12.
- [Vitest define `NODE_ENV=test`, distinto al `development` de Compose] → aislarlo en proceso hijo; Node Test Runner conserva el entorno original y las variables de base se eliminan del proceso Vitest junto con un guard de `pg`.
- [`crearApp` no expone `ApolloServer.stop()`] → bloquear los helpers Supertest hasta que el equipo apruebe un cambio productivo de ciclo de vida; no ocultar el recurso abierto ni omitir cleanup.
- [Vite puede afectar la resolución de módulos CommonJS del proyecto] → limitar Vitest a tests nuevos, usar imports explícitos y validar los helpers; no mover código productivo al pipeline de Vite.
- [jsdom no reproduce un navegador completo] → se limita a pruebas DOM, temporizadores y storage; Playwright y la integración real de navegador siguen fuera de alcance.
- [La integración de Vitest en `npm test` puede alterar el orden o detener suite] → agregador de procesos con ejecución de ambos runners y test de fallo controlado.
- [El objetivo de ejecución integral sin Docker seguiría pendiente] → declararlo en el README/PR de implementación y resolver la base aislada mediante su propio OpenSpec, sin conectar tests a la base de desarrollo.

## Migration Plan

1. Aprobar esta especificación mediante PR antes de implementar.
2. Ejecutar y registrar los cuatro comandos de línea de base en el entorno de base autorizado. Si cualquiera falla, reportarlo y no empezar el TDD hasta que el grupo acuerde la línea de base.
3. Resolver con aprobación humana la decisión de Node mínimo y el bloqueo de ciclo de vida CA-12.
4. Agregar las dependencias necesarias y pruebas de infraestructura en el commit `test: infra-testing (rojo)`. Asegurar que Vitest, jsdom y el peer Vite están instalados y que las suites ejecutan; cada rojo debe ser una aserción que detecta el comportamiento ausente, nunca `ERR_MODULE_NOT_FOUND`, config inválida, acceso a DB ni error de entorno.
5. Configurar Vitest, aislamiento, helpers aprobados, typechecks y comandos para volver verdes los criterios del commit anterior con `feat: infra-testing (verde)`.
6. Correr `npm test`, `npm run test:vitest`, `npm run test:todo`, `npm run test:seguridad`, `npm run check:security` y ambos typechecks, además de verificar el Node efectivo en Docker.
7. Revertir solo los archivos de configuración y utilidades nuevas si se revierte el cambio; no requerir migración de datos ni tocar SDL.

## Open Questions

La base aislada y cómo satisfacer por completo la ejecución sin Docker se resolverán en una especificación posterior. El mínimo `engines.node` y el lifecycle seam Supertest no son preguntas diferibles: son decisiones requeridas antes de implementar los criterios afectados. No cambia el diseño de esta etapa.
