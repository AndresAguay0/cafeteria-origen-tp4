# Tasks

## 1. Línea de base y bloqueos previos

- [x] 1.1 Antes de instalar o modificar nada, ejecutar en el entorno de base autorizado y registrar en el PR el Node efectivo, el contexto/host autorizado (sin secretos), resultados y totales de `npm test`, `npm run test:seguridad`, `npm run check:security` y `npm run typecheck`. Si falla cualquiera, informar el fallo previo y detener el trabajo hasta acordar la línea de base; no atribuirlo a este cambio.
- [x] 1.2 Verificar `node --version` en host y dentro de `node:22-alpine`. Registrar si ambos son `>=22.12.0`; presentar al equipo la decisión explícita entre elevar el mínimo efectivo desde `engines.node >=20` o cambiar Vitest. No modificar `engines` en este cambio sin aprobación.
- [ ] 1.3 Resolver antes de abordar CA-12 el bloqueo de lifecycle de `crearApp`: revisar con el equipo una adaptación productiva aprobada que exponga teardown, incluida la instancia default que se crea al importar `src/app.ts`. No implementar esa adaptación dentro de este cambio de infraestructura; mantener bloqueadas las tareas Supertest hasta una decisión y spec aprobadas.

## 2. Descubrimiento y entornos Vitest

- [x] 2.1 Test (rojo) — Crear pruebas CA-1 a CA-5. En el commit `test: infra-testing (rojo)`, agregar las dependencias de ejecución `vitest@5.0.5`, `vite@6.4.6` (peer obligatorio no opcional) y `jsdom@26.1.0`, instalarlas y comprobar mediante una nueva auditoría la efectividad de las versiones frente a los avisos identificados. Comprobar antes de evaluar rojos que Vitest inicia y resuelve todas las dependencias. Ejecutar explícitamente las suites del ciclo rojo y comprobar estáticamente los tests nuevos con TypeScript estricto antes de cerrar el ciclo rojo; usar un proyecto TypeScript apropiado o una comprobación temporal equivalente si la configuración definitiva todavía no existe. Para CA-1, usar una configuración y directorio temporal de fixtures aislados e invocar una sola vez el descubridor Vitest; la comprobación no debe volver a invocar recursivamente el comando bajo prueba ni descubrir/importar suites Node reales que usen PostgreSQL. Para CA-2, comprobar aisladamente las selecciones mediante fixtures/listas sin ejecutar suites reales; distinguirlo de la ejecución real posterior de todas las suites Node existentes durante la validación. Para CA-5, comprobar ejecución no interactiva, finalización sin watch y propagación de códigos de salida mediante fixtures aislados. Cada rojo debe ser una aserción de comportamiento ausente, no un error de dependencia, configuración, entorno o tipado.
- [x] 2.2 Implementación (verde) — Configurar inclusión exclusiva de `tests/vitest/**/*.vitest.test.{ts,js}`, Node por defecto y jsdom selectivo; exponer `npm run test:vitest` con `vitest run`. Registrar `feat: infra-testing (verde)` y comprobar CA-1 a CA-5 sin ejecutar suites Node bajo Vitest. Implementación y verificaciones completadas; commit verde pendiente de revisión humana.

## 3. Comandos agregados sin omisiones

- [x] 3.1 Test (rojo) — Agregar tests CA-6 a CA-8 para `npm test`, `test:todo`, `test:seguridad`, `check:security` y entornos de proceso. El rojo debe ser una aserción que detecte un comando/comportamiento ausente; instalar/configurar previamente los runners para excluir errores ajenos. Ejecutar y comprobar estáticamente los tests nuevos con TypeScript estricto antes de cerrar el ciclo rojo. Registrar `test: infra-testing (rojo)` y verificar en particular que un fallo simulado de Vitest no impida ejecutar Node, y viceversa. Ciclo rojo aprobado; commit pendiente de revisión humana.
- [x] 3.2 Implementación (verde) — Crear el agregador multiplataforma: Vitest hijo con `NODE_ENV=test`, sin variables `DB_*` y con guard tipado de `pg`; Node Test Runner hijo con entorno heredado del padre intacto. Combinar scripts sin alterar selección funcional o seguridad. Registrar `feat: infra-testing (verde)` y verificar CA-6 a CA-8, incluidos Compose `development`, entorno host y fallos controlados de ambos runners. Implementación y validación CA-1 a CA-8 completadas; commit verde pendiente de revisión humana. La verificación integral de Docker y la ejecución de suites Node reales siguen pendientes para la tarea 6.3.

## 4. Mocks tipados y aislamiento

- [ ] 4.1 Test (rojo) — Agregar pruebas CA-9 y CA-10 para dobles de servicios/contexto/fetch, guard de `pg`, y restauración de mocks, temporizadores, globals y `localStorage` tras éxito y fallo. Asegurar que setup ejecuta y que los rojos son aserciones de fuga/typing observables. Ejecutar y comprobar estáticamente los tests nuevos con TypeScript estricto antes de cerrar el ciclo rojo. Registrar `test: infra-testing (rojo)`.
- [ ] 4.2 Implementación (verde) — Añadir fábricas y fixtures tipados sin `any`, acceso real a PostgreSQL ni importación de `tests/helpers.ts`; restaurar estado y timers. Registrar `feat: infra-testing (verde)` y pasar CA-9/CA-10 aislados y junto a otras suites.

## 5. Helpers de Apollo y Express

- [ ] 5.1 Test (rojo) — Agregar prueba CA-11 con SDL/resolvers pequeños y contexto explícito para `server.executeOperation`; un test separado CA-12 debe expresar que Supertest cierra la instancia de Apollo asociada. Ejecutar CA-11 como rojo funcional y comprobar estáticamente los tests nuevos con TypeScript estricto antes de cerrar el ciclo rojo; registrar para CA-12 la ausencia del lifecycle handle como bloqueo de alcance, no como error de dependencia/setup. Commit `test: infra-testing (rojo)`.
- [ ] 5.2 Implementación (verde) — Añadir helper directo reutilizable mediante `crearServidor`, con `server.stop()` en teardown y tipos estrictos, para pasar CA-11; commit `feat: infra-testing (verde)`. CA-12 permanece bloqueado: implementarla exige lifecycle seam productivo para la app de prueba y default creada al importar `src/app.ts`; no cambiar app/servidor en este cambio.
- [ ] 5.3 Tras aprobar e integrar una spec separada para el lifecycle seam, completar CA-12 con helper Supertest y su propio ciclo rojo/verde/commits; comprobar teardown de todas las instancias Apollo sin socket abierto.

## 6. Autoverificación e integración final

- [ ] 6.1 Test (rojo) — Agregar prueba CA-13 que compruebe Node, DOM selectivo y restauración entre tests. Asegurar que la ejecución llega a aserciones de infraestructura, comprobar estáticamente los tests nuevos con TypeScript estricto antes de cerrar el ciclo rojo y registrar el rojo por comportamiento ausente, no por typecheck/setup. Commit `test: infra-testing (rojo)`.
- [ ] 6.2 Implementación (verde) — Completar configuración/cleanup y documentación de convenciones, dependencias y requisito sin Docker pendiente; commit `feat: infra-testing (verde)` y pasar CA-13.
- [ ] 6.3 Verificación conjunta — Ejecutar `npm run test:vitest`, `npm test`, `npm run test:todo`, `npm run test:seguridad`, `npm run check:security`, `npm run typecheck` y `tsc --noEmit -p tsconfig.vitest.json`; comparar contra la línea de base, no quitar ni debilitar aserciones, registrar el lifecycle CA-12 bloqueado y el estado de PostgreSQL. Confirmar Node >=22.12 en host y Docker.

## Workflow follow-up

### Registro de línea de base (entorno local, informado por el equipo)

- Host: Windows con Git Bash; Node v22.23.3; PostgreSQL 16.16 local; `DB_HOST=127.0.0.1`, base y usuario de testing configurados; `NODE_ENV=development`; `SESSION_SECRET` configurado. No se registran valores secretos.
- Dependencias existentes instaladas con `npm ci --include=dev`; no se instalaron dependencias para `infra-testing`.
- `npm test`: 64/64, 0 fallos, 0 omitidos.
- `npm run test:seguridad`: 59/59, 0 fallos, 0 omitidos.
- `npm run check:security`: 37/37 controles críticos cubiertos; AUTH-13, AUTH-15 y CFG-05 recomendados pendientes, coincidentes con la línea de base informada en el PR de sesión.
- `npm run typecheck`: sin errores visibles.
- Docker Desktop no inicia por limitación de virtualización; el runtime dentro de `node:22-alpine` no está comprobado. No se declara completada la verificación Docker de 1.2.

### Verificación de Node para la tarea 1.2 (informada por el equipo)

- Host Windows/Git Bash: `node --version` devolvió `v22.23.3`.
- `docker run --rm node:22-alpine node --version` devolvió `v22.24.0`.
- Ambos runtimes cumplen `>=22.12.0`. La verificación Docker ejecutó únicamente la imagen Node; no se verificó el contenedor completo de la aplicación.
- Decisión explícita del equipo: mantener Vitest 5.0.0, Vite 6.4.1 y jsdom 26.1.0; elevar `engines.node` a `^22.12.0` para el mínimo efectivo dentro de la rama Node 22.

### Ciclo rojo de la tarea 2.1 (entorno host, sin PostgreSQL)

- Dependencias instaladas como devDependencies exactas: Vitest 5.0.0, Vite 6.4.1 y jsdom 26.1.0. `package-lock.json` coincide con `package.json`; instalación realizada con `--ignore-scripts`.
- `npx vitest --version`: Vitest 5.0.0 inició en Node v22.23.3.
- Ejecución aislada explícita de los cinco archivos en `tests/vitest/`; no había variables de entorno `DB_*` presentes y no se importaron helpers ni módulos de PostgreSQL.
- CA-1: rojo esperado — falta la configuración que limita el descubrimiento a `tests/vitest/**/*.vitest.test.{ts,js}`.
- CA-2: pasa como prueba de no regresión — los comandos Node actuales mantienen su selección y no apuntan a `tests/vitest`.
- CA-3: pasa como prueba de no regresión — entorno Node sin `window` ni `document` en una suite sin anotación.
- CA-4: pasa como prueba de no regresión — la anotación `@vitest-environment jsdom` provee `window`, `document` y `localStorage` selectivamente.
- CA-5: rojo esperado — todavía no existe el script `test:vitest` con `vitest run`.
- Resultado agregado: 5 archivos, 3 tests pasaron y 2 fallaron; ambos rojos fueron aserciones sobre funcionalidades pendientes. Vitest resolvió sus dependencias y jsdom; no hubo errores de importación, peer, configuración ni conexión a base de datos.
- Se dejó preparado el ciclo rojo sin crear el commit, según la instrucción explícita de no generar commits. La fase verde 2.2 no fue iniciada.

- Antes de implementar, obtener aprobación de esta especificación mediante PR.
- La tarea 1.1 es una puerta de entrada obligatoria: cualquier falla previa se informa y detiene la implementación.
- Resolver las decisiones/bloqueos 1.2 y 1.3 antes de los criterios afectados; no cambiar `engines` ni `src/app.ts` por inferencia.
- Commits en orden: `spec: infra-testing`; por cada grupo, `test: infra-testing (rojo)` antes de `feat: infra-testing (verde)`; `refactor:` solo si hace falta.
- La ejecución completa sin Docker queda pendiente de la especificación independiente de base de datos de testing.
- No crear ni cambiar operaciones GraphQL ni modificar `schema.graphql`.

### Actualización del ciclo rojo 2.1 tras la corrección aprobada de la especificación

- La decisión registrada antes sobre Vitest 5.0.0 y Vite 6.4.1 queda reemplazada por la corrección aprobada mediante PR independiente. Las versiones vigentes para este ciclo son Vitest 5.0.5, Vite 6.4.6 y jsdom 26.1.0; el registro histórico anterior se conserva como evidencia.
- Se ejecutó `npm install --save-dev --save-exact --ignore-scripts vitest@5.0.5 vite@6.4.6 jsdom@26.1.0`. `engines.node` permanece en `^22.12.0`. `npm ls --depth=0 vitest vite jsdom` resolvió las tres versiones exactas y `npx vitest --version` inició Vitest 5.0.5 con Node v22.23.3.
- La comparación del lockfile mostró únicamente actualizaciones transitivas del árbol de desarrollo de Vite/Vitest y la eliminación de `siginfo` y `stackback`, dependencias transitivas anteriores de desarrollo. No cambiaron dependencias productivas ni sus versiones.
- `npm audit`: 5 avisos (1 moderado, 4 altos). `npm audit --omit=dev`: los mismos 5 avisos de producción. Ambos resultados coinciden con la línea de base de cinco vulnerabilidades. No aparecen GHSA-qxg6-89mg-rqv8, GHSA-xp26-3454-mjgp ni nuevos avisos de Vite. Se mantiene la decisión 37 respecto de los avisos preexistentes de Apollo/GraphQL y uuid; no se aplicaron correcciones automáticas.
- La ejecución aislada explícita fue `npx vitest run --reporter=verbose tests/vitest/ca-1-discovery.vitest.test.ts tests/vitest/ca-2-node-runner.vitest.test.ts tests/vitest/ca-3-node-environment.vitest.test.ts tests/vitest/ca-4-dom-environment.dom.vitest.test.ts tests/vitest/ca-5-single-run.vitest.test.ts`. No había variables `DB_*`; los fixtures se ejecutaron bajo directorios temporales y no importaron suites Node productivas ni conectaron con PostgreSQL.
- CA-1: pasa como comprobación funcional aislada; Vitest ejecutó su fixture y excluyó el fixture `node:test`.
- CA-2: pasa como comprobación funcional aislada en sus tres selecciones: `npm test` (selección del hijo Node, distinta del futuro agregador), `test:seguridad` y `test:todo`. Los fixtures Node se ejecutaron y el sentinel Vitest no.
- CA-3: pasa como prueba de no regresión; una suite sin anotación recibe entorno Node sin globals DOM.
- CA-4: pasa como prueba de no regresión; la suite anotada recibe `window`, `document` y `localStorage`.
- CA-5: rojo esperado; los dos casos terminan sin timeout, pero `npm run test:vitest` informa `Missing script: "test:vitest"`. Por ello no se ejecuta el fixture de éxito ni el fixture de fallo: falta el comando de una sola corrida cuya implementación corresponde a 2.2. No se atribuye el rojo a dependencias o configuración de Vitest.
- Resultado agregado: 5 archivos, 6 tests pasan y los 2 casos de CA-5 fallan por la ausencia del script pendiente. Las versiones de dependencias y los resultados anteriores en este archivo quedan como evidencia histórica, sustituidos para el estado vigente por esta sección.
- Se detiene antes del commit rojo y sin iniciar 2.2, conforme a la instrucción de revisión humana. CA-12 continúa bloqueado.

### Revisión adicional de las pruebas rojas 2.1

- Esta sección sustituye los resultados de CA-1 y CA-2 de la actualización anterior; conserva los registros anteriores como evidencia histórica. No se cambiaron dependencias en esta revisión.
- CA-1 usa `vitest.config.ts` del proyecto si existe y nunca define un patrón `include` propio. Ejecuta una sola vez Vitest con `--root` apuntando a fixtures aislados `.vitest.test.ts`, `.vitest.test.js` y `node:test`. En el estado actual no existe `vitest.config.ts`: Vitest descubre ambos fixtures Vitest, pero también descubre y ejecuta el fixture Node. El rojo es la aserción funcional `expect(existsSync(nodeMarker)).toBe(false)`, que recibe `true`; no importa ni ejecuta suites reales o PostgreSQL.
- CA-2 contrasta cada selección real contra listas independientes de las selecciones originales aprobadas: siete archivos de `npm test`, seis archivos de `test:seguridad` y el patrón exacto `tests/*.test.ts` de `test:todo`. Los fixtures escriben sus rutas identificables; se compara el conjunto ejecutado esperado, y se comprueba que los marcadores Vitest y de subdirectorios no existan. Los tres casos pasan. La selección Node de `npm test` puede extraerse de su futuro comando hijo sin implementar el agregador CA-6.
- CA-5 conserva los fixtures de éxito/fallo, stdin cerrado, timeout, marcador de una ejecución y validación de salida; añade ausencia de error de lanzamiento, ausencia de señal y estado de salida numérico. El `finally` cubre preparación, ejecución y aserciones para eliminar el directorio temporal. Los dos casos quedan rojos porque falta `test:vitest`: éxito recibe 1 en lugar de 0; fallo termina normalmente con 1, pero no ejecuta el fixture ni emite `CA5_INTENTIONAL_FAILURE`.
- Comando explícito: `npx vitest run --reporter=verbose tests/vitest/ca-1-discovery.vitest.test.ts tests/vitest/ca-2-node-runner.vitest.test.ts tests/vitest/ca-3-node-environment.vitest.test.ts tests/vitest/ca-4-dom-environment.dom.vitest.test.ts tests/vitest/ca-5-single-run.vitest.test.ts`. Resultado: cinco archivos, ocho tests; cinco pasan y tres fallan. Los tres rojos corresponden a la configuración de descubrimiento ausente en CA-1 y al script `test:vitest` pendiente en CA-5. CA-2 (tres casos), CA-3 y CA-4 pasan.
- Los procesos de fixtures eliminan variables `DB_*`; no se accedió a PostgreSQL. La tarea 2.1 permanece pendiente hasta registrar su commit rojo. No se inició 2.2 y CA-12 sigue bloqueado.

### Verificación de argumentos y límites de procesos hijos CA-5

- La comprobación inicial aislada en Windows mostró que `spawnSync('npm.cmd', args, { shell: true })` separaba en múltiples argumentos las rutas con espacios. Se corrigió CA-5 para lanzar `npm-cli.js` mediante `process.execPath`, pasar cada argumento por separado y usar `shell: false`; así se mantiene la invocación de `npm run test:vitest` sin modificar el `package.json` real.
- Un paquete temporal aislado, con un script que solo registra `process.argv`, recibió intactos `--root` y su ruta con espacios, `--config` y su ruta con espacios, `--reporter=verbose` y el path del fixture con espacios. Terminó con código 0 y sin señal. No se añadió ningún script al manifiesto real.
- Vitest 5.0.5 declara `testTimeout` predeterminado de 5000 ms. Los procesos hijos de CA-1, CA-2 y CA-5 tienen timeout de 30000 ms; sus tests ahora declaran 35000 ms para que el timeout del runner padre no expire antes que el proceso hijo.
- Se reejecutaron explícitamente CA-1 a CA-5 con el comando `npx vitest run --reporter=verbose tests/vitest/ca-1-discovery.vitest.test.ts tests/vitest/ca-2-node-runner.vitest.test.ts tests/vitest/ca-3-node-environment.vitest.test.ts tests/vitest/ca-4-dom-environment.dom.vitest.test.ts tests/vitest/ca-5-single-run.vitest.test.ts`. Resultado: cinco archivos, ocho tests; cinco pasan y tres fallan en los rojos esperados. CA-1 detecta que el fixture Node se ejecuta por falta de configuración real de descubrimiento; CA-5 detecta que falta `test:vitest` (éxito recibe 1 y el fixture de fallo no llega a correr). CA-2 (tres casos), CA-3 y CA-4 pasan.
- No se modificaron dependencias ni tests originales, no se accedió a PostgreSQL, no se implementó 2.2 y no se generó commit. La tarea 2.1 permanece pendiente hasta registrar el commit rojo; CA-12 sigue bloqueado.

### Corrección independiente de tipado CA-5 posterior al PR #44

- El commit rojo original `053d080` permanece intacto. El merge `7104a00` incorpora la corrección aprobada por PR #44. No se recuperó ni eliminó ningún stash.
- CA-5 conserva sus aserciones y comportamiento. El cálculo de `timedOut` ahora comprueba primero que `result.error` exista y que `'code' in result.error` antes de comparar `result.error.code` con `ETIMEDOUT`.
- Dependencias verificadas, sin reinstalación: Vitest 5.0.5, Vite 6.4.6, jsdom 26.1.0, TypeScript 5.9.3 y `@types/node` 22.20.5.
- El typecheck temporal estricto, equivalente a las opciones aprobadas (`strict`, `noEmit`, `types: ["node"]`, `lib: ["ES2022", "DOM"]`) sobre `tests/vitest/**/*.ts`, pasó. El archivo temporal se eliminó en `finally`.
- Ejecución explícita aislada de CA-1 a CA-5: `npx vitest run --reporter=verbose tests/vitest/ca-1-discovery.vitest.test.ts tests/vitest/ca-2-node-runner.vitest.test.ts tests/vitest/ca-3-node-environment.vitest.test.ts tests/vitest/ca-4-dom-environment.dom.vitest.test.ts tests/vitest/ca-5-single-run.vitest.test.ts`. Resultado: 5 archivos y 8 tests; 5 pasan y 3 fallan de forma esperada: CA-1 por la configuración verde aún no aplicada y ambos casos CA-5 porque falta `test:vitest` en el árbol de trabajo. Se confirma el resultado de rojo registrado; no se accedió a PostgreSQL.
- No se implementó 2.2 ni se crearon configuraciones definitivas. CA-12 sigue bloqueado. El commit independiente de corrección de CA-5 queda pendiente de revisión humana.

### Implementación de la tarea 2.2 — verificación previa al commit verde

- El commit rojo `053d080` (`test: infra-testing (rojo)`) ya está registrado; las referencias históricas anteriores que indican que 2.1 esperaba su commit quedan superadas por ese hecho.
- Se añadieron `vitest.config.ts` con inclusión exclusiva `tests/vitest/**/*.vitest.test.{ts,js}` y entorno Node por defecto; `tsconfig.vitest.json` estricto con `ES2022` y `DOM`; exclusión de `tests/vitest/**/*.ts` del `tsconfig.json` base; y el script `test:vitest` (`vitest run`). `npm run typecheck` ejecuta los dos proyectos TypeScript.
- `npm run test:vitest`: 5 archivos, 8 tests pasan. CA-1 a CA-5 pasan; CA-2 confirma que las selecciones Node actuales permanecen intactas. No hubo acceso a PostgreSQL.
- `npx tsc --noEmit -p tsconfig.json`: pasa. `npx tsc --noEmit -p tsconfig.vitest.json`: bloqueado por `tests/vitest/ca-5-single-run.vitest.test.ts(83,31): TS2339 Property 'code' does not exist on type 'Error'`. La prueba CA-5 del commit rojo accede a `result.error?.code`, aunque el tipo de `spawnSync` declara `error` como `Error`. No se modificó el test por la restricción expresa; hace falta resolver esta incompatibilidad tipada antes de declarar verde el typecheck y crear el commit verde.
- `git diff 053d080 -- tests/` está vacío. OpenSpec valida con `--strict`. La tarea 2.2 permanece pendiente y no se creó commit verde; CA-12 sigue bloqueado.

- Actualización: la corrección de tipado de CA-5 quedó registrada en el commit `72d4ea9`. Los resultados anteriores al arreglo se conservan como evidencia histórica. Queda pendiente verificar conjuntamente la implementación verde recuperada y la corrección de tipado antes de cerrar la tarea 2.2.

### Verificación de cierre de la fase verde 2.2

- Dependencias locales verificadas sin reinstalar: Vitest 5.0.5, Vite 6.4.6, jsdom 26.1.0, TypeScript 5.9.3 y `@types/node` 22.20.5.
- `npm run test:vitest`, ejecutado tras retirar del proceso las variables `DB_*` (no había ninguna definida): cinco archivos y ocho tests exitosos. No se ejecutaron suites Node reales ni se accedió a PostgreSQL.
- `npm run typecheck`: pasa para ambos proyectos TypeScript. `& .\node_modules\.bin\tsc.cmd --noEmit -p tsconfig.vitest.json`: pasa usando el compilador local.
- Las comparaciones `git diff --exit-code HEAD -- tests/` y `git diff --exit-code 72d4ea9 -- tests/` no muestran diferencias. `git diff 053d080..72d4ea9 -- tests/` contiene únicamente el estrechamiento tipado de `result.error?.code` en CA-5, aprobado mediante PR #44.
- `openspec validate infra-testing --strict`, `git diff --check` y `git diff --cached --check` pasaron. Los dos stashes permanecen intactos; CA-12 sigue bloqueado.
- Tarea 2.2 marcada completada conforme a la solicitud; el commit verde queda pendiente de revisión humana. No se avanzó a 3.1.

### Tarea 3.1 — ciclo rojo CA-6 a CA-8 (verificación manual del equipo)

- La ejecución funcional definitiva se realizó manualmente desde Git Bash, fuera del sandbox de Codex, con Node v22.23.3, `NODE_ENV=test` y sin variables `DB_*` reales. En el sandbox, `node --import tsx` había fallado con `uv_os_get_passwd returned ENOMEM`; el equipo verificó que `node:os.userInfo()` y la importación de `tsx` funcionan fuera de Codex. Ese error se atribuye al sandbox y no a dependencias o tests.
- Se corrigieron los fixtures antes de esta ejecución: imports autónomos de Node (incluido `join`); conjuntos exactos de marcadores para detectar suites omitidas o adicionales; marcadores comprobados antes de leerlos; salida de `check:security` validada por éxito y cobertura de controles críticos sin fijar un conteo que impida futuras mejoras; doble de `pg` con callback compatible con `pg-pool`, que bloquea la conexión y distingue el error centinela del rechazo del guard. El workspace temporal contiene solo fixtures; `scripts` se copia en vez de enlazarse al repositorio y la configuración copiada mantiene el descubrimiento Vitest aprobado. No se importaron ni ejecutaron suites Node reales.
- Ejecución manual explícita de `tests/vitest/ca-6-8-runner-aggregation.vitest.test.ts`: un archivo, ocho tests; dos pasan y seis fallan mediante aserciones funcionales esperadas. CA-6 éxito: falta `vitest.json`; fallo simulado de Vitest: `npm test` retorna 0 porque todavía no ejecuta Vitest; fallo simulado de Node: falta el marcador Vitest. CA-7 `test:todo`: solo falta el marcador Vitest; `test:seguridad` y `check:security` pasan. CA-8 aislamiento: falla la aserción de existencia del marcador Vitest, sin ENOENT. CA-8 guard: el error observado es `SocketBlockedError` del cliente de red bloqueado, lo que demuestra que aún no está instalado el guard; no se abrió ningún socket real. No hubo errores de preparación, dependencias, timeout ni rechazos no manejados.
- Verificación manual de no regresión ejecutada mediante npm: `npm run test:vitest -- --reporter=verbose tests/vitest/ca-{1,2,3,4,5}-*.vitest.test.ts`. Resultado: cinco archivos y ocho tests exitosos. La invocación por npm conserva `npm_execpath`; una invocación directa anterior del binario Vitest no lo proveía y produjo dos fallos de preparación en CA-5. No se cambiaron esos tests.
- `npm run typecheck`: ambos proyectos TypeScript estrictos pasan. `openspec validate infra-testing --strict` valida y `git diff --check` no informa errores.
- CA-12 sigue bloqueado; no se inició la tarea 3.2 y no se generó commit. La tarea 3.1 queda completada en cuanto al ciclo rojo, con el commit `test: infra-testing (rojo)` pendiente de revisión humana.

### Tarea 3.2 — implementación verde CA-6 a CA-8

- Se añadieron scripts Node separados `test:node` y `test:node:todo` con las selecciones originales, y `scripts/test-aggregate.ts` para ejecutar cada selección Node junto con `test:vitest` en procesos hijos. El agregador espera ambos resultados, no encadena con `&&`, preserva el entorno heredado para Node y filtra `DB_*` más fija `NODE_ENV=test` solo en el entorno Vitest. `test:seguridad`, `check:security` y `test:vitest` no cambiaron.
- Se añadió `scripts/vitest-pg-guard.ts`, configurado como setup desde la ubicación de `vitest.config.ts`. Intercepta `Pool.query` y `Pool.connect` para rechazar antes de cualquier conexión. La ruta funciona con la configuración real y con la copia de configuración/scripts que crean los fixtures CA-6 a CA-8. No se inició PostgreSQL ni se accedió a suites Node reales.
- `npm run typecheck`: pasa para ambos proyectos estrictos, también después de añadir el guard y el agregador.
- La ejecución `npm run test:vitest` dentro de Codex llegó a seis archivos y 16 tests: cinco archivos y ocho tests CA-1 a CA-5 pasaron; en CA-6 a CA-8 pasó el test del guard de PostgreSQL, pero los otros siete fallaron al intentar iniciar procesos hijos con `tsx`, que devolvieron `uv_os_get_passwd returned ENOMEM`. Es el fallo de sandbox de Windows previamente observado; esos siete resultados no se cuentan como fallos funcionales ni como validación verde. La suite completa debe reejecutarse fuera del sandbox mediante npm.
- `npm run test:vitest -- --reporter=verbose` no fue procesado por el npm del sandbox (EUNKNOWNCONFIG); se repitió `npm run test:vitest` sin argumentos. No se modificaron tests para sortear el sandbox.
- `openspec validate infra-testing --strict` valida y `git diff --check` no informa errores. `git diff 13bfd10 -- tests/` está vacío. No se verificó Docker ni se ejecutaron suites Node reales con PostgreSQL. La tarea 3.2 permanece pendiente hasta completar la suite fuera del sandbox y la revisión humana; CA-12 continúa bloqueado.
- Actualización informada manualmente por el equipo, antes de la revisión final del guard: `npm run test:vitest -- --reporter=verbose`, con `NODE_ENV=test` y sin variables `DB_*` reales, pasó los seis archivos y 16 tests CA-1 a CA-8; también pasaron ambos proyectos del typecheck, OpenSpec y `git diff --check`. No se ejecutaron suites Node reales ni se verificó Docker. Esta evidencia se conserva, pero no representa la validación de la corrección posterior del guard.
- La revisión detectó que el spy anterior de `Pool.query` no atendía callbacks y que los spies podían retirarse con `vi.restoreAllMocks()`. Se sustituyó por un mock de módulo persistente: las variantes callback de `query` y `connect` responden con error y sin promesas rechazadas sin manejar; las variantes Promise rechazan; la consulta stream se detiene antes de conexión. `vi.restoreAllMocks()` no revierte el mock de módulo; quitarlo explícitamente con `vi.unmock('pg')` seguiría desprotegiendo la suite y debe evitarse en los tests posteriores.
- La primera comprobación temporal descubrió que `vi.mock` elevado desde el setup fallaba con `Cannot access '__vi_import_0__ before initialization`. Se corrigió el setup a `vi.doMock`, que registra el doble antes de cargar los tests. La comprobación temporal corregida pasó un archivo/un test y el typecheck estricto temporal pasó; cubrió callbacks/promesas, query stream, error del guard distinguido del doble de Client, y persistencia tras `vi.restoreAllMocks()`. El doble `Client` nunca llama a `super.connect()`, por lo que la comprobación no puede abrir sockets. Se cerraron las instancias Pool en `finally`.
- En la limpieza temporal, `Remove-Item` de la junction produjo una excepción. Se verificó su tipo y destino y se eliminó solo el reparse point con `[System.IO.Directory]::Delete($nodeModulesPath, $false)` antes del borrado recursivo. Se comprobó que el `node_modules` real permaneciera y que no quedaran directorios `pg-guard-review-*`.
- Después de la corrección: `npm run typecheck` pasa para ambos proyectos; `openspec validate infra-testing --strict` valida; `git diff --check` pasa y `git diff 13bfd10 -- tests/` está vacío. En ese momento la ejecución manual 16/16 anterior todavía requería repetirse; la siguiente entrada registra esa revalidación definitiva.
- Revalidación definitiva informada manualmente por el equipo, posterior a `vi.doMock`: `npm run test:vitest -- --reporter=verbose`, con `NODE_ENV=test` y sin variables `DB_*` reales, pasó 6/6 archivos y 16/16 tests en 20,59 segundos. CA-1 a CA-5: 8/8; CA-6 a CA-8: 8/8. `npm run typecheck` pasó para ambos proyectos; `openspec validate infra-testing --strict` validó; `git diff --check` no encontró errores; `git diff 13bfd10 -- tests/` está vacío. Esta ejecución fue manual desde Git Bash, no dentro de Codex.
- La comprobación temporal del guard ejecutada por Codex pasó un test y su typecheck temporal estricto. Cubrió consultas Promise, callbacks, query stream, `Pool.connect`, rechazo específico del guard frente al doble de red, persistencia tras `vi.restoreAllMocks()` y cierre de cada Pool en `finally`. La junction temporal se eliminó antes del directorio contenedor y se confirmó que el `node_modules` real permaneciera intacto; no quedaron fixtures temporales.
- Alcance y límites del guard CA-8: el mock de módulo `pg.Pool` bloquea `query` (Promise, callback y stream) y `connect` (Promise y callback) antes de usar la red. `vi.restoreAllMocks()` no retira el mock; una llamada deliberada a `vi.unmock('pg')`/`vi.doUnmock('pg')` sí podría retirarlo y debe evitarse en tests Vitest. El export `pg.Client` directo conserva la implementación real y no está cubierto por este guard; las suites Vitest deben usar `Pool`/servicios con Pool y no instanciar `Client` directamente. Esto documenta el límite del alcance aprobado, no una protección global de todo acceso posible a PostgreSQL.
- La tarea 3.2 queda completada y su commit `feat: infra-testing (verde)` pendiente de revisión humana. No se ejecutaron suites Node reales ni se verificó Docker; ambos puntos permanecen pendientes de la validación integral 6.3. CA-12 continúa bloqueado. No se generó commit.
