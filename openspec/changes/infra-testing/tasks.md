# Tasks

## 1. Línea de base y bloqueos previos

- [ ] 1.1 Antes de instalar o modificar nada, ejecutar en el entorno de base autorizado y registrar en el PR el Node efectivo, el contexto/host autorizado (sin secretos), resultados y totales de `npm test`, `npm run test:seguridad`, `npm run check:security` y `npm run typecheck`. Si falla cualquiera, informar el fallo previo y detener el trabajo hasta acordar la línea de base; no atribuirlo a este cambio.
- [ ] 1.2 Verificar `node --version` en host y dentro de `node:22-alpine`. Registrar si ambos son `>=22.12.0`; presentar al equipo la decisión explícita entre elevar el mínimo efectivo desde `engines.node >=20` o cambiar Vitest. No modificar `engines` en este cambio sin aprobación.
- [ ] 1.3 Resolver antes de abordar CA-12 el bloqueo de lifecycle de `crearApp`: revisar con el equipo una adaptación productiva aprobada que exponga teardown, incluida la instancia default que se crea al importar `src/app.ts`. No implementar esa adaptación dentro de este cambio de infraestructura; mantener bloqueadas las tareas Supertest hasta una decisión y spec aprobadas.

## 2. Descubrimiento y entornos Vitest

- [ ] 2.1 Test (rojo) — Crear pruebas CA-1 a CA-5. En el commit `test: infra-testing (rojo)`, agregar las dependencias de ejecución `vitest@5.0.5`, `vite@6.4.6` (peer obligatorio no opcional) y `jsdom@26.1.0`, instalarlas y comprobar mediante una nueva auditoría la efectividad de las versiones frente a los avisos identificados. Comprobar antes de evaluar rojos que Vitest inicia y resuelve todas las dependencias. Ejecutar explícitamente las suites del ciclo rojo y comprobar estáticamente los tests nuevos con TypeScript estricto antes de cerrar el ciclo rojo; usar un proyecto TypeScript apropiado o una comprobación temporal equivalente si la configuración definitiva todavía no existe. Para CA-1, usar una configuración y directorio temporal de fixtures aislados e invocar una sola vez el descubridor Vitest; la comprobación no debe volver a invocar recursivamente el comando bajo prueba ni descubrir/importar suites Node reales que usen PostgreSQL. Para CA-2, comprobar aisladamente las selecciones mediante fixtures/listas sin ejecutar suites reales; distinguirlo de la ejecución real posterior de todas las suites Node existentes durante la validación. Para CA-5, comprobar ejecución no interactiva, finalización sin watch y propagación de códigos de salida mediante fixtures aislados. Cada rojo debe ser una aserción de comportamiento ausente, no un error de dependencia, configuración, entorno o tipado.
- [ ] 2.2 Implementación (verde) — Configurar inclusión exclusiva de `tests/vitest/**/*.vitest.test.{ts,js}`, Node por defecto y jsdom selectivo; exponer `npm run test:vitest` con `vitest run`. Registrar `feat: infra-testing (verde)` y comprobar CA-1 a CA-5 sin ejecutar suites Node bajo Vitest.

## 3. Comandos agregados sin omisiones

- [ ] 3.1 Test (rojo) — Agregar tests CA-6 a CA-8 para `npm test`, `test:todo`, `test:seguridad`, `check:security` y entornos de proceso. El rojo debe ser una aserción que detecte un comando/comportamiento ausente; instalar/configurar previamente los runners para excluir errores ajenos. Ejecutar y comprobar estáticamente los tests nuevos con TypeScript estricto antes de cerrar el ciclo rojo. Registrar `test: infra-testing (rojo)` y verificar en particular que un fallo simulado de Vitest no impida ejecutar Node, y viceversa.
- [ ] 3.2 Implementación (verde) — Crear el agregador multiplataforma: Vitest hijo con `NODE_ENV=test`, sin variables `DB_*` y con guard tipado de `pg`; Node Test Runner hijo con entorno heredado del padre intacto. Combinar scripts sin alterar selección funcional o seguridad. Registrar `feat: infra-testing (verde)` y verificar CA-6 a CA-8, incluidos Compose `development`, entorno host y fallos controlados de ambos runners.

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

- Antes de implementar, obtener aprobación de esta especificación mediante PR.
- La tarea 1.1 es una puerta de entrada obligatoria: cualquier falla previa se informa y detiene la implementación.
- Resolver las decisiones/bloqueos 1.2 y 1.3 antes de los criterios afectados; no cambiar `engines` ni `src/app.ts` por inferencia.
- Commits en orden: `spec: infra-testing`; por cada grupo, `test: infra-testing (rojo)` antes de `feat: infra-testing (verde)`; `refactor:` solo si hace falta.
- La ejecución completa sin Docker queda pendiente de la especificación independiente de base de datos de testing.
- No crear ni cambiar operaciones GraphQL ni modificar `schema.graphql`.
