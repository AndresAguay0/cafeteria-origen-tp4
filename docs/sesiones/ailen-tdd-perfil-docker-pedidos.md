# Codex conversation

## User

Continuar en la rama `feat/correccion-limpieza-pedidos-test-impl`, HEAD `9d0a605`.

Respetar AGENTS.md y las especificaciones aprobadas reserva-exclusiva-testing, correccion-limpieza-pedidos-test y adopcion-reserva-limpieza-pedidos.

Los integrantes A y C autorizaron expresamente validar CA-19 y CA-20 mediante el perfil privado y descartable de Docker Desktop con WSL 2, sujeto a las garantías existentes de aislamiento, reserva exclusiva y cierre supervisado.

Completar exclusivamente la conexión operativa del participante de pedidos ya implementado en a0a733a.

1. Reutilizar el supervisor, controlador, entrada Docker y transporte existentes. Admitir una selección explícita y cerrada de CA-19 y CA-20, preservando el perfil de catálogo y su comportamiento. Rechazar selecciones arbitrarias, combinadas o no autorizadas.

2. Incorporar a la imagen de control únicamente los archivos y dependencias necesarios para ejecutar el participante de pedidos.

3. Resolver la preparación previa mínima exigida por los casos originales, incluyendo el Muffin de chocolate activo, de tipo pastelería y precio 2500, y cualquier referencia indispensable del esquema. Utilizar únicamente el mecanismo de preparación permitido por las especificaciones, con identidad, permisos y exclusividad acreditados. No utilizar prepararBase(), inicializarBase(), reset ni seed. Si la preparación no puede realizarse dentro del contrato aprobado, detenerse e informar el impedimento.

4. Ejecutar las peticiones REST mediante los helpers existentes, sin modificarlos. Acreditar el aislamiento del listener HTTP utilizado por Supertest, sin publicar puertos al host ni admitir clientes ajenos. Confirmar su cierre junto con los pools, procesos y conexiones PostgreSQL.

5. Verificar que la selección real de Node no ejecute los cinco casos históricos ni sus hooks y que el participante contabilice correctamente CA-19, CA-20 y ambos subcasos, distinguiendo los grupos omitidos intencionalmente de los casos autorizados. No confiar exclusivamente en dobles que simulen eventos favorables del runner.

6. Mantener las comprobaciones de identidad, permisos y exclusividad antes, durante y hasta finalizar la limpieza. Conservar las aserciones originales y la verificación de que no se eliminen registros ajenos. Ante pérdida de garantías, bloquear la ejecución y conservar la barrera según el mecanismo existente.

7. Proporcionar el comando explícito de ejecución autorizada para WSL 2, utilizando el mecanismo de custodia existente. La autorización debe corresponder a la selección concreta y no habilitar suites generales.

Aplicar TDD focalizado, con RED auténtico y commit separado antes de GREEN. Ejecutar únicamente las regresiones aisladas pertinentes, typecheck y diff check.

Restricciones:
- No ejecutar Docker ni PostgreSQL real en esta computadora.
- No ejecutar reset, seed ni suites generales.
- No modificar producción, SDL, helpers compartidos ni pruebas de Fabricio.
- No implementar la falla 30.
- No duplicar el supervisor ni la infraestructura existente.
- No incorporar dependencias o refactorizaciones innecesarias.
- No hacer push ni abrir PR.
- No agregar archivos sin seguimiento ajenos a esta implementación.
- No marcar validaciones operativas como completadas.

Informar los commits, archivos modificados, resultados RED/GREEN, comando autorizado y cualquier impedimento pendiente para la validación real.

Minimizar el consumo de tokens. No repetir auditorías ni pruebas históricas innecesarias.

## Assistant

Voy a revisar las decisiones, las specs aprobadas y el cableado existente con la skill `openspec-apply-change`. Después voy a registrar el RED focalizado antes de implementar la conexión.

## Activity

    $ Get-Content .agents/skills/openspec-apply-change/SKILL.md; rg --files -g '*reserva*' -g '*supervis*' -g '*custod*' -g '*control*' -g '*Docker*' -g '*pedido*' -g 'AGENTS.md' -g 'package.json'
    ---
    name: openspec-apply-change
    description: Implement tasks from an OpenSpec change. Use when the user wants to start implementing, continue implementation, or work through tasks. Also use when the user says "openspec apply", "opsx apply", or "openspec implement".
    allowed-tools: Bash(openspec:*)
    license: MIT
    compatibility: Requires openspec CLI.
    metadata:
      author: openspec
      version: "1.0"
    ---

    Implement tasks from an OpenSpec change.

    **Store selection:** If the user names a store (a store is a standalone OpenSpec repo registered on this machine) or the work lives in one, run `openspec store list --json` to discover registered store ids, then pass `--store <id>` on the commands that read or write specs and changes (`new change`, `status`, `instructions`, `lifecycle actions`, `list`, `show`, `validate`, `archive`, `doctor`, `context`, `schemas`, `view`). Once selected, treat `--store <id>` as sticky for the rest of the workflow. Every unscoped example of those commands below is shorthand: before running it, append the flag. For example, run `openspec status --change "<name>" --json --store "<id>"`, not the unscoped form shown below. Other commands do not take the flag. Hints printed by commands already carry the flag; keep it on follow-ups. Without a store, commands act on the nearest local `openspec/` root.

    **Project check:** These steps expect a project that already uses OpenSpec. Before the first step that writes anything (`new change`, `archive`, `sync specs`, or authoring an artifact file), confirm the project has a root: run `openspec list --json` (with `--store <id>` when a store is selected). Read the JSON even if the command exits non-zero.

    If an OpenSpec JSON error has `recovery: agent`, follow its `fix`, tell the user what you did, and retry the failed command. If recovery fails or requires permissions you don't have, stop and report the error. If `recovery: user`, stop and show the user the error and its fix.

    If `root` is an object, continue. If `"root": null`, check the status before assuming the project is uninitialized. Commands such as `openspec new change` can create a root as a side effect.

    If `"root": null` and a `status` error message starts with `Declared in` or `Invalid store declaration in` and names this project's `openspec/config.yaml` (or `config.yml`), the project uses OpenSpec but its declared store cannot be resolved. Stop before writing and show the user that error's `message` and `fix`. Do not follow the branches below.

    Otherwise, with no root, what happens next depends on how this workflow was reached:

    - **Auto-selected**: you chose this workflow yourself, without the user naming OpenSpec, naming this skill, or invoking this skill by name. Stop using OpenSpec and answer the request normally, as you would with no OpenSpec installed. Do not ask them to set anything up and do not mention OpenSpec setup.
    - **Explicit OpenSpec request**: the user named OpenSpec, named this skill, or invoked this skill by name. Stop before writing and ask how to proceed: set this project up (`openspec init`), target a store they already have (`--store <id>`), or continue without OpenSpec for this request. Wait for their answer.

    In both branches, never create the root as a side effect: do not run `openspec init` until the user asks for it, do not hand-create `openspec/` files, and do not let a command create it.

    **Input**: Optionally specify a change name (e.g., `openspec-apply-change add-auth`). If omitted, check if it can be inferred from conversation context. If vague or ambiguous you MUST prompt for available changes.

    **Steps**

    1. **Select the change**

       If a name is provided, use it. Otherwise:
       - Infer from conversation context if the user mentioned a change
       - Auto-select if only one active change exists
       - If ambiguous, run `openspec list --json` to get available changes and ask the user to select one

       Always announce: "Using change: <name>" and how to override (e.g., `openspec-apply-change <other>`).

    2. **Check status to understand the schema**
       ```bash
       openspec status --change "<name>" --json
       ```
       Parse the JSON to understand:
       - `schemaName`: The workflow being used (e.g., "spec-driven")
       - `planningHome`, `changeRoot`, and `actionContext`: planning scope and edit constraints
       - Which artifact contains the tasks (typically "tasks" for spec-driven, check status for others)

    3. **Get apply instructions**

       ```bash
       openspec instructions apply --change "<name>" --json
       ```

       This returns:
       - `contextFiles`: artifact ID -> array of concrete file paths (varies by schema - could be proposal/specs/design/tasks or spec/tests/implementation/docs)
       - Progress (total, complete, remaining)
       - Task list with status, source path, and source line
       - Dynamic instruction based on current state
       - Optional `context`: current required project instruction input from the selected root
       - Optional `operationGuidance`: current advisory guidance for apply
       - `missingArtifacts` (when present): required artifact ids with no output
       - Optional `lifecycle` (`before`, `completed`, `handling`) or `lifecycleError`: project lifecycle actions for this run. Older CLIs omit both. When both are absent, skip every lifecycle step below.

       **Handle states:**
       - If `state: "blocked"`: show the message and pause implementation. Skip lifecycle actions.
         - If `missingArtifacts` is non-empty: show the missing artifacts and the recovery step from the CLIâ€™s `instruction` field. Keep the selected store on any follow-up command.
         - Otherwise, follow the CLI instruction to create or repair the schema-configured tracking file from existing planning artifacts. Do not assume another artifact is ready or start implementation while blocked.
       - If `state: "all_done"`: report that all tracked tasks are complete and suggest review or verification as appropriate before archiving. Skip `lifecycle.before`. If `lifecycle.completed` is present, read every `contextFiles` path first, then handle it following `lifecycle.handling`. If `lifecycleError` is present, report it and finish.
       - Otherwise: proceed to implementation

       Treat `context` as a required prompt-level input. Read and consider it, and
       apply relevant project facts, conventions, and constraints while implementing.
       Treat `operationGuidance` as optional additive advice. Read and consider every
       entry, and follow entries that are applicable and compatible with the built-in
       workflow.

       Keep both fields separate from CLI-returned state, missing artifacts, tasks,
       progress, `contextFiles`, and the built-in `instruction`. They are not
       evidence of task completion, do not replace the built-in instruction, and do
       not permit bypassing a blocked state. If context conflicts with the built-in
       instruction, an explicit user choice, or a CLI-controlled value, report the
       conflict and preserve the controlling value. If guidance is inapplicable or
       conflicts with those controlling inputs, do not follow it and explain why.
       These are prompt-level behavior contracts, not enforceable checks.

    4. **Read context files**

       Read every file path listed under `contextFiles` from the apply instructions output.
       The files depend on the schema being used:
       - **spec-driven**: proposal, specs, design, tasks
       - Other schemas: follow the contextFiles from CLI output

       Do not copy `context` or `operationGuidance` verbatim into implementation
       files or planning artifacts unless the user separately asks for that content.

       When ready to implement, once per start or resume and before any edits:
       - If `lifecycleError` is present: report its `issues` and `fix`, and stop before editing anything.
       - If `lifecycle.before` is present: handle it following `lifecycle.handling`.

    5. **Show current progress**

       Display:
       - Schema being used
       - Progress: "N/M tasks complete"
       - Remaining tasks overview
       - Dynamic instruction from CLI

    6. **Implement tasks (loop until done or blocked)**

       For each pending task:
       - Show which task is being worked on
       - Make the code changes required
       - Keep changes minimal and focused
       - Before editing, confirm the checkbox at the returned `sourcePath` and `line` still matches the task description; if it does not, rerun the apply instructions and use the refreshed location
       - Mark the task complete at its returned `sourcePath` and `line`: `- [ ]` â†’ `- [x]`
       - Rerun the apply instructions and confirm that task is now done and progress changed
       - Continue to next task

       Ignore `lifecycle` and `lifecycleError` on these reruns. Lifecycle actions come only from the Step 3 read.

       **Pause if:**
       - Task is unclear â†’ ask for clarification
       - Implementation reveals a design issue â†’ suggest updating artifacts
       - A task needs work beyond what the spec and tasks describe, or you are tempted to drop, narrow, defer, or accept exceptions to specified behavior to make it fit â†’ surface the added scope and ask; do not absorb it silently
       - Error or blocker encountered â†’ report and wait for guidance
       - User interrupts

    7. **On completion or pause, show status**

       Display:
       - Tasks completed this session
       - Overall progress: "N/M tasks complete"
       - If all done (the latest apply response has `state: "all_done"` on tracked schemas, or implementation finished without pausing on schemas without task tracking): report completion and suggest review or verification as appropriate before archiving. Then, if `lifecycle.completed` from Step 3 is present, handle it once following `lifecycle.handling`. If `lifecycleError` is present, report it and finish.
       - If paused: explain why and wait for guidance. Do not handle `lifecycle.completed`.

    **Output During Implementation**

    ```
    ## Implementing: <change-name> (schema: <schema-name>)

    Working on task 3/7: <task description>
    [...implementation happening...]
    âœ“ Task complete

    Working on task 4/7: <task description>
    [...implementation happening...]
    âœ“ Task complete
    ```

    **Output On Completion**

    ```
    ## Implementation Complete

    **Change:** <change-name>
    **Schema:** <schema-name>
    **Progress:** 7/7 tasks complete âœ“

    ### Completed This Session
    - [x] Task 1
    - [x] Task 2
    ...

    All tracked tasks are complete. Review or verify the change as appropriate
    before archiving. Review the completed work, then ask to archive this change.
    ```

    **Output On Pause (Issue Encountered)**

    ```
    ## Implementation Paused

    **Change:** <change-name>
    **Schema:** <schema-name>
    **Progress:** 4/7 tasks complete

    ### Issue Encountered
    <description of the issue>

    **Options:**
    1. <option 1>
    2. <option 2>
    3. Other approach

    What would you like to do?
    ```

    **Guardrails**
    - Keep going through tasks until done or blocked
    - Always read context files before starting (from the apply instructions output)
    - If task is ambiguous, pause and ask before implementing
    - If implementation reveals issues, pause and suggest artifact updates
    - Keep code changes minimal and scoped to each task
    - Update task checkbox immediately after completing each task
    - Pause on errors, blockers, or unclear requirements - don't guess
    - When a task needs work beyond what the spec describes, surface the added scope and pause - never silently narrow, defer, or simplify away specified behavior
    - Only mark a task `- [x]` when its specified behavior is fully implemented, not when it is partially done or deferred
    - Use contextFiles from CLI output, don't assume specific file names
    - Use each task's sourcePath and line to update its exact checkbox
    - Do not use context or operation guidance as proof that a task is complete
    - Apply relevant project context; report conflicts with controlling workflow inputs
    - Consider every guidance entry; explain any inapplicable or conflicting advice
    - Do not copy runtime context or operation guidance into implementation files or planning artifacts
    - Preserve CLI-controlled blocked/ready/all-done behavior and completion criteria
    - Take lifecycle actions only from the Step 3 read, never from `openspec lifecycle actions`
    - Handle `lifecycle.before` once before edits and `lifecycle.completed` once when Apply finishes implementing (`state: "all_done"` on tracked schemas, or after finishing without pausing on schemas without task tracking), never when blocked or paused
    - What an action does, including pausing for input, comes from its own `instructions`

    **Fluid Workflow Integration**

    This skill supports the "actions on a change" model:

    - **Can be invoked anytime**: Before all artifacts are done (if tasks exist), after partial implementation, interleaved with other actions
    - **Allows artifact updates**: If implementation reveals design issues, suggest updating artifacts - not phase-locked, work fluidly
    tests\vitest\transporte-postgres-sesion-control.vitest.test.ts
    tests\vitest\reserva-transporte-postgres.vitest.test.ts
    tests\vitest\reserva-transporte-docker-montajes.vitest.test.ts
    tests\vitest\reserva-transporte-docker-autorizacion.vitest.test.ts
    tests\vitest\reserva-transporte-comandos-docker.vitest.test.ts
    tests\vitest\reserva-supervisor-piloto-docker.vitest.test.ts
    tests\vitest\reserva-sonda-postgres-preflight.vitest.test.ts
    tests\vitest\reserva-sonda-pg-concreta.vitest.test.ts
    tests\vitest\reserva-sesion-control.vitest.test.ts
    tests\vitest\reserva-registro-persistente.vitest.test.ts
    tests\vitest\reserva-proveedor-db.vitest.test.ts
    tests\vitest\reserva-preflight-piloto-docker.vitest.test.ts
    tests\vitest\reserva-pg-guard.vitest.test.ts
    tests\vitest\reserva-perfil-piloto-docker.vitest.test.ts
    tests\vitest\reserva-operaciones.vitest.test.ts
    tests\vitest\reserva-inventario-docker.vitest.test.ts
    tests\vitest\reserva-inspeccion-docker-host.vitest.test.ts
    tests\vitest\reserva-imagenes-piloto-docker.vitest.test.ts
    tests\vitest\reserva-guardas.vitest.test.ts
    tests\vitest\reserva-exclusiva-testing.vitest.test.ts
    tests\vitest\reserva-entrada-piloto-docker.vitest.test.ts
    tests\vitest\reserva-custodia-volumen-docker.vitest.test.ts
    tests\vitest\reserva-custodia-registro-piloto.vitest.test.ts
    tests\vitest\reserva-custodia-host-linux.vitest.test.ts
    tests\vitest\reserva-cierre.vitest.test.ts
    tests\vitest\reserva-caso-piloto-catalogo.vitest.test.ts
    tests\vitest\reserva-canal-control-piloto.vitest.test.ts
    tests\vitest\reserva-bootstrap.vitest.test.ts
    tests\vitest\reserva-aprovisionamiento-piloto.vitest.test.ts
    tests\vitest\reserva-almacen-disco.vitest.test.ts
    tests\vitest\reserva-aislamiento.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-validacion.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-seguimiento.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-regresiones.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-regresiones-adicionales.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-persistencia.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-confirmacion.dom.vitest.test.ts
    tests\vitest\frontend-admin-pedidos.dom.vitest.test.ts
    tests\dataloader-pedidos-medicion.test.ts
    tests\dataloader-pedidos-invalidacion.test.ts
    tests\crear-pedido.test.ts
    tests\consulta-pedido.test.ts
    tests\consulta-pedido-mesa.test.ts
    tests\consulta-pedido-http.test.ts
    tests\consulta-pedido-detalle.test.ts
    tests\adopcion-reserva-pedidos.ts
    tests\dataloader-pedidos-mesa.test.ts
    tests\vitest\adopcion-reserva-reversion-pedidos.vitest.test.ts
    tests\vitest\documentos-pedidos-frontend.vitest.test.ts
    tests\vitest\dataloader-pedidos.vitest.test.ts
    tests\vitest\dataloader-pedidos-invalidacion.vitest.test.ts
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts
    tests\verificacion-e2e\supervisar.ps1
    tests\pedidos.test.ts
    tests\limpieza-pedidos-test.test.ts
    AGENTS.md
    docker\testing\piloto-postgres.Dockerfile.dockerignore
    docker\testing\piloto-postgres.Dockerfile
    docker\testing\piloto-control.Dockerfile.dockerignore
    docker\testing\piloto-control.Dockerfile
    docker-compose.reserva-piloto.yml
    Dockerfile
    package.json
    tests\gestion-pedidos-transiciones.test.ts
    tests\gestion-pedidos-mutacion.test.ts
    tests\gestion-pedidos-limites.test.ts
    tests\gestion-pedidos-filtros.test.ts
    tests\gestion-pedidos-acceso.test.ts
    src\testing\reserva-exclusiva.ts
    src\testing\proveedor-conexiones-reservadas.ts
    src\testing\operaciones-reserva.ts
    tests\e2e\pedidos.ts
    src\services\pedidos.service.ts
    src\graphql\resolvers\pedido.ts
    scripts\testing\transporte-postgres-sesion-control.ts
    scripts\testing\transporte-postgres-reservado.ts
    scripts\testing\supervisor-piloto-docker.ts
    scripts\testing\sesion-control.ts
    scripts\testing\reserva-exclusiva.ts
    scripts\testing\participante-pedidos.ts
    scripts\testing\custodia-registro-piloto.ts
    scripts\testing\control-piloto-docker.ts
    scripts\testing\cierre-reserva.ts
    scripts\testing\bootstrap-reserva.ts
    src\routes\pedidos.routes.ts
    docs\sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md
    docs\sesiones\ailen-spec-reserva-exclusiva-testing.md
    docs\sesiones\ailen-spec-reserva-exclusiva-testing-abreviada.md
    docs\sesiones\ailen-spec-correccion-limpieza-pedidos-test.md
    docs\sesiones\ailen-spec-correccion-limpieza-pedidos-test-abreviada.md
    docs\sesiones\2026-12-20-refactor-pedido-mesa-resolver-abreviada.md
    docs\sesiones\2026-12-20-implementacion-tdd-dataloader-pedidos-abreviada.md
    docs\sesiones\2026-12-19-implementacion-tdd-limpieza-pedidos-test.txt
    docs\sesiones\2026-12-19-implementacion-tdd-gestion-pedidos-transiciones-abreviada.md
    docs\sesiones\2026-12-19-implementacion-tdd-consulta-y-gestion-pedidos-abreviada.md
    docs\sesiones\2026-12-19-auditoria-seguridad-pedidos-abreviada.md
    docs\sesiones\2026-12-18-sdd-limpieza-pedidos-test.txt
    docs\sesiones\2026-12-18-implementacion-tdd-crear-pedido-abreviada.md
    docs\sesiones\2026-12-14-sdd-dataloader-pedidos.md
    docs\sesiones\2026-12-14-sdd-consulta-y-gestion-pedidos.md
    docs\sesiones\2026-12-14-sdd-catalogo-y-crear-pedido.md
    scripts\e2e\reserva.ts
    scripts\e2e\controlador.ts
    ✓ • 214ms

## Activity

    $ git status --short --branch; git log -7 --oneline; Get-Content decisiones.md
    ## feat/correccion-limpieza-pedidos-test-impl...origin/dev [ahead 86]
    ?? .agents/
    ?? .vscode/
    ?? docs/sesiones/ailen-playwright-e2e-ca6-arbol-chat.md
    ?? docs/sesiones/ailen-playwright-e2e-lectura-chat.md
    ?? docs/sesiones/ailen-playwright-e2e-recorridos-chat.md
    ?? docs/sesiones/ailen-spec-base-testing.md
    ?? docs/sesiones/ailen-spec-correccion-limpieza-pedidos-test.md
    ?? docs/sesiones/ailen-spec-fixtures-usuario-uuid-externo.md
    ?? docs/sesiones/ailen-spec-migracion-tests-funcionales-tp4.md
    ?? docs/sesiones/ailen-spec-playwright-e2e.md
    ?? docs/sesiones/ailen-spec-reserva-exclusiva-testing.md
    ?? docs/sesiones/ailen-tdd-base-testing-aislamiento-verde.md
    ?? docs/sesiones/ailen-tdd-base-testing-integracion-rojo.md
    ?? docs/sesiones/ailen-tdd-base-testing-integracion-verde.md
    ?? docs/sesiones/ailen-tdd-base-testing-reset-seed-rojo.md
    ?? docs/sesiones/ailen-tdd-base-testing-reset-seed-verde.md
    ?? docs/sesiones/ailen-tdd-base-testing-revision-aislamiento.md
    ?? docs/sesiones/ailen-tdd-infra-testing-ca9-ca10.md
    ?? docs/sesiones/ailen-tdd-infra-testing.md
    ?? docs/sesiones/ailen-tdd-playwright-e2e-infra-rojo.md
    ?? docs/sesiones/ailen-tdd-playwright-e2e-infra-verde.md
    ?? docs/sesiones/ailen-tdd-playwright-e2e-integracion-verde-chat.md
    ?? docs/sesiones/ailen-tdd-seguridad-base-testing.md
    ?? docs/sesiones/ailen-tdd-testing-fixtures-exclusivas-chat.md
    9d0a605 docs: registrar evidencias TDD de adopcion reservada de pedidos
    a0a733a feat: conectar transporte y participante reservado de pedidos (verde)
    37e450c test: cubrir transporte y selección reservada de pedidos (rojo)
    526955a Merge remote-tracking branch 'origin/dev' into feat/correccion-limpieza-pedidos-test-impl
    a85884e Merge remote-tracking branch 'origin/feat/reserva-exclusiva-testing-impl' into feat/correccion-limpieza-pedidos-test-impl
    36936d4 docs: registrar validacion exitosa del piloto de reserva exclusiva
    5bd27ac Merge pull request #192 from AndresAguay0/test/cobertura-final-resenas-barra
    # Decisiones de diseÃ±o: API GraphQL de CafeterÃ­a Origen

    | # | Tema | DecisiÃ³n | Motivo |
    |---|---|---|---|
    | 1 | `Producto.stock` | Se quita del esquema y de los inputs. | El TP4 no tiene la columna ni el dato. |
    | 2 | `Pedido.cliente` | Se mantiene. `pedido(id)` lo devuelve solo a BARISTA, MOZO y ADMIN. | Columna `pedidos.cliente`. Corresponde a la falla 30. Es opcional segÃºn la decisiÃ³n 23. |
    | 3 | `Usuario.nombre` | Se agrega como `String` nullable. | Columna `usuarios.nombre`, de tipo `TEXT`. |
    | 4 | Reportes | `facturacion` devuelve `Facturacion`. `reportePorOrigen` devuelve una fila por producto (variedad, producto, unidades y facturado), igual que el REST. `masVendido` devuelve `ProductoMasVendido` o null. `ticketPromedio` devuelve un entero. | Respuestas actuales de `reportes.service.ts`. |
    | 5 | `rol` fuera de `ActualizarUsuarioInput` | El rol solo se cambia con `cambiarRol`. | Es la Ãºnica vÃ­a de escalada de privilegios (falla 19). |
    | 6 | `yo` sin sesiÃ³n | Devuelve `null`. | Lo pide la consigna. El REST responde 401. |
    | 7 | `cambiarRol` y `actualizarUsuario` | Conviven. El resolver de `actualizarUsuario` descarta el campo `rol`. | La consigna nombra `cambiarRol`. |
    | 8 | `probarConexion` | Devuelve `ResultadoPing` (`comando`, `salida`, `error`) en lugar de `Boolean!`. | Permite que el panel siga mostrando la salida. Es un desvÃ­o de la consigna pero esta justificado. |
    | 9 | LÃ­mite de colecciones | `limit` con valor por defecto 50 y mÃ¡ximo 100 en `productos`, `pedidos`, `resenas` y `Mesa.pedidos`. | Falla 28. |
    | 10 | Filtro por fecha en reportes | `desde` y `hasta` filtran por `pedidos.creado_en`. | La columna existe (`TIMESTAMPTZ`). |
    | 11 | Valores de `TipoProducto` | `EXPRESO` se mapea a `espresso`, `FILTRADO` a `filtrado` y `PASTELERIA` a `pasteleria`. | Valores guardados en `01-esquema.sql` y `catalogo.ts`. |
    | 12 | Mesas | No hay tabla de mesas. `Mesa` tiene `numero: Int!` y `pedidos`, sin `id`. `mesaId` se guarda como texto. | `pedidos.mesa` es de tipo `TEXT`. |
    | 13 | Control de rol en reportes | Todos los reportes exigen rol ADMIN. | La ruta no tiene middleware. Es una correcciÃ³n nueva. |
    | 14 | Estados de pedido | Se mapean en el resolver: PENDIENTE a `abierto`, EN_PREPARACION a `preparando`, LISTO a `listo`, ENTREGADO a `entregado` y CANCELADO a `cancelado`. Las transiciones vÃ¡lidas se controlan en el service. Se agrega "cancelado" al front. | La base y el front usan minÃºsculas en espaÃ±ol. |
    | 15 | Precios en los inputs de producto | Se agregan `precioBase`, `precioPorGramo`, `descripcion` y `activo` a `NuevoProductoInput` y `ActualizarProductoInput`. | El panel los envÃ­a. |
    | 16 | Login invÃ¡lido | CÃ³digo `UNAUTHENTICATED` y mensaje genÃ©rico, igual para usuario inexistente y contraseÃ±a incorrecta. | Falla 17. |
    | 17 | ObtenciÃ³n del token CSRF mediante GraphQL | `Query.csrfToken: String` devuelve el token CSRF existente de la sesiÃ³n identificada por la peticiÃ³n o `null` cuando no existe una sesiÃ³n vÃ¡lida. La consulta no genera ni renueva tokens. `GET /api/auth/csrf-token` se conserva Ãºnicamente durante la transiciÃ³n y se retira al completar la migraciÃ³n de sus consumidores. Las operaciones REST que permanezcan autorizadas conservan sus controles de origen, sesiÃ³n, rol y validaciÃ³n CSRF segÃºn corresponda. La subida mediante `POST /api/admin/imagenes` exige sesiÃ³n ADMIN y el token correspondiente en `X-CSRF-Token`. GraphQL mantiene la protecciÃ³n `csrfPrevention` de Apollo. | Cumplir la migraciÃ³n de operaciones REST a GraphQL preservando las correcciones de seguridad del TP4 y la protecciÃ³n de la subida de imÃ¡genes. |
    | 18 | Mesas vÃ¡lidas | NÃºmero entero entre 1 y 20, como constante. Si estÃ¡ fuera de rango, `BAD_USER_INPUT`. | No hay tabla de mesas. |
    | 19 | Filtro `precioMax` | Se calcula como `COALESCE(gramos,0) * precio_por_gramo + precio_base`. | Es la fÃ³rmula de `calcularPrecio` en `catalogo.ts`. |
    | 20 | `Variedad.descripcion` | Se toma de `NOTAS_ORIGEN` en `catalogo.ts`. | Constante en el cÃ³digo. |
    | 21 | Autor de las reseÃ±as | Sale de la sesiÃ³n: el nombre del usuario, o su username si no tiene nombre. | La consigna exige sesiÃ³n. El REST lo toma del body. |
    | 22 | Cantidad por Ã­tem | Entero entre 1 y 20. | Lo pide la consigna. El service actual permite hasta 100 y debe cambiar. |
    | 23 | Mesa y cliente opcionales en `crearPedido` | `mesaId` y `cliente` son opcionales. Sin mesa, el pedido es para retirar. | Lo pide la consigna y su ejemplo. El service actual exige ambos, asÃ­ que requiere cambios. |
    | 24 | Texto de reseÃ±a | Entre 1 y 500 caracteres. | Lo pide la consigna. El service actual acepta hasta 1000. |
    | 25 | `Producto.descripcion` | Se agrega como `String`. | La columna existe y el panel la usa. |
    | 26 | Cambio del propio rol | Nadie puede cambiarse su propio rol. El control va en el resolver de `cambiarRol` y, mientras exista el REST, en `PUT /api/admin/usuarios/:id`, que responde 403 si el cuerpo trae `rol` y el id es el de la sesiÃ³n, con cualquier valor de `rol` y aunque vengan otros campos. | Lo pide la consigna. Si el control estuviera solo en GraphQL, el REST permitirÃ­a saltearlo (falla 19). |
    | 27 | Filtros de fecha en todos los reportes | `desde` y hasta en `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio`. | ExtensiÃ³n para que todos los reportes sean consistentes. No la pide la consigna. |
    | 28 | Control de rol en `Mesa.pedidos` | Solo BARISTA, MOZO y ADMIN. Sin sesiÃ³n, `UNAUTHENTICATED`. Otro rol, `FORBIDDEN`. | Mismo criterio que la query `pedidos`. Evita que `pedido(id)` abra otras mesas por un camino anidado (falla 30). |
    | 29 | Cambio de contraseÃ±a propia | `cambiarMiContrasena` lo puede usar cualquier rol con sesiÃ³n, y cada uno cambia solo la suya. | Diferencia con el REST, donde estaba dentro del router de admin. Se anota en el README. |
    | 30 | Mensajes de error | Mensajes fijos en castellano por cÃ³digo, sin datos de la entrada. | Evita reflejar contenido del cliente (VUL-06) y describir el esquema. |
    | 31 | `formatError` | El `formatError` de `seguridad.ts` convierte `GRAPHQL_VALIDATION_FAILED` en `BAD_USER_INPUT`, y todo error sin cÃ³digo esperado en `INTERNAL_SERVER_ERROR`, sin stack trace ni SQL. | `GRAPHQL_VALIDATION_FAILED` no estÃ¡ en la lista de cÃ³digos de AGENTS.md, y su mensaje nombra campos del esquema. Cubre `rol` escrito en la query de `actualizarUsuario`. |
    | 32 | RegeneraciÃ³n de la sesiÃ³n en el login | Si `login` llega con una cookie `sid` de una sesiÃ³n anterior, esa sesiÃ³n se borra del servidor antes de crear la nueva. La cookie vieja deja de servir. | Evita la fijaciÃ³n de sesiÃ³n. Hoy `crearSesion` genera un id nuevo pero no borra la sesiÃ³n anterior. Lo pide la correcciÃ³n descrita en `src/middleware/sesion.ts`. |
    | 33 | Mensaje del login invÃ¡lido | `login` con usuario inexistente, contraseÃ±a incorrecta o payload de inyecciÃ³n SQL responde `UNAUTHENTICATED` con "NecesitÃ¡s iniciar sesiÃ³n." en los tres casos. El texto lo fija `formatError` (dec. 30), no el resolver. El sitio, el panel y la barra inician sesiÃ³n con el `login` de GraphQL (`sesion.js`), y el panel muestra "No pudimos iniciar sesiÃ³n: NecesitÃ¡s iniciar sesiÃ³n.". `POST /api/auth/login` se mantiene solo mientras algÃºn cliente lo use y se retira con la migraciÃ³n. Mientras exista, responde 401 con "Usuario o contraseÃ±a incorrectos." en los mismos tres casos. | Cumple la dec. 16: cada camino responde con el mismo cÃ³digo y el mismo mensaje en todos los casos, sin enumeraciÃ³n de usuarios (falla 17). Usar un mensaje distinto para el login contradirÃ­a la dec. 30. |
    | 34 | `BAD_REQUEST` de Apollo | `formatError` convierte `BAD_REQUEST` en `BAD_USER_INPUT` con "Los datos enviados no son vÃ¡lidos.", igual que `GRAPHQL_VALIDATION_FAILED`. Cubre el rechazo de `csrfPrevention` (falla 8) y las mutaciones enviadas por GET. El cÃ³digo HTTP (400 o 405) no cambia. Se implementa en el change `servidor-graphql`. | `BAD_REQUEST` no estÃ¡ en la lista de cÃ³digos de AGENTS.md y es un error esperado, asÃ­ que no puede quedar como `INTERNAL_SERVER_ERROR` (dec. 31). Su mensaje en inglÃ©s describe cÃ³mo saltear la protecciÃ³n. Verificado con un experimento con `@apollo/server` 4.13.0 en Node 26: el rechazo por CSRF responde `BAD_REQUEST` y pasa por `formatError`. Hay que volver a probarlo en Node 22 al implementar `servidor-graphql`. |
    | 35 | Entrada vacÃ­a en el lÃ­mite de intentos de login | Un `login` de GraphQL con `usuario` o `contrasena` vacÃ­os (`BAD_USER_INPUT`) suma un intento fallido al contador compartido con el REST, igual que un login invÃ¡lido. | En el REST, `express-rate-limit` cuenta como fallida toda respuesta con estado 400 o mayor, incluida la entrada vacÃ­a (400). AsÃ­ los dos logins cuentan igual y la entrada vacÃ­a no se puede usar para tantear el endpoint sin sumar intentos. |
    | 36 | MÃ¡ximo de alias por operaciÃ³n | 5 alias por operaciÃ³n, con una regla de validaciÃ³n general en servidor-graphql. Una operaciÃ³n que lo supere se rechaza antes de ejecutarse con GRAPHQL_VALIDATION_FAILED (dec. 31 â†’ BAD_USER_INPUT). | Con el contador por intento, 5 alias agotan el lÃ­mite de intentos, y ninguna operaciÃ³n puede saltearlo (falla 26). NÃºmero no fijado por la consigna; tomado por el Ã¡rea B sin confirmaciÃ³n del grupo. Cambiarlo es una constante. |
    | 37 | VersiÃ³n de `@apollo/server` | Se mantiene `@apollo/server` 4.13.0 (en fin de vida desde el 26/01/2026). Los avisos de `npm audit` se documentan como riesgo aceptado en el `design.md` de `servidor-graphql`. | Trabajo acadÃ©mico que corre en Docker local, sin exposiciÃ³n pÃºblica. Migrar a 5.x requiere cambiar la integraciÃ³n con Express (`@as-integrations/express4`) y revisar los tests y la verificaciÃ³n de CSRF (dec. 34), con 8 dÃ­as de margen. `mergeDeep` de `@graphql-tools/utils` (GHSA-7mx3-vvmw-hjmv) se ejecuta solo al construir el servidor, con los resolvers propios, no con datos del cliente. `uuid` queda como dependencia sin uso de la parte afectada: Apollo solo usa `v4()` sin buffer, y el aviso GHSA-w5hq-g745-h8pq afecta a `v3()`, `v5()` y `v6()` con buffer. |
    | 38 | IntrospecciÃ³n | Activa en desarrollo y apagada en producciÃ³n, con `introspection: config.nodeEnv !== 'production'` explÃ­cito en `src/graphql/servidor.ts`. `config.nodeEnv` sale de `NODE_ENV`. En producciÃ³n, `NODE_ENV` tiene que estar en `production`; sin esa variable la introspecciÃ³n queda activa. | Permite explorar el esquema en desarrollo, por ejemplo con Postman o curl. En producciÃ³n expondrÃ­a el mapa completo de la API (falla 25). |
    | 39 | `login` con alias en una operaciÃ³n (CA-10 de `sesion`) | `login` sigue siendo `Usuario!`. En una operaciÃ³n con varios `login` invÃ¡lidos con alias, se ejecuta solo el primero: su error corta los siguientes y `data` queda en `null`. Ese `login` suma un intento fallido. El bloqueo a los 5 intentos fallidos se mantiene. Se corrige CA-10 de la spec de `sesion` en ese sentido. | AsÃ­ lo ejecuta graphql-js con un campo de mutaciÃ³n no nulo (comprobado con graphql 16). Es lo mÃ¡s estricto: una operaciÃ³n nunca suma mÃ¡s de un intento fallido, y no hace falta cambiar el esquema, que es la fuente de verdad (falla 26). |
    | 40 | Cookie mal codificada en el login (dec. 32) | `crearSesion` borra la sesiÃ³n anterior dentro de un `try/catch` que ignora solo `URIError`, el error de `leerCookies` ante una cookie mal codificada (por ejemplo `x=%`). Cualquier otro error se vuelve a lanzar. Quedan dos huecos: si la peticiÃ³n trae una cookie mal codificada junto con `sid`, en cualquier orden, la sesiÃ³n anterior no se borra y sigue activa hasta que vence (30 minutos); y con una cookie asÃ­, toda ruta que lea la sesiÃ³n responde 500: `GET /api/auth/yo`, `GET /api/auth/csrf-token`, GraphQL (`src/graphql/contexto.ts`) y las rutas REST que la leen a travÃ©s de `src/middleware/auth.ts` o `src/middleware/csrf.ts`. La correcciÃ³n de `leerCookies` queda pendiente, a definir por el grupo. | Sin el `try/catch`, la dec. 32 harÃ­a que el login por REST pasara de 200 a 500 con una cookie mal codificada, que puede ser ajena a la app. Los dos huecos salen de `leerCookies`, que es anterior a este change: corregirla cambia la lectura de cookies de toda la API y necesita su propio criterio en la spec y su test. |
    | 41 | Borrado de reseÃ±as por REST | `DELETE /api/comentarios/:id` exige sesiÃ³n y rol ADMIN: 401 sin sesiÃ³n y 403 con otro rol. Leer y publicar por `/api/comentarios` no cambian hasta que el sitio use GraphQL; ahÃ­ se retira la ruta. | Por GraphQL solo ADMIN puede borrar, pero el REST dejaba borrar sin sesiÃ³n (falla 18). Ni el sitio ni el panel usan el DELETE. Publicar queda abierto porque el formulario actual lo necesita: se acepta ese riesgo hasta la migraciÃ³n. |
    | 42 | Conteo y guardado del texto de reseÃ±a (dec. 24) | En `crearResena`, el texto tiene que tener al menos un carÃ¡cter que no sea espacio y como mÃ¡ximo 500 en total, contando todo lo enviado, tambiÃ©n los espacios de los extremos. Se cuenta en puntos de cÃ³digo Unicode y se guarda tal cual, sin recortar. El carÃ¡cter nulo (U+0000) se rechaza. En todos los casos, `BAD_USER_INPUT`. Rige para GraphQL. | La dec. 24 no dice cÃ³mo contar ni quÃ© guardar. Contar todo evita que el relleno con espacios saltee el lÃ­mite (VUL-11) y coincide con `frontend-resenas`, que valida el valor completo. PostgreSQL no puede guardar el carÃ¡cter nulo: sin este control, un dato del cliente terminarÃ­a en `INTERNAL_SERVER_ERROR`. |
    | 43 | Lista blanca de `probarConexion` | Solo se permite `proveedor.origen.com` y `127.0.0.1`, con comparaciÃ³n exacta. Otro valor: `BAD_USER_INPUT`, sin ejecutar nada. El ping tiene un tiempo mÃ¡ximo de 10 segundos; si lo supera, se corta y el motivo va en `error` de `ResultadoPing`. Rige para GraphQL. | La consigna pide lista blanca (falla 20), y el REST solo valida el formato. `proveedor.origen.com` es el ejemplo del panel; `127.0.0.1` permite probar sin salir a la red. `db` y `app` quedan afuera porque exponen la red interna. |
    | 44 | Sesiones al cambiar un rol | Un `cambiarRol` aceptado cierra todas las sesiones del usuario afectado, tambiÃ©n si el rol pedido es el que ya tenÃ­a. Mientras exista el REST, `PUT /api/admin/usuarios/:id` cierra todas las sesiones del usuario afectado si se acepta y el rol guardado cambia de verdad; si el rol pedido es el actual, ese campo no cierra sesiones. Un rechazo no cierra ninguna. | El rol se lee de la sesiÃ³n. Sin esto, quien pierde ADMIN lo conserva hasta que la sesiÃ³n vence, a los 30 minutos (fallas 18 y 19). En el REST no se cierran con el mismo rol para no sacar a nadie cuando el panel manda un rol que ya estaba guardado, por ejemplo con la tabla desactualizada. |
    | 45 | Hash de la contraseÃ±a en el REST | `GET /api/admin/usuarios`, `PUT /api/admin/usuarios/:id` y `POST /api/admin/cambiar-contrasena` dejan de devolver `password`. Las rutas se mantienen. | El hash no tiene que salir del servidor (falla 11). El panel no usa ese campo. |
    | 46 | PerÃ­odo y cancelados en `reportePorOrigen` | `desde` y `hasta` son fechas `AAAA-MM-DD`, en hora de Argentina y con los dos dÃ­as incluidos. Los pedidos cancelados suman. | La dec. 10 no fija el formato ni la zona, y la base guarda en UTC. Sumar los cancelados mantiene los nÃºmeros del REST. |
    | 47 | Cookies mal codificadas | `leerCookies` ignora solo la cookie que no se puede decodificar (`URIError`) y sigue leyendo las demÃ¡s; cualquier otro error se vuelve a lanzar. Una `sid` mal codificada equivale a no tener sesiÃ³n. Se quita el `try/catch` de `crearSesion`. Rige para GraphQL y REST. | Cierra los dos huecos de la dec. 40. Una cookie ajena a la app no tiene que impedir iniciar o cerrar sesiÃ³n, ni dejar activa la sesiÃ³n anterior (dec. 32). |
    | 48 | Falla 21: diagnÃ³stico | Se mantiene `/api/_diagnostico` sin cambios (no se toca `debug.routes.ts`). Lo cubren dos tests de `tests/seguridad.test.ts`. Sin sesiÃ³n, el endpoint no expone ningÃºn secreto (`el endpoint de diagnÃ³stico NO expone secretos`). Con sesiÃ³n ADMIN responde 200 con una lista cerrada de campos (`mensaje`, `version` y `sistema`, con las claves `node`, `plataforma`, `arquitectura`, `memoria`, `uptime` y `pid`) y sin el nombre ni el valor de las variables de `.env.example` (`el diagnÃ³stico NO expone secretos a un ADMIN`). Se mantiene mientras exista el REST; al retirarlo se quita, salvo que el grupo decida otra cosa. | OpciÃ³n A: el TP4 ya lo protegÃ­a con el control de rol y no hace falta reescribir la ruta. El hueco que tenÃ­a esta decisiÃ³n (faltaba probar quÃ© ve un ADMIN) se cerrÃ³ con el test de `6f80cec`. La lista cerrada hace fallar el test si la respuesta suma un campo, como un `env`. |
    | 49 | LÃ­mites de profundidad y costo | Profundidad mÃ¡xima 6 por operaciÃ³n, con `BAD_USER_INPUT`. Costo mÃ¡ximo 1000, con `TOO_MANY_REQUESTS` (HTTP 429) y el mensaje fijo "La consulta supera el costo permitido.", que se suma a los de la dec. 30. Cada campo cuesta 1, y una lista con `limit` cuesta 1 + `limit` Ã— el costo de sus campos (50 si se omite). La introspecciÃ³n no cuenta para ninguno de los dos. Se implementa en el change `limites-consulta`, sin dependencias nuevas. | Fallas 27 y 28. La consigna fija 6 para la profundidad y no fija un nÃºmero para el costo. Con 100 se rechazaban la barra y tres listados del panel; con 1000 pasan (la barra cuesta 802) y se rechaza un listado de pedidos dentro de otro con los `limit` por defecto (2601). "Demasiados intentos. ProbÃ¡ mÃ¡s tarde." serÃ­a engaÃ±oso, porque reintentar la misma consulta no sirve. |
    | 50 | Orden de los pedidos en `Query.pedidos` | Solo `Query.pedidos` admite el argumento opcional `orden` del enum `OrdenPedido` (`ASC` o `DESC`). Si se omite o se envÃ­a `null`, se usa `DESC`. Se filtra, se ordena por ID numÃ©rico y luego se aplica `limit`. La direcciÃ³n en SQL se elige entre dos valores fijos permitidos (`ASC` y `DESC`), sin interpolar directamente entradas del usuario. `Mesa.pedidos` conserva sus argumentos y el orden descendente. La barra usa `ASC` y `limit: 50` en los alias para `PENDIENTE` y `EN_PREPARACION`. Al alcanzar 50 en una columna, avisa que podrÃ­a haber mÃ¡s pedidos en ese estado. El objetivo de hasta cuatro consultas SQL del grafo por operaciÃ³n `ConsultarBarra` queda pendiente de mediciÃ³n con DataLoader. | El valor predeterminado conserva el comportamiento del panel y de las consultas existentes. Ordenar antes de limitar permite a la barra priorizar los pedidos de menor ID que quedarÃ­an fuera al seleccionar los 50 mÃ¡s recientes de cada estado, sin agregar paginaciÃ³n ni cambiar los lÃ­mites de las dec. 9 y 49. |
    | 51 | VersiÃ³n mÃ­nima de Node | Elevar `engines.node` de `^22.12.0` a `^22.22.2`. Se mantiene Node 22 y la imagen `node:22-alpine`. Se comprobarÃ¡ el runtime efectivo en Docker. | Las dependencias transitivas de GraphQL Code Generator requieren versiones superiores a Node 22.12. AdemÃ¡s, npm 12.2.0 requiere Node 22.22.2 dentro de la rama 22. Cambio autorizado por el equipo. |
    | 52 | Seguridad de las dependencias de GraphQL Code Generator | Mantener Codegen CLI 7.4.6, TypeScript 6.1.2 y TypeScript Resolvers 6.1.1. Evaluar un override especÃ­fico de `minimatch` 11.0.15 para `graphql-config` 5.1.8. Su aceptaciÃ³n queda condicionada a la compatibilidad funcional y la auditorÃ­a posterior. | La instalaciÃ³n inicial introdujo los avisos GHSA-g3hv-75wg-m249 y GHSA-c859-jr93-m5j4. Se evita ejecutar npm audit fix --force y modificar dependencias fuera del alcance aprobado. Propuesta autorizada por el equipo. |
    | 53 | Reglas comunes de los reportes | Rigen para `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio`. `desde` y `hasta` siguen la dec. 46: fechas `AAAA-MM-DD`, en hora de Argentina y con los dos dÃ­as incluidos. Los pedidos cancelados suman. Los importes se redondean al entero mÃ¡s cercano, y `ticketPromedio` es 0 si no hay pedidos. Si `masVendido` tiene un empate, devuelve el producto de menor id. `cantidadVendidaPorTipo` no incluye los tipos sin ventas y ordena por unidades, de mayor a menor; si empatan, por tipo. | La dec. 27 agrega los filtros, pero no fija estas reglas, y la dec. 46 rige solo para `reportePorOrigen`. AsÃ­ los cinco reportes cuentan los mismos pedidos y coinciden con el REST. Sin el desempate, el mÃ¡s vendido podÃ­a cambiar entre consultas iguales. |
    | 54 | ContraseÃ±as y ediciÃ³n de usuarios | Rigen para `cambiarMiContrasena` y `actualizarUsuario` y, mientras exista el REST, para `POST /api/admin/cambiar-contrasena` y `PUT /api/admin/usuarios/:id`, porque van en el service. Una contraseÃ±a nueva tiene de 8 a 72 bytes en UTF-8, al menos una letra y un dÃ­gito, y no puede ser igual al usuario, sin distinguir mayÃºsculas, ni a la contraseÃ±a actual, que se compara con el hash guardado. Si no cumple: `BAD_USER_INPUT` con el mensaje fijo de la dec. 30. Cambiar la propia contraseÃ±a cierra todas las sesiones del usuario, incluida la actual: la respuesta llega igual y la siguiente peticiÃ³n ya no tiene sesiÃ³n. `actualizarUsuario` cierra las sesiones del usuario afectado si cambia `usuario`, `nombre` o la contraseÃ±a, y se permite sobre el propio ADMIN con la misma regla. `input` vacÃ­o, `usuario` vacÃ­o o `null` y `usuario` repetido: `BAD_USER_INPUT`. Un `nombre` vacÃ­o o `null` se guarda como `null`. `cambiarMiContrasena` no pide la contraseÃ±a actual. | bcrypt usa solo los primeros 72 bytes: contar caracteres dejarÃ­a pasar contraseÃ±as que se recortan sin aviso. La sesiÃ³n guarda una copia del usuario y del nombre, igual que del rol (dec. 44), y una contraseÃ±a cambiada tiene que dejar afuera a quien conocÃ­a la anterior. Pedir la contraseÃ±a actual exige cambiar el esquema y queda pendiente de una spec aprobada. |
    | 55 | Datos de producto | Rigen para `crearProducto` y `actualizarProducto` y, mientras exista el REST, para `POST` y `PUT /api/admin/productos`, porque van en el service. El `nombre` se recorta con los espacios de los extremos antes de validar y se guarda recortado. No puede quedar vacÃ­o ni ser igual al de otro producto sin distinguir mayÃºsculas (`lower(nombre) = lower($1)`, sin contar el propio producto al actualizar). `precioBase` es un entero de 1 a 99.999.999 y `precioPorGramo`, un entero de 0 a 99.999.999. `gramosCafe` es un entero de 0 a 2.147.483.647 o `null`. `variedad` es `Brasil`, `Colombia`, `EtiopÃ­a` o `null`. En el REST, `tipo` es `espresso`, `filtrado` o `pasteleria`. Un nombre repetido responde 409 en el REST y `BAD_USER_INPUT` por GraphQL. Cualquier otro rechazo responde 400 en el REST y `BAD_USER_INPUT` por GraphQL. NingÃºn rechazo cambia datos. La baja sigue siendo lÃ³gica (`activo = false`). | Las columnas de precio son `NUMERIC(10, 2)` y `gramos` es `INTEGER`, y el esquema los expone como `Int`. Un decimal, un valor fuera de rango, o un tipo o una variedad desconocidos terminarÃ­a en `INTERNAL_SERVER_ERROR`. La pastelerÃ­a usa `precioPorGramo` 0. Recortar y comparar sin distinguir mayÃºsculas evita nombres que solo difieren en espacios o mayÃºsculas. El 409 conserva la respuesta que el REST ya daba para un nombre repetido. |
    | 56 | Base aislada, reset y seed para testing | Se utilizarÃ¡ una base PostgreSQL exclusiva de testing, con un usuario dedicado sin privilegios sobre las bases de desarrollo y producciÃ³n. Las mutaciones `resetear` y `sembrar` se definirÃ¡n en una extensiÃ³n del SDL disponible exclusivamente con `NODE_ENV=test`, sin modificar el esquema de producciÃ³n. Antes de ejecutar operaciones de escritura de reset o seed se comprobarÃ¡n explÃ­citamente la configuraciÃ³n y la identidad efectiva de la base y del usuario conectado. El reset limpiarÃ¡ los datos y las sesiones de prueba; el seed cargarÃ¡ datos reproducibles. El entorno de testing no deberÃ¡ exponerse pÃºblicamente. Se mantendrÃ¡ el aislamiento de Vitest y la compatibilidad con PostgreSQL local y Docker. | La consigna exige reset y seed antes de cada recorrido E2E y que las mutaciones no existan en producciÃ³n. El aislamiento evita modificar accidentalmente datos reales y permite ejecutar pruebas reproducibles sin depender de la base de desarrollo. |

    ## Notas para el README (Lo voy a agregar al readme cuando lo dejemos mas preparado)

    - La consigna menciona el stock del panel, pero el TP4 no tiene esa columna. Se decidiÃ³ no agregarla.
    - `probarConexion` devuelve `ResultadoPing` en lugar de `Boolean!`, para que el panel siga mostrando la salida del comando.
    - El panel de administraciÃ³n conserva sus funciones. Las operaciones que no estÃ¡n en la consigna exigen rol ADMIN.
    - `reportes` no tenÃ­a control de rol en el TP4. Ahora lo tiene: es una correcciÃ³n nueva.
    - Las colecciones tienen `limit` con mÃ¡ximo 100 (falla 28).
    - Los estados de pedido se traducen entre la base (en minÃºsculas y espaÃ±ol) y el enum de GraphQL.
    ✓ • 297ms

## Activity

    $ rg --files openspec | rg '(reserva-exclusiva-testing|correccion-limpieza-pedidos-test|adopcion-reserva-limpieza-pedidos)'; Get-Content scripts/testing/participante-pedidos.ts; Get-Content docs/sesiones/ailen-tdd-adopcion-reserva-pedidos-operativa.md
    openspec\changes\reserva-exclusiva-testing\tasks.md
    openspec\changes\reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md
    openspec\changes\reserva-exclusiva-testing\proposal.md
    openspec\changes\reserva-exclusiva-testing\design.md
    openspec\changes\correccion-limpieza-pedidos-test\tasks.md
    openspec\changes\correccion-limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md
    openspec\changes\correccion-limpieza-pedidos-test\proposal.md
    openspec\changes\correccion-limpieza-pedidos-test\design.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\tasks.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\design.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\specs\limpieza-pedidos-test\spec.md
    openspec\changes\adopcion-reserva-limpieza-pedidos\proposal.md
    import { resolve } from 'node:path';
    import { run } from 'node:test';
    import { finished } from 'node:stream/promises';
    import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    import { arrancarPedidosReservados } from '../../tests/adopcion-reserva-pedidos';
    import type { CanalParticipante, EntradaParticipante } from './bootstrap-reserva';

    const archivo = resolve(__dirname, '../../tests/pedidos.test.ts');
    const esperados = [
      { nombre: 'CA-19: REST acepta 100 unidades y calcula el total', nivel: 1 },
      { nombre: 'CA-20: REST exige mesa y cliente sin guardar pedidos incompletos', nivel: 1 },
      { nombre: 'sin mesa', nivel: 2 },
      { nombre: 'sin cliente', nivel: 2 },
    ] as const;

    // Entrada del participante para un supervisor que ya acreditÃ³ el destino.
    // NingÃºn perfil operativo registra esta entrada.
    export function ejecutarParticipantePedidos(
      entrada: EntradaParticipante,
      canal: CanalParticipante,
      instalacion: Omit<InstalacionProveedorReservado, 'proposito'>,
    ) {
      return arrancarPedidosReservados(entrada, canal, instalacion, async () => {
        const errores: unknown[] = [];
        const pendientes = new Set(esperados);
        // Comparte el proceso que instalÃ³ el proveedor. El grupo histÃ³rico se
        // omite al registrar la suite, antes de que Node pueda ejecutar sus hooks.
        const signal = AbortSignal.any([canal.desconexion, instalacion.puertos.sesion.perdida]);
        const eventos = run({ files: [archivo], isolation: 'none', concurrency: 1, signal });
        eventos.on('test:fail', ({ details }) => { errores.push(details.error); });
        eventos.on('test:pass', ({ details, name, nesting, skip, todo }) => {
          if (details.type === 'suite') return;
          const esperado = esperados.find(({ nombre, nivel }) => name === nombre && nesting === nivel);
          if (!esperado || skip || todo || !pendientes.delete(esperado)) {
            errores.push(new Error('Se observÃ³ un caso no autorizado o incompleto en la selecciÃ³n de pedidos.'));
          }
        });
        const fin = finished(eventos, { cleanup: true });
        eventos.resume();
        await fin;
        if (pendientes.size) errores.push(new Error('La selecciÃ³n reservada de pedidos no ejecutÃ³ todos sus casos.'));
        if (errores.length) throw new AggregateError(errores, 'FallÃ³ la selecciÃ³n reservada de pedidos.');
      });
    }
    # Codex conversation

    ## User

    Continuar en la rama `feat/correccion-limpieza-pedidos-test-impl`, HEAD `526955a`.

    Leer AGENTS.md y respetar estrictamente las especificaciones aprobadas:
    - reserva-exclusiva-testing
    - correccion-limpieza-pedidos-test
    - adopcion-reserva-limpieza-pedidos

    La infraestructura de reserva exclusiva ya fue validada mediante un piloto real exitoso en Docker. La adopciÃ³n aislada de limpieza de pedidos cuenta con 177 pruebas aprobadas. No repetir implementaciones ni verificaciones histÃ³ricas innecesariamente.

    Completar Ãºnicamente los pendientes indispensables:

    1. Conectar el transporte PostgreSQL efectivo con el contrato existente RechazoSqlConfirmado. No inferir una transacciÃ³n abortada Ãºnicamente mediante SQLSTATE. Preservar la incertidumbre cuando no exista evidencia suficiente y permitir la reversiÃ³n exclusivamente sobre la misma conexiÃ³n acreditada.

    2. Conectar arrancarPedidosReservados con el mecanismo operativo de reserva existente, respetando la selecciÃ³n exclusiva de CA-19 y CA-20 de tests/pedidos.test.ts.

    3. Garantizar que los casos histÃ³ricos y sus hooks, especialmente prepararBase(), no se ejecuten durante esa selecciÃ³n. Preservar sus comportamientos, datos y aserciones originales.

    4. Verificar que el perfil aprobado del piloto de catÃ¡logo conserve sus restricciones. No ampliar su autorizaciÃ³n operativa ni habilitar nuevas selecciones reales sin aprobaciÃ³n humana.

    Trabajar mediante ciclos RED/GREEN focalizados, utilizando dobles aislados y sin acceso a PostgreSQL, Docker, red ni servicios reales.

    Registrar el RED autÃ©ntico antes de implementar GREEN, mediante commit separado. No fabricar fallos ni modificar aserciones para obtener resultados favorables.

    Restricciones:
    - No modificar cÃ³digo de producciÃ³n, SDL, helpers compartidos ni pruebas de seguridad de Fabricio.
    - No modificar runners generales ni selecciones aprobadas sin autorizaciÃ³n.
    - No incorporar dependencias ni refactorizaciones innecesarias.
    - No ejecutar reset, seed, npm test integral ni baterÃ­as reales.
    - No hacer push ni abrir PR.
    - No marcar tareas operativas como completadas sin evidencia real.
    - No incorporar archivos sin seguimiento ajenos a esta implementaciÃ³n.

    Si alguna parte requiere ampliar el alcance aprobado, detenerse e indicar exactamente quÃ© decisiÃ³n humana falta.

    Ejecutar Ãºnicamente las regresiones aisladas pertinentes, typecheck y git diff --check.

    Informar de manera concisa los archivos modificados, commits, resultados RED/GREEN, limitaciones y pendientes reales para habilitar la infraestructura que necesita el integrante C.

    Priorizar el consumo mÃ­nimo de tokens. No realizar una auditorÃ­a general del repositorio.

    ## Assistant

    Voy a usar `openspec-apply-change` para revisar el alcance aprobado, registrar el RED y verificar el GREEN con dobles aislados.

    ## Activity

        $ git status --short --branch; git log -1 --oneline; Get-Content AGENTS.md, decisiones.md
        ## feat/correccion-limpieza-pedidos-test-impl...origin/dev [ahead 83]
        ?? .agents/
        ?? .vscode/
        ?? docs/sesiones/ailen-playwright-e2e-ca6-arbol-chat.md
        ?? docs/sesiones/ailen-playwright-e2e-lectura-chat.md
        ?? docs/sesiones/ailen-playwright-e2e-recorridos-chat.md
        ?? docs/sesiones/ailen-spec-base-testing.md
        ?? docs/sesiones/ailen-spec-correccion-limpieza-pedidos-test.md
        ?? docs/sesiones/ailen-spec-fixtures-usuario-uuid-externo.md
        ?? docs/sesiones/ailen-spec-migracion-tests-funcionales-tp4.md
        ?? docs/sesiones/ailen-spec-playwright-e2e.md
        ?? docs/sesiones/ailen-spec-reserva-exclusiva-testing.md
        ?? docs/sesiones/ailen-tdd-base-testing-aislamiento-verde.md
        ?? docs/sesiones/ailen-tdd-base-testing-integracion-rojo.md
        ?? docs/sesiones/ailen-tdd-base-testing-integracion-verde.md
        ?? docs/sesiones/ailen-tdd-base-testing-reset-seed-rojo.md
        ?? docs/sesiones/ailen-tdd-base-testing-reset-seed-verde.md
        ?? docs/sesiones/ailen-tdd-base-testing-revision-aislamiento.md
        ?? docs/sesiones/ailen-tdd-infra-testing-ca9-ca10.md
        ?? docs/sesiones/ailen-tdd-infra-testing.md
        ?? docs/sesiones/ailen-tdd-playwright-e2e-infra-rojo.md
        ?? docs/sesiones/ailen-tdd-playwright-e2e-infra-verde.md
        ?? docs/sesiones/ailen-tdd-playwright-e2e-integracion-verde-chat.md
        ?? docs/sesiones/ailen-tdd-seguridad-base-testing.md
        ?? docs/sesiones/ailen-tdd-testing-fixtures-exclusivas-chat.md
        526955a Merge remote-tracking branch 'origin/dev' into feat/correccion-limpieza-pedidos-test-impl
        # AGENTS.md

        ## Proyecto
        API GraphQL de CafeterÃƒÂ­a Origen (TP final de ProgramaciÃƒÂ³n IV). Reemplaza la API REST del TP4 y mantiene sus correcciones de seguridad. El front (`public/`) tiene que seguir funcionando igual.

        ## Antes de empezar
        - Leer `decisiones.md`. Las decisiones ahÃƒÂ­ son obligatorias. Si una tarea las contradice, no implementar: avisar y pedir confirmaciÃƒÂ³n.
        - El esquema `src/graphql/schema.graphql` es la fuente de verdad. No cambiarlo sin una spec aprobada.

        ## Stack
        - Node 22, TypeScript con `"strict": true`.
        - Apollo Server 4 (`@apollo/server`) montado sobre Express con `expressMiddleware`, y `graphql` 16.
        - Zod para validar la entrada dentro de los resolvers de mutaciÃƒÂ³n.
        - DataLoader para evitar N+1. Los loaders se crean por request.
        - GraphQL Code Generator: los tipos salen del esquema.

        ## Comandos
        - `docker compose exec app npm test`: funcionales. Tienen que quedar en verde.
        - `docker compose exec app npm run test:seguridad`: baterÃƒÂ­a de seguridad.
        - `docker compose exec app npm run check:security`: checklist. Tiene que terminar en Ã¢Å“â€.

        ## Flujo obligatorio (SDD Ã¢â€ â€™ TDD)
        1. La especificaciÃƒÂ³n estÃƒÂ¡ en `openspec/changes/<cambio>/`, con criterios CA-N en formato GIVEN / WHEN / THEN. No implementar sin spec aprobada.
        2. Cada criterio es un test. El nombre del test cita el criterio, por ejemplo `CA-3: rechaza cantidad 0 con BAD_USER_INPUT`.
        3. Commits en este orden: `spec: <funcionalidad>`, `test: <funcionalidad> (rojo)`, `feat: <funcionalidad> (verde)`, y `refactor:` si hace falta.

        ## Reglas de cÃƒÂ³digo
        - Sin `any`, tampoco en los resolvers.
        - Resolvers delgados: validan, controlan el rol y llaman a `services/`. La lÃƒÂ³gica de negocio no va en los resolvers.
        - Todo error esperado lleva `extensions.code`: `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS`, `INTERNAL_SERVER_ERROR`. Un error esperado nunca es `INTERNAL_SERVER_ERROR`. Mensajes en castellano.
        - SQL siempre parametrizado. Nunca concatenar valores del usuario.
        - El control de rol va en cada resolver sensible, no solo en la query raÃƒÂ­z ni en el front.
        - Nunca mostrar stack traces ni SQL al cliente.

        ## Reglas para el agente
        - Nunca modificar un test para que pase. Si un test estÃƒÂ¡ mal, corregir primero la spec, en un commit propio.
        - No agregar dependencias fuera del stack sin preguntar.
        - No escribir contraseÃƒÂ±as, claves ni URLs de base de datos en el cÃƒÂ³digo. Usar variables de entorno.
        - Correr `npm test` antes de dar una tarea por terminada.
        - Si una tarea toca validaciÃƒÂ³n, permisos o errores, indicarlo en el resumen para revisiÃƒÂ³n.

        ## Alcance
        - No agregar funcionalidades fuera de la consigna y de `decisiones.md`.
        # Decisiones de diseÃƒÂ±o: API GraphQL de CafeterÃƒÂ­a Origen

        | # | Tema | DecisiÃƒÂ³n | Motivo |
        |---|---|---|---|
        | 1 | `Producto.stock` | Se quita del esquema y de los inputs. | El TP4 no tiene la columna ni el dato. |
        | 2 | `Pedido.cliente` | Se mantiene. `pedido(id)` lo devuelve solo a BARISTA, MOZO y ADMIN. | Columna `pedidos.cliente`. Corresponde a la falla 30. Es opcional segÃƒÂºn la decisiÃƒÂ³n 23. |
        | 3 | `Usuario.nombre` | Se agrega como `String` nullable. | Columna `usuarios.nombre`, de tipo `TEXT`. |
        | 4 | Reportes | `facturacion` devuelve `Facturacion`. `reportePorOrigen` devuelve una fila por producto (variedad, producto, unidades y facturado), igual que el REST. `masVendido` devuelve `ProductoMasVendido` o null. `ticketPromedio` devuelve un entero. | Respuestas actuales de `reportes.service.ts`. |
        | 5 | `rol` fuera de `ActualizarUsuarioInput` | El rol solo se cambia con `cambiarRol`. | Es la ÃƒÂºnica vÃƒÂ­a de escalada de privilegios (falla 19). |
        | 6 | `yo` sin sesiÃƒÂ³n | Devuelve `null`. | Lo pide la consigna. El REST responde 401. |
        | 7 | `cambiarRol` y `actualizarUsuario` | Conviven. El resolver de `actualizarUsuario` descarta el campo `rol`. | La consigna nombra `cambiarRol`. |
        | 8 | `probarConexion` | Devuelve `ResultadoPing` (`comando`, `salida`, `error`) en lugar de `Boolean!`. | Permite que el panel siga mostrando la salida. Es un desvÃƒÂ­o de la consigna pero esta justificado. |
        | 9 | LÃƒÂ­mite de colecciones | `limit` con valor por defecto 50 y mÃƒÂ¡ximo 100 en `productos`, `pedidos`, `resenas` y `Mesa.pedidos`. | Falla 28. |
        | 10 | Filtro por fecha en reportes | `desde` y `hasta` filtran por `pedidos.creado_en`. | La columna existe (`TIMESTAMPTZ`). |
        | 11 | Valores de `TipoProducto` | `EXPRESO` se mapea a `espresso`, `FILTRADO` a `filtrado` y `PASTELERIA` a `pasteleria`. | Valores guardados en `01-esquema.sql` y `catalogo.ts`. |
        | 12 | Mesas | No hay tabla de mesas. `Mesa` tiene `numero: Int!` y `pedidos`, sin `id`. `mesaId` se guarda como texto. | `pedidos.mesa` es de tipo `TEXT`. |
        | 13 | Control de rol en reportes | Todos los reportes exigen rol ADMIN. | La ruta no tiene middleware. Es una correcciÃƒÂ³n nueva. |
        | 14 | Estados de pedido | Se mapean en el resolver: PENDIENTE a `abierto`, EN_PREPARACION a `preparando`, LISTO a `listo`, ENTREGADO a `entregado` y CANCELADO a `cancelado`. Las transiciones vÃƒÂ¡lidas se controlan en el service. Se agrega "cancelado" al front. | La base y el front usan minÃƒÂºsculas en espaÃƒÂ±ol. |
        | 15 | Precios en los inputs de producto | Se agregan `precioBase`, `precioPorGramo`, `descripcion` y `activo` a `NuevoProductoInput` y `ActualizarProductoInput`. | El panel los envÃƒÂ­a. |
        | 16 | Login invÃƒÂ¡lido | CÃƒÂ³digo `UNAUTHENTICATED` y mensaje genÃƒÂ©rico, igual para usuario inexistente y contraseÃƒÂ±a incorrecta. | Falla 17. |
        | 17 | ObtenciÃƒÂ³n del token CSRF mediante GraphQL | `Query.csrfToken: String` devuelve el token CSRF existente de la sesiÃƒÂ³n identificada por la peticiÃƒÂ³n o `null` cuando no existe una sesiÃƒÂ³n vÃƒÂ¡lida. La consulta no genera ni renueva tokens. `GET /api/auth/csrf-token` se conserva ÃƒÂºnicamente durante la transiciÃƒÂ³n y se retira al completar la migraciÃƒÂ³n de sus consumidores. Las operaciones REST que permanezcan autorizadas conservan sus controles de origen, sesiÃƒÂ³n, rol y validaciÃƒÂ³n CSRF segÃƒÂºn corresponda. La subida mediante `POST /api/admin/imagenes` exige sesiÃƒÂ³n ADMIN y el token correspondiente en `X-CSRF-Token`. GraphQL mantiene la protecciÃƒÂ³n `csrfPrevention` de Apollo. | Cumplir la migraciÃƒÂ³n de operaciones REST a GraphQL preservando las correcciones de seguridad del TP4 y la protecciÃƒÂ³n de la subida de imÃƒÂ¡genes. |
        | 18 | Mesas vÃƒÂ¡lidas | NÃƒÂºmero entero entre 1 y 20, como constante. Si estÃƒÂ¡ fuera de rango, `BAD_USER_INPUT`. | No hay tabla de mesas. |
        | 19 | Filtro `precioMax` | Se calcula como `COALESCE(gramos,0) * precio_por_gramo + precio_base`. | Es la fÃƒÂ³rmula de `calcularPrecio` en `catalogo.ts`. |
        | 20 | `Variedad.descripcion` | Se toma de `NOTAS_ORIGEN` en `catalogo.ts`. | Constante en el cÃƒÂ³digo. |
        | 21 | Autor de las reseÃƒÂ±as | Sale de la sesiÃƒÂ³n: el nombre del usuario, o su username si no tiene nombre. | La consigna exige sesiÃƒÂ³n. El REST lo toma del body. |
        | 22 | Cantidad por ÃƒÂ­tem | Entero entre 1 y 20. | Lo pide la consigna. El service actual permite hasta 100 y debe cambiar. |
        | 23 | Mesa y cliente opcionales en `crearPedido` | `mesaId` y `cliente` son opcionales. Sin mesa, el pedido es para retirar. | Lo pide la consigna y su ejemplo. El service actual exige ambos, asÃƒÂ­ que requiere cambios. |
        | 24 | Texto de reseÃƒÂ±a | Entre 1 y 500 caracteres. | Lo pide la consigna. El service actual acepta hasta 1000. |
        | 25 | `Producto.descripcion` | Se agrega como `String`. | La columna existe y el panel la usa. |
        | 26 | Cambio del propio rol | Nadie puede cambiarse su propio rol. El control va en el resolver de `cambiarRol` y, mientras exista el REST, en `PUT /api/admin/usuarios/:id`, que responde 403 si el cuerpo trae `rol` y el id es el de la sesiÃƒÂ³n, con cualquier valor de `rol` y aunque vengan otros campos. | Lo pide la consigna. Si el control estuviera solo en GraphQL, el REST permitirÃƒÂ­a saltearlo (falla 19). |
        | 27 | Filtros de fecha en todos los reportes | `desde` y hasta en `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio`. | ExtensiÃƒÂ³n para que todos los reportes sean consistentes. No la pide la consigna. |
        | 28 | Control de rol en `Mesa.pedidos` | Solo BARISTA, MOZO y ADMIN. Sin sesiÃƒÂ³n, `UNAUTHENTICATED`. Otro rol, `FORBIDDEN`. | Mismo criterio que la query `pedidos`. Evita que `pedido(id)` abra otras mesas por un camino anidado (falla 30). |
        | 29 | Cambio de contraseÃƒÂ±a propia | `cambiarMiContrasena` lo puede usar cualquier rol con sesiÃƒÂ³n, y cada uno cambia solo la suya. | Diferencia con el REST, donde estaba dentro del router de admin. Se anota en el README. |
        | 30 | Mensajes de error | Mensajes fijos en castellano por cÃƒÂ³digo, sin datos de la entrada. | Evita reflejar contenido del cliente (VUL-06) y describir el esquema. |
        | 31 | `formatError` | El `formatError` de `seguridad.ts` convierte `GRAPHQL_VALIDATION_FAILED` en `BAD_USER_INPUT`, y todo error sin cÃƒÂ³digo esperado en `INTERNAL_SERVER_ERROR`, sin stack trace ni SQL. | `GRAPHQL_VALIDATION_FAILED` no estÃƒÂ¡ en la lista de cÃƒÂ³digos de AGENTS.md, y su mensaje nombra campos del esquema. Cubre `rol` escrito en la query de `actualizarUsuario`. |
        | 32 | RegeneraciÃƒÂ³n de la sesiÃƒÂ³n en el login | Si `login` llega con una cookie `sid` de una sesiÃƒÂ³n anterior, esa sesiÃƒÂ³n se borra del servidor antes de crear la nueva. La cookie vieja deja de servir. | Evita la fijaciÃƒÂ³n de sesiÃƒÂ³n. Hoy `crearSesion` genera un id nuevo pero no borra la sesiÃƒÂ³n anterior. Lo pide la correcciÃƒÂ³n descrita en `src/middleware/sesion.ts`. |
        | 33 | Mensaje del login invÃƒÂ¡lido | `login` con usuario inexistente, contraseÃƒÂ±a incorrecta o payload de inyecciÃƒÂ³n SQL responde `UNAUTHENTICATED` con "NecesitÃƒÂ¡s iniciar sesiÃƒÂ³n." en los tres casos. El texto lo fija `formatError` (dec. 30), no el resolver. El sitio, el panel y la barra inician sesiÃƒÂ³n con el `login` de GraphQL (`sesion.js`), y el panel muestra "No pudimos iniciar sesiÃƒÂ³n: NecesitÃƒÂ¡s iniciar sesiÃƒÂ³n.". `POST /api/auth/login` se mantiene solo mientras algÃƒÂºn cliente lo use y se retira con la migraciÃƒÂ³n. Mientras exista, responde 401 con "Usuario o contraseÃƒÂ±a incorrectos." en los mismos tres casos. | Cumple la dec. 16: cada camino responde con el mismo cÃƒÂ³digo y el mismo mensaje en todos los casos, sin enumeraciÃƒÂ³n de usuarios (falla 17). Usar un mensaje distinto para el login contradirÃƒÂ­a la dec. 30. |
        | 34 | `BAD_REQUEST` de Apollo | `formatError` convierte `BAD_REQUEST` en `BAD_USER_INPUT` con "Los datos enviados no son vÃƒÂ¡lidos.", igual que `GRAPHQL_VALIDATION_FAILED`. Cubre el rechazo de `csrfPrevention` (falla 8) y las mutaciones enviadas por GET. El cÃƒÂ³digo HTTP (400 o 405) no cambia. Se implementa en el change `servidor-graphql`. | `BAD_REQUEST` no estÃƒÂ¡ en la lista de cÃƒÂ³digos de AGENTS.md y es un error esperado, asÃƒÂ­ que no puede quedar como `INTERNAL_SERVER_ERROR` (dec. 31). Su mensaje en inglÃƒÂ©s describe cÃƒÂ³mo saltear la protecciÃƒÂ³n. Verificado con un experimento con `@apollo/server` 4.13.0 en Node 26: el rechazo por CSRF responde `BAD_REQUEST` y pasa por `formatError`. Hay que volver a probarlo en Node 22 al implementar `servidor-graphql`. |
        | 35 | Entrada vacÃƒÂ­a en el lÃƒÂ­mite de intentos de login | Un `login` de GraphQL con `usuario` o `contrasena` vacÃƒÂ­os (`BAD_USER_INPUT`) suma un intento fallido al contador compartido con el REST, igual que un login invÃƒÂ¡lido. | En el REST, `express-rate-limit` cuenta como fallida toda respuesta con estado 400 o mayor, incluida la entrada vacÃƒÂ­a (400). AsÃƒÂ­ los dos logins cuentan igual y la entrada vacÃƒÂ­a no se puede usar para tantear el endpoint sin sumar intentos. |
        | 36 | MÃƒÂ¡ximo de alias por operaciÃƒÂ³n | 5 alias por operaciÃƒÂ³n, con una regla de validaciÃƒÂ³n general en servidor-graphql. Una operaciÃƒÂ³n que lo supere se rechaza antes de ejecutarse con GRAPHQL_VALIDATION_FAILED (dec. 31 Ã¢â€ â€™ BAD_USER_INPUT). | Con el contador por intento, 5 alias agotan el lÃƒÂ­mite de intentos, y ninguna operaciÃƒÂ³n puede saltearlo (falla 26). NÃƒÂºmero no fijado por la consigna; tomado por el ÃƒÂ¡rea B sin confirmaciÃƒÂ³n del grupo. Cambiarlo es una constante. |
        | 37 | VersiÃƒÂ³n de `@apollo/server` | Se mantiene `@apollo/server` 4.13.0 (en fin de vida desde el 26/01/2026). Los avisos de `npm audit` se documentan como riesgo aceptado en el `design.md` de `servidor-graphql`. | Trabajo acadÃƒÂ©mico que corre en Docker local, sin exposiciÃƒÂ³n pÃƒÂºblica. Migrar a 5.x requiere cambiar la integraciÃƒÂ³n con Express (`@as-integrations/express4`) y revisar los tests y la verificaciÃƒÂ³n de CSRF (dec. 34), con 8 dÃƒÂ­as de margen. `mergeDeep` de `@graphql-tools/utils` (GHSA-7mx3-vvmw-hjmv) se ejecuta solo al construir el servidor, con los resolvers propios, no con datos del cliente. `uuid` queda como dependencia sin uso de la parte afectada: Apollo solo usa `v4()` sin buffer, y el aviso GHSA-w5hq-g745-h8pq afecta a `v3()`, `v5()` y `v6()` con buffer. |
        | 38 | IntrospecciÃƒÂ³n | Activa en desarrollo y apagada en producciÃƒÂ³n, con `introspection: config.nodeEnv !== 'production'` explÃƒÂ­cito en `src/graphql/servidor.ts`. `config.nodeEnv` sale de `NODE_ENV`. En producciÃƒÂ³n, `NODE_ENV` tiene que estar en `production`; sin esa variable la introspecciÃƒÂ³n queda activa. | Permite explorar el esquema en desarrollo, por ejemplo con Postman o curl. En producciÃƒÂ³n expondrÃƒÂ­a el mapa completo de la API (falla 25). |
        | 39 | `login` con alias en una operaciÃƒÂ³n (CA-10 de `sesion`) | `login` sigue siendo `Usuario!`. En una operaciÃƒÂ³n con varios `login` invÃƒÂ¡lidos con alias, se ejecuta solo el primero: su error corta los siguientes y `data` queda en `null`. Ese `login` suma un intento fallido. El bloqueo a los 5 intentos fallidos se mantiene. Se corrige CA-10 de la spec de `sesion` en ese sentido. | AsÃƒÂ­ lo ejecuta graphql-js con un campo de mutaciÃƒÂ³n no nulo (comprobado con graphql 16). Es lo mÃƒÂ¡s estricto: una operaciÃƒÂ³n nunca suma mÃƒÂ¡s de un intento fallido, y no hace falta cambiar el esquema, que es la fuente de verdad (falla 26). |
        | 40 | Cookie mal codificada en el login (dec. 32) | `crearSesion` borra la sesiÃƒÂ³n anterior dentro de un `try/catch` que ignora solo `URIError`, el error de `leerCookies` ante una cookie mal codificada (por ejemplo `x=%`). Cualquier otro error se vuelve a lanzar. Quedan dos huecos: si la peticiÃƒÂ³n trae una cookie mal codificada junto con `sid`, en cualquier orden, la sesiÃƒÂ³n anterior no se borra y sigue activa hasta que vence (30 minutos); y con una cookie asÃƒÂ­, toda ruta que lea la sesiÃƒÂ³n responde 500: `GET /api/auth/yo`, `GET /api/auth/csrf-token`, GraphQL (`src/graphql/contexto.ts`) y las rutas REST que la leen a travÃƒÂ©s de `src/middleware/auth.ts` o `src/middleware/csrf.ts`. La correcciÃƒÂ³n de `leerCookies` queda pendiente, a definir por el grupo. | Sin el `try/catch`, la dec. 32 harÃƒÂ­a que el login por REST pasara de 200 a 500 con una cookie mal codificada, que puede ser ajena a la app. Los dos huecos salen de `leerCookies`, que es anterior a este change: corregirla cambia la lectura de cookies de toda la API y necesita su propio criterio en la spec y su test. |
        | 41 | Borrado de reseÃƒÂ±as por REST | `DELETE /api/comentarios/:id` exige sesiÃƒÂ³n y rol ADMIN: 401 sin sesiÃƒÂ³n y 403 con otro rol. Leer y publicar por `/api/comentarios` no cambian hasta que el sitio use GraphQL; ahÃƒÂ­ se retira la ruta. | Por GraphQL solo ADMIN puede borrar, pero el REST dejaba borrar sin sesiÃƒÂ³n (falla 18). Ni el sitio ni el panel usan el DELETE. Publicar queda abierto porque el formulario actual lo necesita: se acepta ese riesgo hasta la migraciÃƒÂ³n. |
        | 42 | Conteo y guardado del texto de reseÃƒÂ±a (dec. 24) | En `crearResena`, el texto tiene que tener al menos un carÃƒÂ¡cter que no sea espacio y como mÃƒÂ¡ximo 500 en total, contando todo lo enviado, tambiÃƒÂ©n los espacios de los extremos. Se cuenta en puntos de cÃƒÂ³digo Unicode y se guarda tal cual, sin recortar. El carÃƒÂ¡cter nulo (U+0000) se rechaza. En todos los casos, `BAD_USER_INPUT`. Rige para GraphQL. | La dec. 24 no dice cÃƒÂ³mo contar ni quÃƒÂ© guardar. Contar todo evita que el relleno con espacios saltee el lÃƒÂ­mite (VUL-11) y coincide con `frontend-resenas`, que valida el valor completo. PostgreSQL no puede guardar el carÃƒÂ¡cter nulo: sin este control, un dato del cliente terminarÃƒÂ­a en `INTERNAL_SERVER_ERROR`. |
        | 43 | Lista blanca de `probarConexion` | Solo se permite `proveedor.origen.com` y `127.0.0.1`, con comparaciÃƒÂ³n exacta. Otro valor: `BAD_USER_INPUT`, sin ejecutar nada. El ping tiene un tiempo mÃƒÂ¡ximo de 10 segundos; si lo supera, se corta y el motivo va en `error` de `ResultadoPing`. Rige para GraphQL. | La consigna pide lista blanca (falla 20), y el REST solo valida el formato. `proveedor.origen.com` es el ejemplo del panel; `127.0.0.1` permite probar sin salir a la red. `db` y `app` quedan afuera porque exponen la red interna. |
        | 44 | Sesiones al cambiar un rol | Un `cambiarRol` aceptado cierra todas las sesiones del usuario afectado, tambiÃƒÂ©n si el rol pedido es el que ya tenÃƒÂ­a. Mientras exista el REST, `PUT /api/admin/usuarios/:id` cierra todas las sesiones del usuario afectado si se acepta y el rol guardado cambia de verdad; si el rol pedido es el actual, ese campo no cierra sesiones. Un rechazo no cierra ninguna. | El rol se lee de la sesiÃƒÂ³n. Sin esto, quien pierde ADMIN lo conserva hasta que la sesiÃƒÂ³n vence, a los 30 minutos (fallas 18 y 19). En el REST no se cierran con el mismo rol para no sacar a nadie cuando el panel manda un rol que ya estaba guardado, por ejemplo con la tabla desactualizada. |
        | 45 | Hash de la contraseÃƒÂ±a en el REST | `GET /api/admin/usuarios`, `PUT /api/admin/usuarios/:id` y `POST /api/admin/cambiar-contrasena` dejan de devolver `password`. Las rutas se mantienen. | El hash no tiene que salir del servidor (falla 11). El panel no usa ese campo. |
        | 46 | PerÃƒÂ­odo y cancelados en `reportePorOrigen` | `desde` y `hasta` son fechas `AAAA-MM-DD`, en hora de Argentina y con los dos dÃƒÂ­as incluidos. Los pedidos cancelados suman. | La dec. 10 no fija el formato ni la zona, y la base guarda en UTC. Sumar los cancelados mantiene los nÃƒÂºmeros del REST. |
        | 47 | Cookies mal codificadas | `leerCookies` ignora solo la cookie que no se puede decodificar (`URIError`) y sigue leyendo las demÃƒÂ¡s; cualquier otro error se vuelve a lanzar. Una `sid` mal codificada equivale a no tener sesiÃƒÂ³n. Se quita el `try/catch` de `crearSesion`. Rige para GraphQL y REST. | Cierra los dos huecos de la dec. 40. Una cookie ajena a la app no tiene que impedir iniciar o cerrar sesiÃƒÂ³n, ni dejar activa la sesiÃƒÂ³n anterior (dec. 32). |
        | 48 | Falla 21: diagnÃƒÂ³stico | Se mantiene `/api/_diagnostico` sin cambios (no se toca `debug.routes.ts`). Lo cubren dos tests de `tests/seguridad.test.ts`. Sin sesiÃƒÂ³n, el endpoint no expone ningÃƒÂºn secreto (`el endpoint de diagnÃƒÂ³stico NO expone secretos`). Con sesiÃƒÂ³n ADMIN responde 200 con una lista cerrada de campos (`mensaje`, `version` y `sistema`, con las claves `node`, `plataforma`, `arquitectura`, `memoria`, `uptime` y `pid`) y sin el nombre ni el valor de las variables de `.env.example` (`el diagnÃƒÂ³stico NO expone secretos a un ADMIN`). Se mantiene mientras exista el REST; al retirarlo se quita, salvo que el grupo decida otra cosa. | OpciÃƒÂ³n A: el TP4 ya lo protegÃƒÂ­a con el control de rol y no hace falta reescribir la ruta. El hueco que tenÃƒÂ­a esta decisiÃƒÂ³n (faltaba probar quÃƒÂ© ve un ADMIN) se cerrÃƒÂ³ con el test de `6f80cec`. La lista cerrada hace fallar el test si la respuesta suma un campo, como un `env`. |
        | 49 | LÃƒÂ­mites de profundidad y costo | Profundidad mÃƒÂ¡xima 6 por operaciÃƒÂ³n, con `BAD_USER_INPUT`. Costo mÃƒÂ¡ximo 1000, con `TOO_MANY_REQUESTS` (HTTP 429) y el mensaje fijo "La consulta supera el costo permitido.", que se suma a los de la dec. 30. Cada campo cuesta 1, y una lista con `limit` cuesta 1 + `limit` Ãƒâ€” el costo de sus campos (50 si se omite). La introspecciÃƒÂ³n no cuenta para ninguno de los dos. Se implementa en el change `limites-consulta`, sin dependencias nuevas. | Fallas 27 y 28. La consigna fija 6 para la profundidad y no fija un nÃƒÂºmero para el costo. Con 100 se rechazaban la barra y tres listados del panel; con 1000 pasan (la barra cuesta 802) y se rechaza un listado de pedidos dentro de otro con los `limit` por defecto (2601). "Demasiados intentos. ProbÃƒÂ¡ mÃƒÂ¡s tarde." serÃƒÂ­a engaÃƒÂ±oso, porque reintentar la misma consulta no sirve. |
        | 50 | Orden de los pedidos en `Query.pedidos` | Solo `Query.pedidos` admite el argumento opcional `orden` del enum `OrdenPedido` (`ASC` o `DESC`). Si se omite o se envÃƒÂ­a `null`, se usa `DESC`. Se filtra, se ordena por ID numÃƒÂ©rico y luego se aplica `limit`. La direcciÃƒÂ³n en SQL se elige entre dos valores fijos permitidos (`ASC` y `DESC`), sin interpolar directamente entradas del usuario. `Mesa.pedidos` conserva sus argumentos y el orden descendente. La barra usa `ASC` y `limit: 50` en los alias para `PENDIENTE` y `EN_PREPARACION`. Al alcanzar 50 en una columna, avisa que podrÃƒÂ­a haber mÃƒÂ¡s pedidos en ese estado. El objetivo de hasta cuatro consultas SQL del grafo por operaciÃƒÂ³n `ConsultarBarra` queda pendiente de mediciÃƒÂ³n con DataLoader. | El valor predeterminado conserva el comportamiento del panel y de las consultas existentes. Ordenar antes de limitar permite a la barra priorizar los pedidos de menor ID que quedarÃƒÂ­an fuera al seleccionar los 50 mÃƒÂ¡s recientes de cada estado, sin agregar paginaciÃƒÂ³n ni cambiar los lÃƒÂ­mites de las dec. 9 y 49. |
        | 51 | VersiÃƒÂ³n mÃƒÂ­nima de Node | Elevar `engines.node` de `^22.12.0` a `^22.22.2`. Se mantiene Node 22 y la imagen `node:22-alpine`. Se comprobarÃƒÂ¡ el runtime efectivo en Docker. | Las dependencias transitivas de GraphQL Code Generator requieren versiones superiores a Node 22.12. AdemÃƒÂ¡s, npm 12.2.0 requiere Node 22.22.2 dentro de la rama 22. Cambio autorizado por el equipo. |
        | 52 | Seguridad de las dependencias de GraphQL Code Generator | Mantener Codegen CLI 7.4.6, TypeScript 6.1.2 y TypeScript Resolvers 6.1.1. Evaluar un override especÃƒÂ­fico de `minimatch` 11.0.15 para `graphql-config` 5.1.8. Su aceptaciÃƒÂ³n queda condicionada a la compatibilidad funcional y la auditorÃƒÂ­a posterior. | La instalaciÃƒÂ³n inicial introdujo los avisos GHSA-g3hv-75wg-m249 y GHSA-c859-jr93-m5j4. Se evita ejecutar npm audit fix --force y modificar dependencias fuera del alcance aprobado. Propuesta autorizada por el equipo. |
        | 53 | Reglas comunes de los reportes | Rigen para `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio`. `desde` y `hasta` siguen la dec. 46: fechas `AAAA-MM-DD`, en hora de Argentina y con los dos dÃƒÂ­as incluidos. Los pedidos cancelados suman. Los importes se redondean al entero mÃƒÂ¡s cercano, y `ticketPromedio` es 0 si no hay pedidos. Si `masVendido` tiene un empate, devuelve el producto de menor id. `cantidadVendidaPorTipo` no incluye los tipos sin ventas y ordena por unidades, de mayor a menor; si empatan, por tipo. | La dec. 27 agrega los filtros, pero no fija estas reglas, y la dec. 46 rige solo para `reportePorOrigen`. AsÃƒÂ­ los cinco reportes cuentan los mismos pedidos y coinciden con el REST. Sin el desempate, el mÃƒÂ¡s vendido podÃƒÂ­a cambiar entre c
    ... command output truncated for persistence ...
            ^
            116|     expect.soft(retener).not.toHaveBeenCalled();
            117|   } else {

        âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯[5/6]âŽ¯

         FAIL  tests/vitest/reserva-transporte-postgres.vitest.test.ts > CA-9/CA-AD-2: estado E con ErrorResponse=true
        AssertionError: expected "vi.fn()" to not be called at all, but actually been called 1 times

        Received:

          1st vi.fn() call:

            Array [
              "escritura-incierta",
            ]


        Number of calls: 1

         â¯ tests/vitest/reserva-transporte-postgres.vitest.test.ts:116:30
            114|   if (revierte) {
            115|     expect.soft(errores).toEqual([error]);
            116|     expect.soft(retener).not.toHaveBeenCalled();
               |                              ^
            117|   } else {
            118|     expect.soft(errores[0]).toHaveProperty('cause', error);

        âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯âŽ¯[6/6]âŽ¯


         Test Files  2 failed (2)
              Tests  2 failed | 2 passed | 94 skipped (98)
           Start at  21:09:56
           Duration  1.34s (tests 54%, import 26%, transform 15%, setup 3%, worker 1%)

        âœ— (1) â€¢ 2.00s

    ## Activity

        $ git add -- tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts tests/vitest/reserva-transporte-postgres.vitest.test.ts
            if ($LASTEXITCODE -eq 0) { git commit -m 'test: cubrir transporte y selecciÃ³n reservada de pedidos (rojo)' -m 'RED aislado: ErrorResponse con ReadyForQuery E no permite ROLLBACK y el grupo histÃ³rico ejecuta prepararBase. Los dos escenarios sin evidencia suficiente pasan inicialmente.' }
        fatal: Unable to create 'D:/Programas/Programas/Programacion VI/trabajo-practico-4/.git/index.lock': Permission denied
        âœ— (1) â€¢ 25ms

    ## Activity

        $ git add -- tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts tests/vitest/reserva-transporte-postgres.vitest.test.ts
        warning: in the working copy of 'tests/vitest/reserva-transporte-postgres.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
        âœ“ â€¢ 559ms

    ## Activity

        $ git -c core.hooksPath=.git/hooks commit -m 'test: cubrir transporte y selecciÃ³n reservada de pedidos (rojo)' -m 'RED aislado: ErrorResponse con ReadyForQuery E no permite ROLLBACK y el grupo histÃ³rico ejecuta prepararBase. Los dos escenarios sin evidencia suficiente pasan inicialmente.'
        [feat/correccion-limpieza-pedidos-test-impl 37e450c] test: cubrir transporte y selecciÃ³n reservada de pedidos (rojo)
         2 files changed, 145 insertions(+), 4 deletions(-)
         create mode 100644 tests/vitest/reserva-transporte-postgres.vitest.test.ts
        âœ“ â€¢ 242ms

    ## Assistant

    El RED quedÃ³ registrado en `37e450c`. Los dobles reprodujeron dos fallos: faltaba `ROLLBACK` con confirmaciÃ³n del servidor y se ejecutaba `prepararBase()` en el recorrido reservado. Los dos escenarios sin evidencia suficiente ya pasaban.

    ## Activity

        $ $p=Get-Content node_modules/@types/pg/index.d.ts; $p[265..322]; rg -n 'class PoolClient|interface PoolClient|type TestEvent|TestPass' node_modules/@types/pg/index.d.ts node_modules/@types/node/test.d.ts; Get-Content -Encoding UTF8 scripts/testing/supervisor-piloto-docker.ts | Select-Object -First 22; Get-Content -Encoding UTF8 src/testing/reserva-exclusiva.ts | Select-Object -First 100
                callback: (err: Error, result: QueryArrayResult<R>) => void,
            ): void;
            query<R extends QueryResultRow = any, I = any[]>(
                queryTextOrConfig: string | QueryConfig<I>,
                callback: (err: Error, result: QueryResult<R>) => void,
            ): void;
            query<R extends QueryResultRow = any, I = any[]>(
                queryText: string,
                values: QueryConfigValues<I>,
                callback: (err: Error, result: QueryResult<R>) => void,
            ): void;
            // tslint:enable:no-unnecessary-generics

            copyFrom(queryText: string): stream.Writable;
            copyTo(queryText: string): stream.Readable;

            pauseDrain(): void;
            resumeDrain(): void;

            escapeIdentifier: typeof escapeIdentifier;
            escapeLiteral: typeof escapeLiteral;
            setTypeParser: typeof pgTypes.setTypeParser;
            getTypeParser: typeof pgTypes.getTypeParser;

            getTransactionStatus(): TransactionStatus;

            on<E extends "connect" | "drain" | "error" | "notice" | "notification" | "end">(
                event: E,
                listener: E extends "connect" | "drain" | "end" ? () => void
                    : E extends "error" ? (err: Error) => void
                    : E extends "notice" ? (notice: NoticeMessage) => void
                    : (message: Notification) => void,
            ): this;
        }

        export class Client extends ClientBase {
            user?: string | undefined;
            database?: string | undefined;
            port: number;
            host: string;
            password?: string | undefined;
            ssl: boolean;
            readonly pipeline: boolean;
            readonly connection: Connection;

            constructor(config?: string | ClientConfig);

            connect(): Promise<Client>;
            connect(callback: ((err: Error) => void) | ((err: null, c: Client) => void)): void;

            end(): Promise<void>;
            end(callback: (err: Error) => void): void;
        }

        export interface PoolClient extends Client {
            release(err?: Error | boolean): void;
        }

        node_modules/@types/pg/index.d.ts:320:export interface PoolClient extends Client {
        node_modules/@types/node/test.d.ts:400:            addListener(event: "test:pass", listener: (data: EventData.TestPass) => void): this;
        node_modules/@types/node/test.d.ts:414:            emit(event: "test:pass", data: EventData.TestPass): boolean;
        node_modules/@types/node/test.d.ts:428:            on(event: "test:pass", listener: (data: EventData.TestPass) => void): this;
        node_modules/@types/node/test.d.ts:442:            once(event: "test:pass", listener: (data: EventData.TestPass) => void): this;
        node_modules/@types/node/test.d.ts:456:            prependListener(event: "test:pass", listener: (data: EventData.TestPass) => void): this;
        node_modules/@types/node/test.d.ts:470:            prependOnceListener(event: "test:pass", listener: (data: EventData.TestPass) => void): this;
        node_modules/@types/node/test.d.ts:794:            interface TestPass extends LocationInfo {
        node_modules/@types/node/test.d.ts:2208:    type TestEvent =
        node_modules/@types/node/test.d.ts:2215:        | { type: "test:pass"; data: EventData.TestPass }
        node_modules/@types/node/test.d.ts:2222:    type TestEventGenerator = AsyncGenerator<TestEvent, void>;
        import { entradaCoincide, evidenciaDockerCoincide, identificadorExplicito, type InventarioDocker, type PerfilTesting, type RutaTesting } from '../../src/testing/reserva-exclusiva';
        import type { MarcaPersistente, ControlRecorrido, PuertosDrenaje, ResultadoCierre, SupervisorCierreReserva, RegistroCierreReserva } from './cierre-reserva';
        import { arrancarParticipante, type EntornoExplicito, type IdentidadProceso, type EfectosBootstrap, type SalidaBootstrap, type SolicitudParticipante } from './bootstrap-reserva';
        import type { RegistroReserva } from './reserva-exclusiva';
        import type { SesionControlVerificable } from './sesion-control';

        type PerfilDocker = Extract<PerfilTesting, { readonly tipo: 'docker' }>;
        type PlanParticipantePiloto = Omit<SolicitudParticipante, 'proceso'>;

        export const seleccionPilotoDocker = Object.freeze({
          archivo: 'tests/integration/catalogo-variedades.integration.test.ts',
          caso: 'CA-1: devuelve variedades distintas con descripciÃ³n',
        } as const);

        export interface EvidenciaPreflightDocker {
          readonly proyecto: string;
          readonly identidades: {
            readonly postgres: string;
            readonly control: string;
            readonly red: string;
            readonly volumen: string;
          };
        import { isIP } from 'node:net';

        export interface DestinoCanonico {
          readonly instancia: string;
          readonly base: string;
        }

        export interface RutaTesting {
          readonly host: string;
          readonly puerto?: number;
        }

        interface Observador {
          readonly id: string;
          readonly acceso: 'lectura' | 'escritura';
        }

        interface TopologiaLocal {
          readonly servicio: string;
          readonly ambito: string;
        }

        interface TopologiaDocker {
          readonly daemon: string;
          readonly proyecto: string;
          readonly contenedor: string;
          readonly red: string;
          readonly volumen: string;
          readonly miembros: readonly string[];
          readonly observadores: readonly Observador[];
        }

        interface PerfilBase {
          readonly destino: DestinoCanonico;
          readonly ruta: RutaTesting;
        }

        export type PerfilTesting = PerfilBase & (
          | ({ readonly tipo: 'local' } & TopologiaLocal)
          | ({ readonly tipo: 'docker' } & TopologiaDocker)
        );

        interface EvidenciaBase {
          readonly destino: DestinoCanonico;
          readonly ruta: RutaTesting;
          readonly esquemaPreparado: boolean;
          readonly accesoRestringidoVigente: boolean;
        }

        export type InventarioLocal = Partial<EvidenciaBase & TopologiaLocal & {
          readonly accesoExternoObservable: boolean;
        }>;

        export type InventarioDocker = Partial<EvidenciaBase & TopologiaDocker & {
          readonly contenedorDestinoEfectivo: string;
          readonly postgresPublicado: boolean;
          readonly appPreexistenteActiva: boolean;
          readonly compartidoConDesarrollo: boolean;
          readonly direccionPostgres: string;
        }>;

        export function identificadorExplicito(valor: unknown): valor is string {
          return typeof valor === 'string' && valor.length > 0 && valor.trim() === valor;
        }

        function mismaRuta(autorizada: RutaTesting, efectiva?: RutaTesting): boolean {
          return efectiva?.host === autorizada.host && efectiva?.puerto === autorizada.puerto;
        }

        export function entradaCoincide(perfil: PerfilTesting, ruta: RutaTesting): boolean {
          const { puerto } = ruta;
          if (!identificadorExplicito(ruta.host) || typeof puerto !== 'number' ||
            !Number.isInteger(puerto) || puerto < 1 || puerto > 65535 ||
            !identificadorExplicito(perfil.destino.instancia) || !identificadorExplicito(perfil.destino.base) ||
            !mismaRuta(ruta, perfil.ruta)) return false;

          switch (perfil.tipo) {
            case 'local': return ruta.host === '127.0.0.1';
            case 'docker': return puerto === 5432;
            default: return false;
          }
        }

        function evidenciaComunCoincide(perfil: PerfilBase, evidencia: Partial<EvidenciaBase>): boolean {
          return evidencia?.destino?.instancia === perfil.destino.instancia &&
            evidencia.destino.base === perfil.destino.base && mismaRuta(perfil.ruta, evidencia.ruta) &&
            evidencia.esquemaPreparado === true && evidencia.accesoRestringidoVigente === true;
        }

        export function evidenciaLocalCoincide(perfil: PerfilBase & TopologiaLocal, evidencia: InventarioLocal): boolean {
          return evidenciaComunCoincide(perfil, evidencia) &&
            identificadorExplicito(perfil.servicio) && evidencia.servicio === perfil.servicio &&
            identificadorExplicito(perfil.ambito) && evidencia.ambito === perfil.ambito &&
            evidencia.accesoExternoObservable === false;
        }

        function mismosIds(autorizados: readonly string[], efectivos: readonly string[]): boolean {
          const ids = new Set(autorizados);
          return autorizados.length === efectivos.length && ids.size === autorizados.length &&
            new Set(efectivos).size === efectivos.length &&
        âœ“ â€¢ 118ms

    ## Activity

        $ rg -n 'parseReadyForQueryMessage|ReadyForQueryMessage|handleError\(' node_modules/pg-protocol/dist/parser.js node_modules/pg-protocol/dist/messages.js node_modules/pg/lib/query.js
            rg -n 'node:test|"name"' node_modules/@types/node/test.d.ts | Select-Object -First 1
            git status --short --untracked-files=no
        node_modules/pg/lib/query.js:122:  handleError(err, connection) {
        node_modules/pg/lib/query.js:138:      return this.handleError(this._canceledDueToError, con)
        node_modules/pg/lib/query.js:242:      this.handleError(err, connection)
        node_modules/pg-protocol/dist/parser.js:128:                message = parseReadyForQueryMessage(reader);
        node_modules/pg-protocol/dist/parser.js:172:const parseReadyForQueryMessage = (reader) => {
        node_modules/pg-protocol/dist/parser.js:174:    return new messages_1.ReadyForQueryMessage(LATEINIT_LENGTH, status);
        node_modules/pg-protocol/dist/messages.js:3:exports.NoticeMessage = exports.DataRowMessage = exports.CommandCompleteMessage = exports.ReadyForQueryMessage = exports.NotificationResponseMessage = exports.BackendKeyDataMessage = exports.AuthenticationMD5Password = exports.ParameterStatusMessage = exports.ParameterDescriptionMessage = exports.RowDescriptionMessage = exports.Field = exports.CopyResponse = exports.CopyDataMessage = exports.DatabaseError = exports.copyDone = exports.emptyQuery = exports.replicationStart = exports.portalSuspended = exports.noData = exports.closeComplete = exports.bindComplete = exports.parseComplete = void 0;
        node_modules/pg-protocol/dist/messages.js:127:class ReadyForQueryMessage {
        node_modules/pg-protocol/dist/messages.js:134:exports.ReadyForQueryMessage = ReadyForQueryMessage;
        2: * The `node:test` module facilitates the creation of JavaScript tests.
        âœ“ â€¢ 129ms

    ## Reasoning

    **Building shared transport adapter**

    ## Activity

        file changes: Completed Â· 4 changes
        Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\caso-piloto-catalogo.ts
        @@ -10,2 +10,3 @@
         import { seleccionPilotoDocker } from './supervisor-piloto-docker';
        +import { consultarPostgresReservado } from './transporte-postgres-reservado';

        @@ -196,3 +197,3 @@
                   query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[]) {
        -            return cliente.query<Fila>(sql, [...parametros]);
        +            return consultarPostgresReservado<Fila>(cliente, sql, parametros, puertos.sesion.perdida);
                   },
        Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\transporte-postgres-reservado.ts
        import type { PoolClient, QueryResultRow } from 'pg';
        import type { RechazoSqlConfirmado } from '../../src/testing/operaciones-reserva';

        const esperaProtocoloMs = 5000;

        export async function consultarPostgresReservado<Fila extends QueryResultRow>(
          cliente: PoolClient, sql: string, parametros: readonly unknown[], perdida: AbortSignal,
        ) {
          const conexion = cliente.connection;
          let rechazoServidor: unknown;
          let resolverEstado!: (abortada: boolean) => void;
          const estado = new Promise<boolean>(resolve => { resolverEstado = resolve; });
          const registrarRechazo = (error: unknown) => { rechazoServidor = error; };
          const recibirEstado = (mensaje: { status?: string }) => {
            resolverEstado(rechazoServidor !== undefined && mensaje.status === 'E');
          };
          const interrumpir = () => resolverEstado(false);
          let reloj: ReturnType<typeof setTimeout> | undefined;

          // pg rechaza la promesa al procesar ErrorResponse. ReadyForQuery puede
          // llegar despuÃ©s y es el que acredita el estado de esta misma conexiÃ³n.
          conexion.once('errorMessage', registrarRechazo);
          conexion.once('readyForQuery', recibirEstado);
          cliente.once('error', interrumpir);
          cliente.once('end', interrumpir);
          perdida.addEventListener('abort', interrumpir, { once: true });
          try {
            return await cliente.query<Fila>(sql, [...parametros]);
          } catch (error) {
            if (error instanceof Error && error === rechazoServidor && !perdida.aborted) {
              reloj = setTimeout(interrumpir, esperaProtocoloMs);
              if (await estado && !perdida.aborted) {
                const evidencia = {
                  estado: 'rechazo-sql-confirmado', transaccion: 'abortada',
                } satisfies Omit<RechazoSqlConfirmado, 'error'>;
                Object.defineProperty(error, 'evidencia', { value: evidencia });
              }
            }
            throw error;
          } finally {
            clearTimeout(reloj);
            conexion.removeListener('errorMessage', registrarRechazo);
            conexion.removeListener('readyForQuery', recibirEstado);
            cliente.removeListener('error', interrumpir);
            cliente.removeListener('end', interrumpir);
            perdida.removeEventListener('abort', interrumpir);
          }
        }
        Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\adopcion-reserva-pedidos.ts
        @@ -14,2 +14,6 @@

        +export function seleccionReservadaPedidos(): boolean {
        +  return actual !== undefined;
        +}
        +
         export function obtenerReservaPedidos(): Adopcion {
        Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\pedidos.test.ts
        @@ -4,6 +4,6 @@
         import * as db from '../src/db';
        -import { obtenerReservaPedidos } from './adopcion-reserva-pedidos';
        +import { obtenerReservaPedidos, seleccionReservadaPedidos } from './adopcion-reserva-pedidos';
         import { agente, prepararBase, postConToken, patchConToken, productoPorNombre } from './helpers';

        -describe('Pedidos', () => {
        +describe('Pedidos', { skip: seleccionReservadaPedidos() }, () => {
           const pedidosCreados: number[] = [];

    ## Reasoning

    **Adding protocol interrupt flag**

    ## Activity

        file changes: Completed Â· 1 changes
        Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts
        import { resolve } from 'node:path';
        import { run, type TestEvent } from 'node:test';
        import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
        import { arrancarPedidosReservados } from '../../tests/adopcion-reserva-pedidos';
        import type { CanalParticipante, EntradaParticipante } from './bootstrap-reserva';

        const archivo = resolve(__dirname, '../../tests/pedidos.test.ts');
        const esperados = [
          { nombre: 'CA-19: REST acepta 100 unidades y calcula el total', nivel: 1 },
          { nombre: 'CA-20: REST exige mesa y cliente sin guardar pedidos incompletos', nivel: 1 },
          { nombre: 'sin mesa', nivel: 2 },
          { nombre: 'sin cliente', nivel: 2 },
        ] as const;

        // Entrada del participante para un supervisor que ya acreditÃ³ el destino.
        // NingÃºn perfil operativo registra esta entrada.
        export function ejecutarParticipantePedidos(
          entrada: EntradaParticipante,
          canal: CanalParticipante,
          instalacion: Omit<InstalacionProveedorReservado, 'proposito'>,
        ) {
          return arrancarPedidosReservados(entrada, canal, instalacion, async () => {
            const errores: unknown[] = [];
            const pendientes = new Set(esperados);
            // Comparte el proceso que instalÃ³ el proveedor. El grupo histÃ³rico se
            // omite al registrar la suite, antes de que Node pueda ejecutar sus hooks.
            const eventos = run({ files: [archivo], isolation: 'none', concurrency: 1 });
            for await (const evento of eventos as AsyncIterable<TestEvent>) {
              if (evento.type === 'test:fail') errores.push(evento.data.details.error);
              if (evento.type !== 'test:pass' || evento.data.details.type === 'suite') continue;
              const { name, nesting, skip, todo } = evento.data;
              const esperado = esperados.find(({ nombre, nivel }) => name === nombre && nesting === nivel);
              if (!esperado || skip || todo || !pendientes.delete(esperado)) {
                errores.push(new Error('Se observÃ³ un caso no autorizado o incompleto en la selecciÃ³n de pedidos.'));
              }
            }
            if (pendientes.size) errores.push(new Error('La selecciÃ³n reservada de pedidos no ejecutÃ³ todos sus casos.'));
            if (errores.length) throw new AggregateError(errores, 'FallÃ³ la selecciÃ³n reservada de pedidos.');
          });
        }

    ## Activity

        $ npm.cmd run typecheck
        npm notice run cafeteria-origen@1.0.0 typecheck
        npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
        scripts/testing/participante-pedidos.ts(2,20): error TS2305: Module '"node:test"' has no exported member 'TestEvent'.
        âœ— (1) â€¢ 4.95s

    ## Reasoning

    **Adding test stream listeners**

    ## Activity

        file changes: Completed Â· 1 changes
        Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts
        @@ -1,3 +1,4 @@
         import { resolve } from 'node:path';
        -import { run, type TestEvent } from 'node:test';
        +import { run } from 'node:test';
        +import { finished } from 'node:stream/promises';
         import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
        @@ -27,6 +28,5 @@
             const eventos = run({ files: [archivo], isolation: 'none', concurrency: 1 });
        -    for await (const evento of eventos as AsyncIterable<TestEvent>) {
        -      if (evento.type === 'test:fail') errores.push(evento.data.details.error);
        -      if (evento.type !== 'test:pass' || evento.data.details.type === 'suite') continue;
        -      const { name, nesting, skip, todo } = evento.data;
        +    eventos.on('test:fail', ({ details }) => { errores.push(details.error); });
        +    eventos.on('test:pass', ({ details, name, nesting, skip, todo }) => {
        +      if (details.type === 'suite') return;
               const esperado = esperados.find(({ nombre, nivel }) => name === nombre && nesting === nivel);
        @@ -35,3 +35,6 @@
               }
        -    }
        +    });
        +    const fin = finished(eventos, { cleanup: true });
        +    eventos.resume();
        +    await fin;
             if (pendientes.size) errores.push(new Error('La selecciÃ³n reservada de pedidos no ejecutÃ³ todos sus casos.'));

    ## Activity

        $ git diff --check
        warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
        âœ“ â€¢ 189ms

    ## Activity

        $ node node_modules/vitest/vitest.mjs run tests/vitest/reserva-transporte-postgres.vitest.test.ts tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts tests/vitest/reserva-caso-piloto-catalogo.vitest.test.ts tests/vitest/reserva-perfil-piloto-docker.vitest.test.ts tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts

         RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4


         Test Files  6 passed (6)
              Tests  126 passed (126)
           Start at  21:12:16
           Duration  2.66s (import 47%, tests 31%, transform 18%, setup 3%, worker 1%)

        âœ“ â€¢ 3.50s

    ## Activity

        $ npm.cmd run typecheck
        npm notice run cafeteria-origen@1.0.0 typecheck
        npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
        âœ“ â€¢ 11.65s

    ## Reasoning

    **Running native stream checks**

    ## Reasoning

    **Checking initial event nesting**

    ## Activity

        file changes: Completed Â· 2 changes
        Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts
        @@ -27,3 +27,4 @@
             // omite al registrar la suite, antes de que Node pueda ejecutar sus hooks.
        -    const eventos = run({ files: [archivo], isolation: 'none', concurrency: 1 });
        +    const signal = AbortSignal.any([canal.desconexion, instalacion.puertos.sesion.perdida]);
        +    const eventos = run({ files: [archivo], isolation: 'none', concurrency: 1, signal });
             eventos.on('test:fail', ({ details }) => { errores.push(details.error); });
        Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\transporte-postgres-reservado.ts
        @@ -10,2 +10,3 @@
           let rechazoServidor: unknown;
        +  let interrumpida = false;
           let resolverEstado!: (abortada: boolean) => void;
        @@ -16,3 +17,6 @@
           };
        -  const interrumpir = () => resolverEstado(false);
        +  const interrumpir = () => {
        +    interrumpida = true;
        +    resolverEstado(false);
        +  };
           let reloj: ReturnType<typeof setTimeout> | undefined;
        @@ -29,5 +33,5 @@
           } catch (error) {
        -    if (error instanceof Error && error === rechazoServidor && !perdida.aborted) {
        +    if (error instanceof Error && error === rechazoServidor && !perdida.aborted && !interrumpida) {
               reloj = setTimeout(interrumpir, esperaProtocoloMs);
        -      if (await estado && !perdida.aborted) {
        +      if (await estado && !perdida.aborted && !interrumpida && Object.isExtensible(error)) {
                 const evidencia = {

    ## Activity

        $ $env:PEDIDOS_FIXTURE = Join-Path $env:TEMP ('pedidos-filtro-' + [guid]::NewGuid() + '.cjs')
            @'
            const {describe,test,before,after}=require('node:test')
            describe('Pedidos',{skip:true},()=>{before(()=>{throw Error('histÃ³rico')});test('histÃ³rico',()=>{})})
            describe('Pedidos',()=>{test('CA-19',()=>{});test('CA-20',async t=>{await t.test('sin mesa',()=>{});await t.test('sin cliente',()=>{})})})
            '@ | Set-Content -LiteralPath $env:PEDIDOS_FIXTURE
            @'
            const {run}=require('node:test')
            const {finished}=require('node:stream/promises')
            ;(async()=>{
             const stream=run({files:[process.env.PEDIDOS_FIXTURE],isolation:'none',concurrency:1});
             const pass=[];
             stream.on('test:pass',({name,nesting,details})=>pass.push([name,nesting,details.type]));
             stream.on('test:fail',({details})=>{throw details.error});
             const fin=finished(stream,{cleanup:true});stream.resume();await fin;
             require('node:assert/strict').deepEqual(pass,[['Pedidos',0,'suite'],['CA-19',1,'test'],['sin mesa',2,'test'],['sin cliente',2,'test'],['CA-20',1,'test'],['Pedidos',0,'suite']]);
            })()
            '@ | node
            $fixtureExit = $LASTEXITCODE
            Remove-Item -LiteralPath $env:PEDIDOS_FIXTURE
            exit $fixtureExit
        âœ“ â€¢ 129ms

    ## Reasoning

    **Preparing missing-Ready test**

    ## Assistant

    Pasaron 126 regresiones aisladas. El participante de pedidos ya omite el grupo histÃ³rico al registrar la suite, y el piloto conserva su selecciÃ³n de catÃ¡logo. Voy a cerrar con typecheck y las regresiones de entrada y autorizaciÃ³n del piloto.

    ## Activity

        $ git diff --check; git diff --stat; git status --short --untracked-files=all | Select-String -Pattern '^ M|participante-pedidos|transporte-postgres-reservado'
        warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
        warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
         scripts/testing/caso-piloto-catalogo.ts | 3 ++-
         tests/adopcion-reserva-pedidos.ts       | 4 ++++
         tests/pedidos.test.ts                   | 4 ++--
         3 files changed, 8 insertions(+), 3 deletions(-)

         M scripts/testing/caso-piloto-catalogo.ts
         M tests/adopcion-reserva-pedidos.ts
         M tests/pedidos.test.ts
        ?? scripts/testing/participante-pedidos.ts
        ?? scripts/testing/transporte-postgres-reservado.ts


        âœ“ â€¢ 339ms

    ## Activity

        $ node node_modules/vitest/vitest.mjs run tests/vitest/reserva-transporte-postgres.vitest.test.ts tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts tests/vitest/reserva-caso-piloto-catalogo.vitest.test.ts tests/vitest/reserva-perfil-piloto-docker.vitest.test.ts tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts tests/vitest/reserva-canal-control-piloto.vitest.test.ts

         RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4


         Test Files  8 passed (8)
              Tests  139 passed (139)
           Start at  21:13:28
           Duration  3.99s (tests 53%, import 24%, transform 18%, setup 4%, worker 1%)

        âœ“ â€¢ 4.81s

    ## Activity

        $ npm.cmd run typecheck
        npm notice run cafeteria-origen@1.0.0 typecheck
        npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
        âœ“ â€¢ 11.72s

    ## Activity

        $ git add -- scripts/testing/caso-piloto-catalogo.ts scripts/testing/transporte-postgres-reservado.ts scripts/testing/participante-pedidos.ts tests/adopcion-reserva-pedidos.ts tests/pedidos.test.ts
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
            git diff --cached --check
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
            git commit -m 'feat: conectar transporte y participante reservado de pedidos (verde)' -m 'GREEN aislado: 139 pruebas pertinentes, typecheck y diff --check. Se mantiene el perfil operativo exclusivo del CA-1 de catÃ¡logo.'
        warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
        warning: in the working copy of 'scripts/testing/participante-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
        warning: in the working copy of 'scripts/testing/transporte-postgres-reservado.ts', LF will be replaced by CRLF the next time Git touches it
        [feat/correccion-limpieza-pedidos-test-impl a0a733a] feat: conectar transporte y participante reservado de pedidos (verde)
         5 files changed, 104 insertions(+), 3 deletions(-)
         create mode 100644 scripts/testing/participante-pedidos.ts
         create mode 100644 scripts/testing/transporte-postgres-reservado.ts
        âœ“ â€¢ 831ms

    ## Activity

        $ git diff --check 526955a HEAD; git diff --name-only 526955a HEAD; git log -2 --oneline; git status --short --untracked-files=no
        scripts/testing/caso-piloto-catalogo.ts
        scripts/testing/participante-pedidos.ts
        scripts/testing/transporte-postgres-reservado.ts
        tests/adopcion-reserva-pedidos.ts
        tests/pedidos.test.ts
        tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts
        tests/vitest/reserva-transporte-postgres.vitest.test.ts
        a0a733a feat: conectar transporte y participante reservado de pedidos (verde)
        37e450c test: cubrir transporte y selecciÃ³n reservada de pedidos (rojo)
        âœ“ â€¢ 242ms

    ## Assistant

    La rama quedÃ³ en `a0a733a`. El transporte exige `ErrorResponse` y `ReadyForQuery` con estado `E` de la misma conexiÃ³n. Con evidencia insuficiente conserva la incertidumbre y bloquea la reversiÃ³n.

    El participante reservado de pedidos ejecuta Ãºnicamente CA-19 y CA-20. Omite los cinco casos histÃ³ricos y sus hooks, incluido `prepararBase()`, y conserva sus datos y aserciones. El piloto sigue autorizado exclusivamente para CA-1 de catÃ¡logo.

    - **RED `37e450c`**. Dos fallos reproducidos con dobles y dos escenarios inicialmente verdes.
    - **GREEN `a0a733a`**. 139 pruebas aisladas, `typecheck` y `git diff --check` aprobados.

    **Archivos modificados**

    - Transporte y entradas: `transporte-postgres-reservado.ts`, `caso-piloto-catalogo.ts`, `participante-pedidos.ts`.
    - Suite y regresiones: `adopcion-reserva-pedidos.ts`, `pedidos.test.ts`, `correccion-limpieza-pedidos-test.vitest.test.ts`, `reserva-transporte-postgres.vitest.test.ts`.

    **Pendiente para C.** Aprobar quÃ© perfil y supervisor podrÃ¡n lanzar CA-19 y CA-20, incluido el listener HTTP de las pruebas REST. Luego queda acreditar el ciclo real de reserva, ejecuciÃ³n y drenaje en ese perfil. Esta sesiÃ³n usÃ³ exclusivamente dobles y dejÃ³ abiertas las tareas operativas.
    ✓ • 915ms

## Activity

    $ openspec status --change adopcion-reserva-limpieza-pedidos --json; openspec instructions apply --change adopcion-reserva-limpieza-pedidos --json
    {
      "changeName": "adopcion-reserva-limpieza-pedidos",
      "schemaName": "spec-driven",
      "planningHome": {
        "kind": "repo",
        "root": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "changesDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "changeRoot": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos",
      "artifactPaths": {
        "proposal": {
          "outputPath": "proposal.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\proposal.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\proposal.md"
          ]
        },
        "specs": {
          "outputPath": "specs/**/*.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\specs\\**\\*.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\specs\\limpieza-pedidos-test\\spec.md"
          ]
        },
        "design": {
          "outputPath": "design.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\design.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\design.md"
          ]
        },
        "tasks": {
          "outputPath": "tasks.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md"
          ]
        }
      },
      "isPlanningComplete": true,
      "isComplete": true,
      "applyRequires": [
        "tasks"
      ],
      "nextSteps": [
        "All planning artifacts are complete. Run openspec instructions apply --change \"adopcion-reserva-limpieza-pedidos\" --json to inspect implementation progress."
      ],
      "actionContext": {
        "mode": "repo-local",
        "sourceOfTruth": "repo",
        "planningArtifacts": [
          "proposal",
          "specs",
          "design",
          "tasks"
        ],
        "linkedContext": [],
        "allowedEditRoots": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4"
        ],
        "requiresAffectedAreaSelection": false,
        "constraints": [
          "Repo-local change artifacts and implementation edits are scoped to this project."
        ]
      },
      "artifacts": [
        {
          "id": "proposal",
          "outputPath": "proposal.md",
          "status": "done",
          "requires": []
        },
        {
          "id": "specs",
          "outputPath": "specs/**/*.md",
          "status": "done",
          "requires": [
            "proposal"
          ]
        },
        {
          "id": "design",
          "outputPath": "design.md",
          "status": "done",
          "requires": [
            "proposal"
          ]
        },
        {
          "id": "tasks",
          "outputPath": "tasks.md",
          "status": "done",
          "requires": [
            "specs",
            "design"
          ]
        }
      ],
      "root": {
        "path": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "source": "nearest"
      }
    }
    {
      "changeName": "adopcion-reserva-limpieza-pedidos",
      "changeDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos",
      "schemaName": "spec-driven",
      "contextFiles": {
        "proposal": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\proposal.md"
        ],
        "specs": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\specs\\limpieza-pedidos-test\\spec.md"
        ],
        "design": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\design.md"
        ],
        "tasks": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md"
        ]
      },
      "progress": {
        "total": 17,
        "complete": 0,
        "remaining": 17
      },
      "tasks": [
        {
          "id": "1",
          "description": "1.1 Revisar y aprobar el cambio con E, A y C e integrar la especificación en dev antes de implementar.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 3
        },
        {
          "id": "2",
          "description": "1.2 Acordar la interfaz de acreditación, las capacidades por propósito, la selección autorizada y la estrategia de integración con reserva-exclusiva-testing.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 4
        },
        {
          "id": "3",
          "description": "1.3 Confirmar que se mantienen los casos REST, auxiliares compartidos y selecciones existentes, así como el bloqueo de ejecuciones reales.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 5
        },
        {
          "id": "4",
          "description": "2.1 Reutilizar la evidencia RED de c035873 y revisar los dobles existentes sin modificar las aserciones funcionales.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 9
        },
        {
          "id": "5",
          "description": "2.2 Añadir regresiones CA-AD-1 a CA-AD-6 mediante mecanismos reales de acreditación y puertos simulados.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 10
        },
        {
          "id": "6",
          "description": "2.3 Registrar resultados iniciales auténticos, distinguir fallos funcionales de instrumentación y conservar el aislamiento.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 11
        },
        {
          "id": "7",
          "description": "3.1 Implementar la interfaz de adopción aprobada utilizando el proveedor reservado y el participante autorizado.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 15
        },
        {
          "id": "8",
          "description": "3.2 Conectar CA-10 de correccion-limpieza-pedidos-test con la acreditación efectiva.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 16
        },
        {
          "id": "9",
          "description": "3.3 Completar CA-19 y ambos subcasos de CA-20, preservando propiedad, limpieza individual, transacción y errores.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 17
        },
        {
          "id": "10",
          "description": "3.4 Verificar la pérdida de garantías antes y después de operaciones, manteniendo la barrera ante incertidumbre.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 18
        },
        {
          "id": "11",
          "description": "4.1 Ejecutar las regresiones aisladas de adopción y las existentes de CA-4 a CA-10 con las guardas vigentes.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 22
        },
        {
          "id": "12",
          "description": "4.2 Ejecutar npm run typecheck y git diff --check.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 23
        },
        {
          "id": "13",
          "description": "4.3 Revisar los cambios con E, A y C y registrar las evidencias RED y GREEN.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 24
        },
        {
          "id": "14",
          "description": "4.4 Integrar las correcciones mediante PR revisado y mantener bloqueadas las ejecuciones reales no acreditadas.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 25
        },
        {
          "id": "15",
          "description": "5.1 Confirmar el perfil autorizado y la acreditación completa del ciclo de reserva y cierre.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 29
        },
        {
          "id": "16",
          "description": "5.2 Verificar CA-19, CA-20 y las regresiones correspondientes conforme a correccion-limpieza-pedidos-test.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 30
        },
        {
          "id": "17",
          "description": "5.3 Registrar resultados y limitaciones, coordinar con C y habilitar únicamente las ejecuciones expresamente aprobadas.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-limpieza-pedidos\\tasks.md",
          "line": 31
        }
      ],
      "taskTrackingConfigured": true,
      "state": "ready",
      "instruction": "Read context files, work through pending tasks, mark complete as you go.\nPause if you hit blockers or need clarification.",
      "context": "API GraphQL de Cafetería Origen (TP final, Programación IV).\nNode 22, TypeScript estricto sin any.\nApollo Server 4 sobre Express con expressMiddleware; graphql 16.\nZod para validar la entrada en las mutaciones.\nResolvers delgados: validan, controlan el rol y llaman a services/ existentes.\nErrores con extensions.code: BAD_USER_INPUT, NOT_FOUND, UNAUTHENTICATED,\nFORBIDDEN, TOO_MANY_REQUESTS, INTERNAL_SERVER_ERROR.\nSQL siempre parametrizado.\nLas decisiones de diseño están en decisiones.md y son obligatorias.\nCriterios en GIVEN / WHEN / THEN, numerados CA-1, CA-2...\nEscribir todos los artefactos en castellano, salvo SHALL, MUST, GIVEN, WHEN y THEN.\n",
      "operationGuidance": [
        "Correr npm test antes de tildar una tarea.",
        "No modificar tests para que pasen. Si un test está mal, corregir primero la spec."
      ],
      "root": {
        "path": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "source": "nearest"
      }
    }
    ✓ • 1.63s

## Activity

    $ rg -n -i 'preparaci.n|muffin|listener|supertest|referencia|DDL|INSERT' openspec/changes/{reserva-exclusiva-testing,correccion-limpieza-pedidos-test,adopcion-reserva-limpieza-pedidos}
    En l�nea: 2 Car�cter: 115
    + ... ncia|DDL|INSERT' openspec/changes/{reserva-exclusiva-testing,correcci ...
    +                                                                 ~
    Falta un argumento en la lista de par�metros.
        + CategoryInfo          : ParserError: (:) [], ParentContainsErrorRecordException
        + FullyQualifiedErrorId : MissingArgument

    ✗ (1) • 128ms

## Activity

    $ rg --files scripts/testing; Get-Content docker/testing/piloto-control.Dockerfile,docker/testing/piloto-control.Dockerfile.dockerignore; rg -n 'piloto' package.json; node -v
    scripts/testing\transporte-postgres-sesion-control.ts
    scripts/testing\transporte-postgres-reservado.ts
    scripts/testing\transporte-comandos-docker.ts
    scripts/testing\supervisor-piloto-docker.ts
    scripts/testing\sonda-postgres-preflight.ts
    scripts/testing\sesion-control.ts
    scripts/testing\reserva-exclusiva.ts
    scripts/testing\registro-persistente.ts
    scripts/testing\preflight-piloto-docker.ts
    scripts/testing\participante-pedidos.ts
    scripts/testing\inventario-docker.ts
    scripts/testing\inspeccion-docker-host.ts
    scripts/testing\entrada-piloto-docker.ts
    scripts/testing\custodia-registro-piloto.ts
    scripts/testing\control-piloto-docker.ts
    scripts/testing\cierre-reserva.ts
    scripts/testing\caso-piloto-catalogo.ts
    scripts/testing\bootstrap-reserva.ts
    scripts/testing\almacen-marcas-disco.ts
    FROM node:22-alpine

    WORKDIR /piloto
    COPY package.json package-lock.json tsconfig.json ./
    RUN npm ci --no-audit --no-fund

    COPY src ./src
    COPY scripts/testing ./scripts/testing
    COPY tests/integration/catalogo-variedades.integration.test.ts ./tests/integration/catalogo-variedades.integration.test.ts

    USER node
    **
    !package.json
    !package-lock.json
    !tsconfig.json
    !scripts/testing/almacen-marcas-disco.ts
    !scripts/testing/bootstrap-reserva.ts
    !scripts/testing/cierre-reserva.ts
    !scripts/testing/caso-piloto-catalogo.ts
    !scripts/testing/control-piloto-docker.ts
    !scripts/testing/custodia-registro-piloto.ts
    !scripts/testing/inspeccion-docker-host.ts
    !scripts/testing/inventario-docker.ts
    !scripts/testing/preflight-piloto-docker.ts
    !scripts/testing/registro-persistente.ts
    !scripts/testing/reserva-exclusiva.ts
    !scripts/testing/sesion-control.ts
    !scripts/testing/sonda-postgres-preflight.ts
    !scripts/testing/supervisor-piloto-docker.ts
    !scripts/testing/transporte-comandos-docker.ts
    !scripts/testing/transporte-postgres-sesion-control.ts
    !src/app.ts
    !src/catalogo.ts
    !src/config.ts
    !src/db.ts
    !src/estadosPedido.ts
    !src/graphql/contexto.ts
    !src/graphql/generated/types.ts
    !src/graphql/loaders.ts
    !src/graphql/maximaProfundidad.ts
    !src/graphql/maximoAlias.ts
    !src/graphql/maximoCosto.ts
    !src/graphql/resolvers/dependenciasPedidos.ts
    !src/graphql/resolvers/index.ts
    !src/graphql/resolvers/mesa.ts
    !src/graphql/resolvers/mutation.ts
    !src/graphql/resolvers/pedido.ts
    !src/graphql/resolvers/producto.ts
    !src/graphql/resolvers/query.ts
    !src/graphql/resolvers/reporte.ts
    !src/graphql/resolvers/resena.ts
    !src/graphql/resolvers/usuario.ts
    !src/graphql/schema.graphql
    !src/graphql/seguridad.ts
    !src/graphql/servidor.ts
    !src/graphql/tipoProducto.ts
    !src/graphql/validacion.ts
    !src/inicializar.ts
    !src/middleware/auth.ts
    !src/middleware/csrf.ts
    !src/middleware/errores.ts
    !src/middleware/limiteLogin.ts
    !src/middleware/sesion.ts
    !src/public/admin.html
    !src/public/barra.html
    !src/public/css/styles.css
    !src/public/index.html
    !src/public/js/admin.js
    !src/public/js/app.js
    !src/public/js/barra.js
    !src/public/js/cuenta.js
    !src/public/js/graphql.js
    !src/public/js/sesion.js
    !src/routes/admin.routes.ts
    !src/routes/auth.routes.ts
    !src/routes/comentarios.routes.ts
    !src/routes/debug.routes.ts
    !src/routes/pedidos.routes.ts
    !src/routes/productos.routes.ts
    !src/routes/reportes.routes.ts
    !src/server.ts
    !src/services/catalogo.service.ts
    !src/services/comentarios.service.ts
    !src/services/conexion.service.ts
    !src/services/errores.ts
    !src/services/pedidos.service.ts
    !src/services/reportes.service.ts
    !src/services/sesion.service.ts
    !src/services/usuarios.service.ts
    !src/testing/aislamiento.ts
    !src/testing/arranque.ts
    !src/testing/datos.service.ts
    !src/testing/operaciones-reserva.ts
    !src/testing/proveedor-conexiones-reservadas.ts
    !src/testing/reserva-exclusiva.ts
    !src/testing/schema.graphql
    !src/testing/servidor.ts
    !src/tipos.ts
    !tests/integration/catalogo-variedades.integration.test.ts
    v22.23.3
    ✓ • 218ms

## Activity

    $ $OutputEncoding=[Console]::OutputEncoding=[Text.UTF8Encoding]::new()
        Get-Content -Encoding utf8 openspec/changes/adopcion-reserva-limpieza-pedidos/{proposal,design,tasks}.md
    En l�nea: 3 Car�cter: 88
    + ... openspec/changes/adopcion-reserva-limpieza-pedidos/{proposal,design,t ...
    +                                                                 ~
    Falta un argumento en la lista de par�metros.
        + CategoryInfo          : ParserError: (:) [], ParentContainsErrorRecordException
        + FullyQualifiedErrorId : MissingArgument

    ✗ (1) • 226ms

## Activity

    $ rg -n -i 'preparaci.n|muffin|listener|supertest|referencia|DDL|INSERT' openspec/changes/reserva-exclusiva-testing openspec/changes/correccion-limpieza-pedidos-test
    openspec/changes/correccion-limpieza-pedidos-test\tasks.md:7:- [ ] 1.1 Confirmar revisión humana, aprobación e integración de esta especificación en dev mediante la referencia del PR integrado antes de escribir pruebas o implementar.
    openspec/changes/correccion-limpieza-pedidos-test\tasks.md:26:- [ ] 4.1 Acreditar aislamiento, exclusividad, identidad y privilegios efectivos en preparación, ejecución e hijos y limpieza según design.md. Suspender si falta cualquier garantía.
    openspec/changes/reserva-exclusiva-testing\tasks.md:12:- [ ] 2.5 Escribir pruebas RED CA-8, CA-9, CA-10 y CA-11. Pasar clientes distintos con respuestas encoladas de catálogo al validador real y trazar conexión, `query`, envío/commit y cierre por cliente. Probar pool directo y préstamo, peticiones y preparación/limpieza mediante límites simulados, cliente nuevo/reconectado, solicitud destructiva no autorizada, pérdida antes del siguiente envío y pérdida posterior al envío sin respuesta. Inyectar error original, identidad de recurso ambigua y errores de cierre por separado; comprobar diagnóstico saneado y ausencia de borrados dudosos.
    openspec/changes/reserva-exclusiva-testing\tasks.md:14:- [ ] 2.7 Escribir pruebas RED CA-12 y CA-13. Probar el supervisor real con handles de proceso, grupo, listener y pool controlados por promesas, reloj falso y catálogo simulado con visibilidad completa e incompleta. Mantener la marca del doble entre dos instancias del supervisor sin compartir memoria del proceso, mediante un almacén simulado persistente entre ellas. Separar `close` del hijo, confirmación del árbol, backend pendiente, fallo al cerrar la sesión, pérdida del bloqueo y recuperación autorizada; afirmar orden de liberación y rechazo tras la pérdida del supervisor.
    openspec/changes/reserva-exclusiva-testing\tasks.md:21:- [ ] 3.1 Tras el RED aislado y su implementación GREEN, acordar el perfil efímero Docker, sus observadores y el montaje o custodia del registro del host. Archivos candidatos: un perfil adjunto a `docker-compose.test.yml` y `docs/base-testing.md`. Conservar la preparación administrativa de `docker/testing/preparar.sql` como antecedente de aprovisionamiento y el Compose habitual fuera del perfil.
    openspec/changes/reserva-exclusiva-testing\tasks.md:23:- [ ] 3.3 Coordinar adopciones separadas con sus criterios, tests y aprobación antes de editar `tests/helpers.ts`, `tests/pedidos.test.ts`, `tests/seguridad-graphql.test.ts`, las suites CSRF afectadas o las entradas de `package.json`, `scripts/test-db.ts`, `scripts/test-aggregate.ts` y `scripts/e2e/comando.ts`. Mantener `tests/usuario-exclusivo.ts` como consumidor del acceso verificado, con su interfaz vigente. Resolver las selecciones de ejecución y su referencia aprobada en sus cambios de integración correspondientes.
    openspec/changes/correccion-limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md:11:- **GIVEN** CA-19 con el cliente aleatorio original, mesa `3`, cien unidades de Muffin de chocolate y un pedido anterior con igual cliente y mesa e ítems propios
    openspec/changes/correccion-limpieza-pedidos-test\specs\limpieza-pedidos-test\spec.md:24:- **GIVEN** los dos subcasos originales con una unidad de Muffin de chocolate y pedidos previos que coinciden con la marca en cliente o mesa
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:9:- **GIVEN** una entrada local con servicio e instancia autorizados, listener en loopback y puerto explícito, ámbito supervisado, esquema preparado y constancia operativa vigente de la política de acceso
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:23:El runner SHALL prevalerse de una barrera persistente de admisión por destino canónico y del bloqueo de sesión PostgreSQL para coordinar con los participantes compatibles. La infraestructura MUST acreditar el contexto de cada participante por un canal activo controlado por el runner antes de cargar la aplicación, importar la suite o habilitar su preparación. Los procesos de aplicación MUST usar el destino y modo aprobados, sin recurrir a valores por defecto.
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:27:- **GIVEN** la entrada de un consumidor que exige reserva, sin canal autorizado o con una referencia copiada, señal de entorno o acreditación de otra ejecución
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:29:- **THEN** informa el rechazo con salida de error antes de evaluar la suite o la aplicación, construir su pool, preparar datos o iniciar el listener.
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:44:#### Scenario: CA-6 Imports y preparación antes del primer efecto
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:48:- **THEN** la evaluación de módulos, la construcción del pool, la preparación y la escucha solo aparecen en la traza después de la acreditación y de instalar la guarda
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:60:La infraestructura SHALL comprobar la reserva en cada operación de una conexión potencialmente escritora. MUST verificar destino, identidad efectiva y de sesión y privilegios de `base-testing` en el mismo cliente que escribe, incluso tras un préstamo o reconexión. La preparación, las peticiones, la verificación de persistencia y la limpieza propia MUST permanecer dentro del recorrido acreditado.
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:65:- **WHEN** la aplicación, un fixture o la preparación intenta operar con ese cliente
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:97:- **WHEN** el supervisor drena el recorrido y recibe evidencia de cierre de los procesos y sus descendientes, listeners y conexiones, incluidos los backends identificados
    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:103:- **GIVEN** un intento de cierre cuyo hijo directo terminó, pero un descendiente, listener, pool, backend o sesión de control sigue pendiente o sin evidencia concluyente
    openspec/changes/correccion-limpieza-pedidos-test\design.md:35:Antes de cualquier ejecución real acreditar decisión 56 y controles de base-testing en cada proceso. Verificar entorno privado de prueba, host y puerto permitidos, red y volumen aislados, base `origen_test`, rol `origen_test_app` y ausencia de acceso a desarrollo o producción. Verificar identidad y privilegios efectivos en la conexión escritora, incluida preparación y limpieza. La guarda de Vitest no protege Node y la serialización no excluye escritores externos. Auditar antes de cargar la aplicación o inicializar. Si faltan garantías, bloquear e informar sin ampliar permisos ni cambiar infraestructura. La restauración destructiva de integración queda fuera.
    openspec/changes/reserva-exclusiva-testing\design.md:41:`ejecutarCaso` con tres fachadas de propósito fijo (preparación,
    openspec/changes/reserva-exclusiva-testing\design.md:44:proceso sin abrir un listener ni cargar la extensión destructiva de testing.
    openspec/changes/reserva-exclusiva-testing\design.md:45:El único lote de preparación devuelve los pares de ID y nombre propios.
    openspec/changes/reserva-exclusiva-testing\design.md:79:El volumen nuevo se prepara con `docker/testing/preparar.sql` y el DDL que ya
    openspec/changes/reserva-exclusiva-testing\design.md:84:El host aprovisiona el proyecto y ejecuta el DDL de inicialización antes de
    openspec/changes/reserva-exclusiva-testing\design.md:129:`/docker-entrypoint-initdb.d/01-preparar.sql` y el DDL compartido como
    openspec/changes/reserva-exclusiva-testing\proposal.md:9:- Mantener protegidas la preparación, las operaciones HTTP y SQL, la verificación de estado persistido, la limpieza propia y el cierre. Retener el destino ante un cierre incierto e informar las incidencias sin secretos.
    ✓ • 111ms

## Activity

    $ rg -n 'catalogo|selecci|AUTORIZ|prepar|cerrar' scripts/testing
    scripts/testing\reserva-exclusiva.ts:25:  cerrar(): Promise<void>;
    scripts/testing\reserva-exclusiva.ts:96:      await sesion.cerrar();
    scripts/testing\entrada-piloto-docker.ts:20:  ejecutarPilotoDocker, seleccionPilotoDocker,
    scripts/testing\entrada-piloto-docker.ts:24:export { seleccionPilotoDocker };
    scripts/testing\entrada-piloto-docker.ts:34:  ControlPiloto & { cerrarCanal(): Promise<void>; resolverDbTest(): Promise<readonly string[]> }
    scripts/testing\entrada-piloto-docker.ts:66:      if (comprobarAutoridad && tipo !== 'cerrar' && tipo !== 'salir') {
    scripts/testing\entrada-piloto-docker.ts:98:  function cerrarCanal() {
    scripts/testing\entrada-piloto-docker.ts:116:    cerrarCanal,
    scripts/testing\entrada-piloto-docker.ts:144:          async cargarSuite(seleccion) {
    scripts/testing\entrada-piloto-docker.ts:145:            if (seleccion.length !== 1 || seleccion[0] !== seleccionPilotoDocker.archivo ||
    scripts/testing\entrada-piloto-docker.ts:173:      const cerrar = async () => await confirmar() ? 'confirmado' as const : 'incierto' as const;
    scripts/testing\entrada-piloto-docker.ts:182:        bloquearTrabajo: cerrar,
    scripts/testing\entrada-piloto-docker.ts:183:        cerrarListeners: cerrar,
    scripts/testing\entrada-piloto-docker.ts:184:        cerrarPools: cerrar,
    scripts/testing\entrada-piloto-docker.ts:185:        cerrarConexiones: cerrar,
    scripts/testing\entrada-piloto-docker.ts:186:        async cerrarHijo() { return await confirmar() ? solicitud.proceso : undefined; },
    scripts/testing\entrada-piloto-docker.ts:187:        async cerrarArbol() {
    scripts/testing\entrada-piloto-docker.ts:195:          return (await pedir('catalogo')).vacio === true
    scripts/testing\entrada-piloto-docker.ts:202:          async cerrar() { await sesion.cerrar(); return 'confirmado'; },
    scripts/testing\entrada-piloto-docker.ts:208:      const { observada, catalogo } = resultado;
    scripts/testing\entrada-piloto-docker.ts:211:        observada.soloLectura !== true || !objeto(catalogo) ||
    scripts/testing\entrada-piloto-docker.ts:212:        catalogo.esquemaVerificado !== true || catalogo.catalogoVacio !== true) throw fallo();
    scripts/testing\entrada-piloto-docker.ts:216:        async leerCatalogo() { return { esquemaVerificado: true, catalogoVacio: true }; },
    scripts/testing\entrada-piloto-docker.ts:218:        async cerrar() { return 'confirmado'; },
    scripts/testing\entrada-piloto-docker.ts:258:        cerrar() {
    scripts/testing\entrada-piloto-docker.ts:261:            if ((await pedir('cerrar')).cerrado !== true) throw fallo();
    scripts/testing\entrada-piloto-docker.ts:262:            await cerrarCanal();
    scripts/testing\entrada-piloto-docker.ts:278:    seleccion: typeof seleccionPilotoDocker,
    scripts/testing\entrada-piloto-docker.ts:292:  const seleccion = seleccionPilotoDocker;
    scripts/testing\entrada-piloto-docker.ts:294:  const archivo = await lstat(resolve(checkout, seleccion.archivo)).catch(() => undefined);
    scripts/testing\entrada-piloto-docker.ts:295:  if (!archivo?.isFile()) throw new Error('Falta el caso de integración acordado de catalogo-variedades.');
    scripts/testing\entrada-piloto-docker.ts:308:    await puertos.conectarProyecto(proyecto, { recursos: creado.recursos, passwordTesting: creado.passwordTesting }, seleccion).catch(() => {
    scripts/testing\entrada-piloto-docker.ts:315:    solicitud.solicitud.seleccion.length !== 1 || solicitud.solicitud.seleccion[0] !== seleccion.archivo ||
    scripts/testing\entrada-piloto-docker.ts:349:    await canal.cerrarCanal().catch(() => undefined);
    scripts/testing\entrada-piloto-docker.ts:352:  await canal.cerrarCanal();
    scripts/testing\entrada-piloto-docker.ts:409:    async conectarProyecto(proyecto, { recursos }, seleccion) {
    scripts/testing\entrada-piloto-docker.ts:419:          solicitud: { ejecucion: proyecto, destino, modo: 'test', seleccion: [seleccion.archivo], capacidades: ['leer'] },
    scripts/testing\entrada-piloto-docker.ts:460:      if (resultado.admitida) console.log(seleccionPilotoDocker.caso);
    scripts/testing\supervisor-piloto-docker.ts:10:export const seleccionPilotoDocker = Object.freeze({
    scripts/testing\supervisor-piloto-docker.ts:11:  archivo: 'tests/integration/catalogo-variedades.integration.test.ts',
    scripts/testing\supervisor-piloto-docker.ts:29:  readonly catalogoVacio: boolean;
    scripts/testing\supervisor-piloto-docker.ts:93:  const rutaSuite = seleccionPilotoDocker.archivo;
    scripts/testing\supervisor-piloto-docker.ts:98:    plan.seleccion.length !== 1 || plan.seleccion[0] !== rutaSuite ||
    scripts/testing\supervisor-piloto-docker.ts:146:    preflight.catalogoVacio !== true ||
    scripts/testing\supervisor-piloto-docker.ts:174:      try { await sesion.cerrar(); } catch { /* La marca persiste ante cierre incierto. */ }
    scripts/testing\supervisor-piloto-docker.ts:178:      try { await sesion.cerrar(); } catch { /* La marca persiste ante cierre incierto. */ }
    scripts/testing\supervisor-piloto-docker.ts:190:    seleccion: Object.freeze([...plan.seleccion]),
    scripts/testing\supervisor-piloto-docker.ts:203:    try { await sesion.cerrar(); } catch { /* La marca persiste sin evidencia de cierre. */ }
    scripts/testing\supervisor-piloto-docker.ts:222:      async cargarSuite(seleccion) {
    scripts/testing\supervisor-piloto-docker.ts:225:        if (seleccion.length !== 1 || seleccion[0] !== rutaSuite) {
    scripts/testing\supervisor-piloto-docker.ts:226:          throw new Error('La selección del piloto no está autorizada.');
    scripts/testing\supervisor-piloto-docker.ts:229:          await configurado.efectos.cargarSuite(seleccion);
    scripts/testing\supervisor-piloto-docker.ts:260:        const catalogo = await recursos.inspeccionarCatalogo(marcaInspeccionada);
    scripts/testing\supervisor-piloto-docker.ts:261:        if (!huboFalloSuite) return catalogo;
    scripts/testing\supervisor-piloto-docker.ts:262:        return { ...catalogo, actividad: 'inesperada' };
    scripts/testing\supervisor-piloto-docker.ts:271:        async cerrar(cancelacion) {
    scripts/testing\supervisor-piloto-docker.ts:273:          await sesion.cerrar();
    scripts/testing\preflight-piloto-docker.ts:33:    readonly catalogoVacio?: boolean;
    scripts/testing\preflight-piloto-docker.ts:35:  cerrar(): Promise<'confirmado' | 'incierto'>;
    scripts/testing\preflight-piloto-docker.ts:85:    let resultado: { readonly esquemaVerificado: true; readonly catalogoVacio: true } | undefined;
    scripts/testing\preflight-piloto-docker.ts:100:        const catalogo = await sonda.leerCatalogo();
    scripts/testing\preflight-piloto-docker.ts:101:        if (catalogo?.esquemaVerificado !== true || catalogo.catalogoVacio !== true) fallo = true;
    scripts/testing\preflight-piloto-docker.ts:102:        else resultado = { esquemaVerificado: true, catalogoVacio: true };
    scripts/testing\preflight-piloto-docker.ts:111:        cierreConfirmado = await sonda.cerrar() === 'confirmado';
    scripts/testing\sonda-postgres-preflight.ts:34:    readonly catalogoVacio?: boolean;
    scripts/testing\sonda-postgres-preflight.ts:36:  cerrar(): Promise<'confirmado' | 'incierto'>;
    scripts/testing\sonda-postgres-preflight.ts:130:            const filas = await consultar('SELECT NOT EXISTS (SELECT 1 FROM public.productos) AS "catalogoVacio"');
    scripts/testing\sonda-postgres-preflight.ts:131:            if (filas.length !== 1 || filas[0]?.catalogoVacio !== true) throw fallo();
    scripts/testing\sonda-postgres-preflight.ts:132:            return { esquemaVerificado: true, catalogoVacio: true };
    scripts/testing\sonda-postgres-preflight.ts:135:        cerrar() {
    scripts/testing\sonda-postgres-preflight.ts:198:    async function cerrar(): Promise<'confirmado' | 'incierto'> {
    scripts/testing\sonda-postgres-preflight.ts:201:        cierre = Promise.resolve().then(() => cliente.cerrar()).catch(() => 'incierto');
    scripts/testing\sonda-postgres-preflight.ts:211:      try { await cerrar(); } catch { /* El error exterior conserva diagnóstico genérico. */ }
    scripts/testing\sonda-postgres-preflight.ts:225:          try { await cerrar(); } catch { /* El fallo se comunica sin datos del transporte. */ }
    scripts/testing\sonda-postgres-preflight.ts:233:          if (evidencia?.esquemaVerificado !== true || evidencia.catalogoVacio !== true) {
    scripts/testing\sonda-postgres-preflight.ts:235:            try { await cerrar(); } catch { /* El preflight rechazará el estado incierto. */ }
    scripts/testing\sonda-postgres-preflight.ts:238:          return { esquemaVerificado: true, catalogoVacio: true };
    scripts/testing\sonda-postgres-preflight.ts:241:          try { await cerrar(); } catch { /* El error exterior es genérico. */ }
    scripts/testing\sonda-postgres-preflight.ts:245:      cerrar,
    scripts/testing\control-piloto-docker.ts:10:import { seleccionPilotoDocker } from './supervisor-piloto-docker';
    scripts/testing\control-piloto-docker.ts:56:const propositos = ['preparacion', 'peticion', 'persistencia', 'limpieza'];
    scripts/testing\control-piloto-docker.ts:99:  const { ejecutarParticipanteCatalogoPostgres } = await import('./caso-piloto-catalogo');
    scripts/testing\control-piloto-docker.ts:142:  let catalogoVacio = false;
    scripts/testing\control-piloto-docker.ts:152:        if (sesion) await sesion.cerrar();
    scripts/testing\control-piloto-docker.ts:164:          const catalogo = await sonda.leerCatalogo();
    scripts/testing\control-piloto-docker.ts:165:          if (!observada || catalogo?.esquemaVerificado !== true || catalogo.catalogoVacio !== true) throw fallo();
    scripts/testing\control-piloto-docker.ts:166:          resultado = { observada, catalogo };
    scripts/testing\control-piloto-docker.ts:168:          if (await sonda.cerrar() !== 'confirmado') throw fallo();
    scripts/testing\control-piloto-docker.ts:201:            !Array.isArray(mensaje.plan.seleccion) || mensaje.plan.seleccion.length !== 1 ||
    scripts/testing\control-piloto-docker.ts:202:            mensaje.plan.seleccion[0] !== seleccionPilotoDocker.archivo ||
    scripts/testing\control-piloto-docker.ts:233:          proceso: identidad, seleccion: [seleccionPilotoDocker.archivo], capacidades: ['leer'],
    scripts/testing\control-piloto-docker.ts:333:      case 'catalogo':
    scripts/testing\control-piloto-docker.ts:335:        catalogoVacio = await sesion.sinOtrosBackends?.() === true;
    scripts/testing\control-piloto-docker.ts:336:        return { vacio: catalogoVacio };
    scripts/testing\control-piloto-docker.ts:338:        if (!sesion || (hijo && (!drenajeConfirmado || !catalogoVacio))) throw fallo();
    scripts/testing\control-piloto-docker.ts:341:      case 'cerrar':
    scripts/testing\control-piloto-docker.ts:343:        await sesion.cerrar();
    scripts/testing\control-piloto-docker.ts:365:    if (sesion) await sesion.cerrar().catch(() => { throw fallo(); });
    scripts/testing\participante-pedidos.ts:35:        errores.push(new Error('Se observó un caso no autorizado o incompleto en la selección de pedidos.'));
    scripts/testing\participante-pedidos.ts:41:    if (pendientes.size) errores.push(new Error('La selección reservada de pedidos no ejecutó todos sus casos.'));
    scripts/testing\participante-pedidos.ts:42:    if (errores.length) throw new AggregateError(errores, 'Falló la selección reservada de pedidos.');
    scripts/testing\cierre-reserva.ts:54:  cerrarHijo(): Promise<IdentidadProceso | undefined>;
    scripts/testing\cierre-reserva.ts:55:  cerrarArbol(): Promise<EvidenciaArbol>;
    scripts/testing\cierre-reserva.ts:56:  cerrarListeners(): Promise<ConfirmacionCierre>;
    scripts/testing\cierre-reserva.ts:57:  cerrarPools(): Promise<ConfirmacionCierre>;
    scripts/testing\cierre-reserva.ts:58:  cerrarConexiones(): Promise<ConfirmacionCierre>;
    scripts/testing\cierre-reserva.ts:64:    cerrar(cancelacion?: AbortSignal): Promise<ConfirmacionCierre>;
    scripts/testing\cierre-reserva.ts:81:    readonly catalogo: CatalogoCierre;
    scripts/testing\cierre-reserva.ts:132:function catalogoSinActividad(catalogo: CatalogoCierre): boolean {
    scripts/testing\cierre-reserva.ts:133:  return catalogo?.visibilidad === 'completa' && catalogo.actividad === 'ninguna' &&
    scripts/testing\cierre-reserva.ts:134:    Array.isArray(catalogo.activos) && catalogo.activos.length === 0;
    scripts/testing\cierre-reserva.ts:143:        evidencia.residuos === 'resueltos' && catalogoSinActividad(evidencia.catalogo);
    scripts/testing\cierre-reserva.ts:221:            paso(() => puertos.cerrarListeners()), paso(() => puertos.cerrarConexiones()),
    scripts/testing\cierre-reserva.ts:222:            paso(() => puertos.cerrarPools()), paso(() => puertos.cerrarHijo()), paso(() => puertos.cerrarArbol()),
    scripts/testing\cierre-reserva.ts:226:          if (!catalogoSinActividad(await paso(() => puertos.inspeccionarCatalogo(marca)))) return retenida;
    scripts/testing\cierre-reserva.ts:230:          if (await paso(() => sesion.cerrar(senal)) !== 'confirmado') return retenida;
    scripts/testing\sesion-control.ts:166:  function cerrar(): Promise<void> {
    scripts/testing\sesion-control.ts:187:    try { await cerrar(); } catch { /* La apertura sigue sin estar acreditada. */ }
    scripts/testing\sesion-control.ts:292:    cerrar,
    scripts/testing\bootstrap-reserva.ts:5:export type CapacidadParticipante = 'leer' | 'preparar' | 'escuchar';
    scripts/testing\bootstrap-reserva.ts:23:  readonly seleccion: readonly string[];
    scripts/testing\bootstrap-reserva.ts:60:  cargarSuite(seleccion: readonly string[]): Promise<void>;
    scripts/testing\bootstrap-reserva.ts:67:  readonly seleccion: readonly string[];
    scripts/testing\bootstrap-reserva.ts:72:  readonly seleccionReservada: readonly string[];
    scripts/testing\bootstrap-reserva.ts:80:  readonly seleccion: readonly string[];
    scripts/testing\bootstrap-reserva.ts:102:    identificadorExplicito(participante.proceso.inicio) && listaExplicita(participante.seleccion) &&
    scripts/testing\bootstrap-reserva.ts:103:    participante.seleccion.length > 0 && listaExplicita(participante.capacidades) &&
    scripts/testing\bootstrap-reserva.ts:105:      capacidad === 'leer' || capacidad === 'preparar' || capacidad === 'escuchar');
    scripts/testing\bootstrap-reserva.ts:112:    esperado.proceso.inicio === recibido.proceso.inicio && mismaSeleccion(esperado.seleccion, recibido.seleccion) &&
    scripts/testing\bootstrap-reserva.ts:123:    seleccion: Object.freeze([...solicitud.seleccion]),
    scripts/testing\bootstrap-reserva.ts:194:    await efectos.cargarSuite(esperado.seleccion);
    scripts/testing\bootstrap-reserva.ts:202:  const { entorno, heredado, seleccion, precargas } = entrada;
    scripts/testing\bootstrap-reserva.ts:205:      !listaExplicita(seleccion) || seleccion.length === 0 || !listaExplicita(politica.seleccionReservada) ||
    scripts/testing\bootstrap-reserva.ts:206:      !mismaSeleccion(politica.seleccionReservada, seleccion) || !listaExplicita(precargas) ||
    scripts/testing\bootstrap-reserva.ts:230:    const { recorrido, entorno, seleccion, precargas } = entrada;
    scripts/testing\bootstrap-reserva.ts:241:    return await lanzar({ recorrido, entorno: { ...entorno }, seleccion: [...seleccion], precargas: [...precargas] });
    scripts/testing\caso-piloto-catalogo.ts:10:import { seleccionPilotoDocker } from './supervisor-piloto-docker';
    scripts/testing\caso-piloto-catalogo.ts:13:const { archivo, caso: nombreCaso } = seleccionPilotoDocker;
    scripts/testing\caso-piloto-catalogo.ts:23:const capacidades = ['preparacion', 'peticion', 'persistencia', 'limpieza'] as const;
    scripts/testing\caso-piloto-catalogo.ts:29:  preparacion: Fachada, persistencia: Fachada, limpieza: Fachada,
    scripts/testing\caso-piloto-catalogo.ts:31:  preparacion: Query; persistencia: Query; limpieza: Query;
    scripts/testing\caso-piloto-catalogo.ts:35:  let preparado = false;
    scripts/testing\caso-piloto-catalogo.ts:41:    async preparacion<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []) {
    scripts/testing\caso-piloto-catalogo.ts:42:      if (!verificadoVacio || preparado || normalizar(sql) !== normalizar(insertar) || parametros.length !== 11) throw negar();
    scripts/testing\caso-piloto-catalogo.ts:45:      preparado = true;
    scripts/testing\caso-piloto-catalogo.ts:46:      const resultado = await preparacion.query(insertar, [...parametros]);
    scripts/testing\caso-piloto-catalogo.ts:58:      if (sql === vacio && !preparado && parametros.length === 0) {
    scripts/testing\caso-piloto-catalogo.ts:90:  if (process.env.NODE_ENV !== 'test' || entrada.solicitud.seleccion.length !== 1 ||
    scripts/testing\caso-piloto-catalogo.ts:91:    entrada.solicitud.seleccion[0] !== archivo || entrada.solicitud.capacidades.length !== 1 ||
    scripts/testing\caso-piloto-catalogo.ts:111:        const preparacion = crearPoolReservado({ ...base, proposito: 'preparacion' });
    scripts/testing\caso-piloto-catalogo.ts:114:        for (const recurso of [preparacion, persistencia, limpieza]) cierres.push(() => recurso.end());
    scripts/testing\caso-piloto-catalogo.ts:115:        const caso = await import('../../tests/integration/catalogo-variedades.integration.test');
    scripts/testing\caso-piloto-catalogo.ts:129:        const consultas = consultasCasoCatalogo(preparacion, persistencia, limpieza);
    scripts/testing\caso-piloto-catalogo.ts:131:          preparacion: consultas.preparacion as Pool['query'],
    scripts/testing\caso-piloto-catalogo.ts:141:  for (const cerrar of cierres) {
    scripts/testing\caso-piloto-catalogo.ts:142:    try { await cerrar(); } catch (error: unknown) { errores.push(error); }
    ✓ • 119ms

## Activity

    $ Get-Content -Encoding utf8 openspec/changes/adopcion-reserva-limpieza-pedidos/proposal.md,openspec/changes/adopcion-reserva-limpieza-pedidos/design.md,openspec/changes/adopcion-reserva-limpieza-pedidos/specs/limpieza-pedidos-test/spec.md,openspec/changes/adopcion-reserva-limpieza-pedidos/tasks.md
    ## Why

    La corrección de limpieza individual de CA-19 y CA-20 requiere acreditar efectivamente las garantías de exclusividad exigidas por CA-10.

    La infraestructura de reserva exclusiva proporciona mecanismos de acreditación y control de operaciones, pero su adopción por estos consumidores requiere un cambio coordinado e independiente conforme a las tareas 1.2 y 3.3 de reserva-exclusiva-testing.

    ## What Changes

    - Vincular CA-19 y CA-20 con el proveedor reservado y el participante autorizado.
    - Comprobar la vigencia de la reserva antes de las operaciones afectadas.
    - Preservar la identidad efectiva, los privilegios y las garantías de propiedad durante la limpieza.
    - Completar las regresiones aisladas existentes y añadir las necesarias para acreditar la adopción.
    - Mantener bloqueadas las ejecuciones reales hasta completar las condiciones de integración y acreditación.

    ## Impact

    - Affected specs: limpieza-pedidos-test.
    - Affected code: tests/pedidos.test.ts, tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts y módulos específicos de adopción del proveedor reservado.
    - Dependencies: correccion-limpieza-pedidos-test y reserva-exclusiva-testing.
    - Coordinación requerida: E, A y C.
    - Fuera de alcance: cambios en la aplicación, auxiliares compartidos, selecciones del runner y otras suites de seguridad.
    - No se habilitan ejecuciones reales, reset, seed ni recuperación de reservas mediante este cambio.
    ## Contexto

    CA-10 exige interrumpir las escrituras afectadas cuando no se acreditan exclusividad, identidad efectiva o privilegios autorizados.

    La infraestructura de reserva exclusiva distingue los propósitos de preparación, petición, persistencia y limpieza. El piloto de catálogo constituye un antecedente, pero su selección y adaptador específicos no autorizan automáticamente otros consumidores.

    ## Objetivos

    - Completar la acreditación efectiva de CA-19 y CA-20.
    - Reutilizar los mecanismos reales de reserva y control de operaciones.
    - Conservar los casos REST, sus datos, aserciones y subcasos.
    - Mantener el aislamiento de las regresiones Vitest.

    ## Decisiones propuestas

    ### 1. Acreditación efectiva

    El consumidor deberá obtener la acreditación desde el proveedor reservado asociado al participante y destino autorizados.

    NODE_ENV, variables de entorno, nombres de bases, identidad del rol o una conexión exitosa no constituyen por sí solos evidencia suficiente de exclusividad.

    La interfaz concreta deberá acordarse durante la revisión del cambio. No se admitirán mecanismos alternativos que omitan la autoridad de la reserva.

    ### 2. Control de operaciones

    La acreditación deberá mantenerse vigente antes de la preparación, petición y limpieza.

    Las operaciones deberán utilizar conexiones y capacidades autorizadas para su propósito. Las comprobaciones de identidad y privilegios deberán corresponder al cliente efectivo.

    La limpieza transaccional conservará el mismo cliente durante la comprobación de propiedad, borrado individual y verificación final.

    Ante pérdida de garantías se impedirán nuevas operaciones afectadas. Si existe incertidumbre sobre una escritura enviada, se conservará la barrera y se informará el riesgo.

    ### 3. Integración del consumidor

    La adopción deberá instalar las guardas correspondientes antes de importar módulos que construyan conexiones o ejecuten operaciones.

    Se mantendrán las selecciones existentes. Cualquier modificación adicional del runner o de contratos compartidos requerirá aprobación independiente.

    No se habilitarán modalidades heredadas que carezcan de acreditación.

    ### 4. Pruebas aisladas

    Se reutilizará el RED existente del commit c035873.

    Las nuevas regresiones deberán ejercitar el mecanismo real de acreditación mediante puertos simulados, sin conexiones, sockets ni aplicación real.

    Se preservará el aislamiento de la VM y el comportamiento de los hooks de los grupos y subcasos.

    No se sustituirá la acreditación por una función que siempre confirme éxito.

    ### 5. Validación operativa

    El GREEN aislado no habilita las ejecuciones reales.

    La validación operativa requiere integrar las correcciones, acreditar el perfil autorizado y verificar el ciclo completo de reserva y cierre.

    Las reservas retenidas permanecerán bajo el procedimiento de recuperación supervisada correspondiente.

    ## Riesgos

    - Acreditación ficticia que permita escrituras sin exclusividad.
    - Uso de conexiones distintas de las verificadas.
    - Pérdida de garantías entre comprobación y operación.
    - Alteración involuntaria de casos históricos o auxiliares compartidos.
    - Confusión entre evidencia aislada y validación operativa.

    Ante incertidumbre se mantendrá el bloqueo de ejecución y se conservarán los diagnósticos.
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
    ## 1. Revisión y aprobación

    - [ ] 1.1 Revisar y aprobar el cambio con E, A y C e integrar la especificación en dev antes de implementar.
    - [ ] 1.2 Acordar la interfaz de acreditación, las capacidades por propósito, la selección autorizada y la estrategia de integración con reserva-exclusiva-testing.
    - [ ] 1.3 Confirmar que se mantienen los casos REST, auxiliares compartidos y selecciones existentes, así como el bloqueo de ejecuciones reales.

    ## 2. TDD aislado

    - [ ] 2.1 Reutilizar la evidencia RED de c035873 y revisar los dobles existentes sin modificar las aserciones funcionales.
    - [ ] 2.2 Añadir regresiones CA-AD-1 a CA-AD-6 mediante mecanismos reales de acreditación y puertos simulados.
    - [ ] 2.3 Registrar resultados iniciales auténticos, distinguir fallos funcionales de instrumentación y conservar el aislamiento.

    ## 3. Implementación

    - [ ] 3.1 Implementar la interfaz de adopción aprobada utilizando el proveedor reservado y el participante autorizado.
    - [ ] 3.2 Conectar CA-10 de correccion-limpieza-pedidos-test con la acreditación efectiva.
    - [ ] 3.3 Completar CA-19 y ambos subcasos de CA-20, preservando propiedad, limpieza individual, transacción y errores.
    - [ ] 3.4 Verificar la pérdida de garantías antes y después de operaciones, manteniendo la barrera ante incertidumbre.

    ## 4. Verificación aislada e integración

    - [ ] 4.1 Ejecutar las regresiones aisladas de adopción y las existentes de CA-4 a CA-10 con las guardas vigentes.
    - [ ] 4.2 Ejecutar npm run typecheck y git diff --check.
    - [ ] 4.3 Revisar los cambios con E, A y C y registrar las evidencias RED y GREEN.
    - [ ] 4.4 Integrar las correcciones mediante PR revisado y mantener bloqueadas las ejecuciones reales no acreditadas.

    ## 5. Validación operativa

    - [ ] 5.1 Confirmar el perfil autorizado y la acreditación completa del ciclo de reserva y cierre.
    - [ ] 5.2 Verificar CA-19, CA-20 y las regresiones correspondientes conforme a correccion-limpieza-pedidos-test.
    - [ ] 5.3 Registrar resultados y limitaciones, coordinar con C y habilitar únicamente las ejecuciones expresamente aprobadas.
    ✓ • 146ms

## Activity

    $ rg -n 'AUTORIZ|custodia|entrada-piloto|WSL' docs/base-testing.md scripts/testing/entrada-piloto-docker.ts scripts/testing/transporte-comandos-docker.ts; rg -n 'listen|pool|^import' tests/pedidos.test.ts src/app.ts src/db.ts
    scripts/testing/entrada-piloto-docker.ts:8:import { crearCustodiaRegistroHostLinux } from './custodia-registro-piloto';
    scripts/testing/entrada-piloto-docker.ts:366:  const fallo = () => new Error('Falta acreditar la custodia del contexto Docker Desktop del piloto.');
    scripts/testing/entrada-piloto-docker.ts:390:      aprobado.alcance !== 'custodia-daemon-y-credenciales' ||
    scripts/testing/entrada-piloto-docker.ts:456:    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto>');
    scripts/testing/entrada-piloto-docker.ts:466:      console.error('El piloto no pudo confirmar el recorrido. Revisar la custodia y las reservas persistentes.');
    docs/base-testing.md:176:### Piloto reservado de catálogo en Ubuntu WSL 2
    docs/base-testing.md:182:node --import tsx scripts/testing/entrada-piloto-docker.ts "$HOME/.config/origen/piloto-autoridad.json" "$HOME/.local/state/origen/piloto-reservas"
    docs/base-testing.md:190:  El endpoint debe ser el socket Unix local de Docker Desktop en WSL.
    docs/base-testing.md:194:- `alcance` con el valor `custodia-daemon-y-credenciales`.
    src/app.ts:1:import fs from 'fs';
    src/app.ts:2:import path from 'path';
    src/app.ts:3:import express from 'express';
    src/app.ts:4:import type { ErrorRequestHandler, Express } from 'express';
    src/app.ts:5:import helmet from 'helmet';
    src/app.ts:6:import { expressMiddleware } from '@apollo/server/express4';
    src/app.ts:8:import config from './config';
    src/app.ts:9:import { rutaNoEncontrada, manejadorErrores } from './middleware/errores';
    src/app.ts:10:import authRoutes from './routes/auth.routes';
    src/app.ts:11:import productosRoutes from './routes/productos.routes';
    src/app.ts:12:import pedidosRoutes from './routes/pedidos.routes';
    src/app.ts:13:import reportesRoutes from './routes/reportes.routes';
    src/app.ts:14:import comentariosRoutes from './routes/comentarios.routes';
    src/app.ts:15:import adminRoutes from './routes/admin.routes';
    src/app.ts:16:import debugRoutes from './routes/debug.routes';
    src/app.ts:17:import { crearContexto } from './graphql/contexto';
    src/app.ts:18:import { resolvers } from './graphql/resolvers';
    src/app.ts:19:import { errorConMensajeFijo } from './graphql/seguridad';
    src/app.ts:20:import { crearServidor } from './graphql/servidor';
    src/app.ts:21:import type { ResolversGraphQL } from './graphql/servidor';
    src/db.ts:1:import { Pool, type QueryResult, type QueryResultRow } from 'pg';
    src/db.ts:2:import config from './config';
    src/db.ts:3:import { fijarProveedorReservado } from './testing/proveedor-conexiones-reservadas';
    src/db.ts:5:export const pool = fijarProveedorReservado() ?? new Pool({
    src/db.ts:15:pool.on('error', (err) => {
    src/db.ts:16:  if (config.nodeEnv === 'test') console.error('[db] Error en el pool de pruebas.');
    src/db.ts:17:  else console.error('[db] error inesperado en el pool:', err.message);
    src/db.ts:32:  return pool.query<T>(text, params);
    tests/pedidos.test.ts:1:import { test, before, after, describe } from 'node:test';
    tests/pedidos.test.ts:2:import assert from 'node:assert/strict';
    tests/pedidos.test.ts:3:import { randomBytes } from 'node:crypto';
    tests/pedidos.test.ts:4:import * as db from '../src/db';
    tests/pedidos.test.ts:5:import { obtenerReservaPedidos, seleccionReservadaPedidos } from './adopcion-reserva-pedidos';
    tests/pedidos.test.ts:6:import { agente, prepararBase, postConToken, patchConToken, productoPorNombre } from './helpers';
    ✓ • 153ms

## Activity

    $ Get-Content scripts/testing/control-piloto-docker.ts
    import type { Readable, Writable } from 'node:stream';
    import { platform } from 'node:process';
    import { fork, type ChildProcess } from 'node:child_process';
    import { readFile, readdir } from 'node:fs/promises';
    import { lookup } from 'node:dns/promises';
    import { setTimeout as esperar } from 'node:timers/promises';
    import { stop as detenerEsbuild } from 'esbuild';
    import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
    import { acreditarParticipante, type IdentidadProceso, type SolicitudParticipante } from './bootstrap-reserva';
    import { seleccionPilotoDocker } from './supervisor-piloto-docker';
    import { conectarSesionControl, type SesionControlVerificable } from './sesion-control';
    import { abrirSondaPostgresPreflight, crearPuertosPgSondaPreflight } from './sonda-postgres-preflight';
    import { crearPuertosPostgresSesionControl } from './transporte-postgres-sesion-control';

    const maxMensaje = 32 * 1024;
    const clave = [0x454245, 1] as const;

    function fallo(): Error {
      return new Error('El canal del control piloto no pudo confirmarse.');
    }

    export function objeto(valor: unknown): valor is Record<string, unknown> {
      return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
    }

    export async function* mensajesPiloto(entrada: Readable): AsyncGenerator<unknown> {
      entrada.setEncoding('utf8');
      let pendiente = '';
      for await (const fragmento of entrada) {
        if (typeof fragmento !== 'string') throw fallo();
        const lineas = fragmento.split('\n');
        for (let i = 0; i < lineas.length; i++) {
          pendiente += lineas[i];
          if (Buffer.byteLength(pendiente) > maxMensaje) throw fallo();
          if (i === lineas.length - 1) break;
          yield JSON.parse(pendiente) as unknown;
          pendiente = '';
        }
      }
      if (pendiente !== '') throw fallo();
    }

    export function escribirPiloto(salida: Writable, mensaje: object): Promise<void> {
      const texto = JSON.stringify(mensaje);
      if (Buffer.byteLength(texto) > maxMensaje) return Promise.reject(fallo());
      return new Promise((resolve, reject) => salida.write(texto + '\n', error => error ? reject(fallo()) : resolve()));
    }

    async function identidadLinux(pid: number): Promise<IdentidadProceso> {
      const stat = await readFile(`/proc/${pid}/stat`, 'utf8');
      const campos = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      if (!stat.startsWith(`${pid} (`) || !/^\d+$/.test(campos[19]) || campos[0] === 'Z') throw fallo();
      return { pid, inicio: campos[19] };
    }

    const propositos = ['preparacion', 'peticion', 'persistencia', 'limpieza'];

    async function ejecutarHijoPiloto() {
      if (!process.send) throw fallo();
      const perdido = new AbortController();
      const enviar = (mensaje: object) => process.send?.(mensaje, error => { if (error) perdido.abort(); });
      process.once('disconnect', () => perdido.abort());
      const configuracion = await new Promise<unknown>((resolve, reject) => {
        process.once('message', resolve);
        perdido.signal.addEventListener('abort', () => reject(fallo()), { once: true });
      });
      if (!objeto(configuracion) || configuracion.tipo !== 'ejecutar' || !objeto(configuracion.solicitud) ||
          !objeto(configuracion.inventario)) throw fallo();
      const solicitud = configuracion.solicitud as unknown as SolicitudParticipante;
      const inventario: InventarioDocker = configuracion.inventario;
      const identidad = await identidadLinux(process.pid);
      const ruta = inventario.ruta;
      if (solicitud.proceso.pid !== identidad.pid || solicitud.proceso.inicio !== identidad.inicio ||
          !ruta || !process.env.DB_PASSWORD) throw fallo();

      const pendientes = new Map<number, (valido: boolean) => void>();
      let id = 0;
      process.on('message', (mensaje: unknown) => {
        if (!objeto(mensaje) || typeof mensaje.id !== 'number' || !pendientes.has(mensaje.id)) {
          perdido.abort();
          return;
        }
        pendientes.get(mensaje.id)?.(mensaje.autorizado === true);
        pendientes.delete(mensaje.id);
      });
      perdido.signal.addEventListener('abort', () => {
        for (const responder of pendientes.values()) responder(false);
        pendientes.clear();
      }, { once: true });
      function autorizar(proposito: string) {
        if (perdido.signal.aborted) return Promise.resolve(false);
        const correlacion = ++id;
        return new Promise<boolean>(resolve => {
          const reloj = setTimeout(() => perdido.abort(), 5000);
          pendientes.set(correlacion, valido => { clearTimeout(reloj); resolve(valido); });
          enviar({ id: correlacion, proposito });
        });
      }
      const { ejecutarParticipanteCatalogoPostgres } = await import('./caso-piloto-catalogo');
      await ejecutarParticipanteCatalogoPostgres({ solicitud, entorno: process.env }, {
        desconexion: perdido.signal,
        async solicitar() {
          return await autorizar('acreditar') ? { aceptada: true, participante: solicitud } : { aceptada: false };
        },
      }, inventario, process.env.DB_PASSWORD, {
        contexto: { ejecucion: solicitud.ejecucion, participante: String(process.pid), destino: solicitud.destino, ruta, usuario: 'origen_test_app' },
        acreditarParticipante: () => autorizar('vigencia'),
        puertos: {
          sesion: {
            perdida: perdido.signal,
            invalidar: () => perdido.abort(),
            async comprobar({ proposito }) { return await autorizar(proposito) ? 'vigente' : 'denegado'; },
          },
          retenerBarrera: () => perdido.abort(),
          diagnosticar() { /* El resultado fallido se devuelve sin SQL, filas ni secretos. */ },
        },
      });
      if (perdido.signal.aborted) throw fallo();
    }

    // La entrada procede del proceso del host unido a stdin mediante Docker. El
    // servicio no escucha en la red y no acepta comandos SQL ni credenciales por RPC.
    export async function servirControlPiloto(entrada: Readable, salida: Writable, entorno: NodeJS.ProcessEnv): Promise<void> {
      const passwordExplicita = entorno.DB_PASSWORD;
      if (entorno.NODE_ENV !== 'test' || entorno.DB_USER !== 'origen_test_app' ||
        entorno.DB_NAME !== 'origen_test' || entorno.DB_PORT !== '5432' || entorno.DB_HOST !== 'db-test' ||
        !passwordExplicita || passwordExplicita.trim() !== passwordExplicita) throw fallo();
      const password: string = passwordExplicita;

      let sesion: SesionControlVerificable | undefined;
      let sondeado: string | undefined;
      let inventarioAcreditado: InventarioDocker | undefined;
      let siguiente = 1;
      let cerrado = false;
      let hijo: ChildProcess | undefined;
      let salidaHijo: Promise<{ codigo: number | null; senal: NodeJS.Signals | null }> | undefined;
      let finHijo: Awaited<typeof salidaHijo>;
      let solicitudHijo: SolicitudParticipante | undefined;
      let ejecutando = false;
      let trabajoBloqueado = false;
      let drenajeConfirmado = false;
      let catalogoVacio = false;
      async function atender(mensaje: Record<string, unknown>): Promise<object> {
        if (mensaje.tipo === 'inicio') {
          if (siguiente !== 2 || platform !== 'linux') throw fallo();
          return { listo: true };
        }
        if (siguiente <= 2 || (cerrado && mensaje.tipo !== 'salir')) throw fallo();
        const inventario: InventarioDocker | undefined = objeto(mensaje.inventario) ? mensaje.inventario : undefined;
        switch (mensaje.tipo) {
          case 'salir':
            if (sesion) await sesion.cerrar();
            sesion = undefined;
            return { fin: true };
          case 'resolver':
            if (sondeado || sesion) throw fallo();
            return { ips: [...new Set((await lookup('db-test', { all: true, family: 4 })).map(({ address }) => address))] };
          case 'sonda': {
            if (!inventario || sesion || sondeado) throw fallo();
            const sonda = await abrirSondaPostgresPreflight(inventario, { usuario: 'origen_test_app', password }, crearPuertosPgSondaPreflight());
            let resultado;
            try {
              const observada = await sonda.observarSesion();
              const catalogo = await sonda.leerCatalogo();
              if (!observada || catalogo?.esquemaVerificado !== true || catalogo.catalogoVacio !== true) throw fallo();
              resultado = { observada, catalogo };
            } finally {
              if (await sonda.cerrar() !== 'confirmado') throw fallo();
            }
            sondeado = JSON.stringify(inventario);
            return resultado;
          }
          case 'abrir': {
            if (!inventario?.destino || !inventario.ruta || !sondeado ||
              sesion || JSON.stringify(inventario) !== sondeado ||
              inventario.ruta.host !== entorno.DB_HOST || inventario.destino.base !== entorno.DB_NAME) throw fallo();
            sesion = await conectarSesionControl({
              destino: inventario.destino, ruta: inventario.ruta, usuario: 'origen_test_app', password,
            }, crearPuertosPostgresSesionControl(inventario));
            inventarioAcreditado = inventario;
            return { valido: await sesion.validarDestino(inventario.destino), backend: sesion.identidadBackend() };
          }
          case 'bloquear':
            if (!sesion) throw fallo();
            return { propio: await sesion.intentarBloqueo(clave) };
          case 'vigilar':
            if (!sesion) throw fallo();
            await sesion.verificarBloqueo();
            return { vigente: !sesion.perdida.aborted };
          case 'lanzar': {
            if (!sesion || hijo || !inventarioAcreditado?.destino || !objeto(mensaje.plan) ||
                !objeto(mensaje.marca) || !objeto(mensaje.marca.destino) ||
                mensaje.marca.ejecucion !== mensaje.plan.ejecucion ||
                typeof mensaje.marca.revision !== 'string' || !mensaje.marca.revision.trim() ||
                mensaje.marca.destino.instancia !== inventarioAcreditado.destino.instancia ||
                mensaje.marca.destino.base !== inventarioAcreditado.destino.base ||
                !objeto(mensaje.plan.destino) || typeof mensaje.plan.ejecucion !== 'string' ||
                mensaje.plan.ejecucion !== inventarioAcreditado.proyecto || mensaje.plan.modo !== 'test' ||
                mensaje.plan.destino.instancia !== inventarioAcreditado.destino.instancia ||
                mensaje.plan.destino.base !== inventarioAcreditado.destino.base ||
                !Array.isArray(mensaje.plan.seleccion) || mensaje.plan.seleccion.length !== 1 ||
                mensaje.plan.seleccion[0] !== seleccionPilotoDocker.archivo ||
                !Array.isArray(mensaje.plan.capacidades) || mensaje.plan.capacidades.length !== 1 ||
                mensaje.plan.capacidades[0] !== 'leer') throw fallo();
            await sesion.verificarBloqueo();
            const control = sesion;
            const proceso = fork(__filename, ['--participante'], {
              execArgv: ['--import', 'tsx'],
              env: {
                NODE_ENV: 'test', DB_HOST: entorno.DB_HOST, DB_PORT: entorno.DB_PORT,
                DB_NAME: entorno.DB_NAME, DB_USER: entorno.DB_USER, DB_PASSWORD: password,
              },
              stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
            });
            hijo = proceso;
            salidaHijo = new Promise(resolve => {
              proceso.on('error', () => { trabajoBloqueado = true; });
              proceso.once('close', (codigo, senal) => {
                finHijo = { codigo, senal };
                resolve(finHijo);
              });
            });
            const desconexion = new AbortController();
            proceso.once('disconnect', () => desconexion.abort());
            control.perdida.addEventListener('abort', () => {
              trabajoBloqueado = true;
              if (proceso.connected) proceso.disconnect();
            }, { once: true });
            if (!proceso.pid || !proceso.connected) throw fallo();
            const identidad = await identidadLinux(proceso.pid);
            const solicitud: SolicitudParticipante = {
              ejecucion: mensaje.plan.ejecucion, destino: inventarioAcreditado.destino, modo: 'test',
              proceso: identidad, seleccion: [seleccionPilotoDocker.archivo], capacidades: ['leer'],
            };
            solicitudHijo = solicitud;
            const canal = { etiqueta: String(proceso.pid), desconexion: desconexion.signal };
            let registrado = false;
            let ultimo = 0;
            let turno = Promise.resolve();
            proceso.on('message', (peticion: unknown) => {
              turno = turno.then(async () => {
                if (!objeto(peticion) || peticion.id !== ++ultimo || typeof peticion.proposito !== 'string') throw fallo();
                const proposito = peticion.proposito;
                let autorizado = false;
                if (!trabajoBloqueado && ejecutando && proceso.connected) {
                  const actual = await identidadLinux(identidad.pid);
                  await control.verificarBloqueo();
                  if (actual.inicio === identidad.inicio && !trabajoBloqueado && !control.perdida.aborted) {
                    if (proposito === 'acreditar' && !registrado) {
                      autorizado = acreditarParticipante({
                        marcaPropia: true, bloqueoVigente: true, asignado: { ...solicitud, canal },
                      }, canal, solicitud, {
                        estado: () => 'activo',
                        registrar() { registrado = true; },
                      }).aceptada;
                    } else {
                      autorizado = registrado && (proposito === 'vigencia' || propositos.includes(proposito));
                    }
                  }
                }
                if (proceso.connected) proceso.send({ id: peticion.id, autorizado }, error => {
                  if (error) trabajoBloqueado = true;
                });
              }).catch(() => {
                trabajoBloqueado = true;
                if (proceso.connected) proceso.disconnect();
              });
            });
            return { proceso: identidad };
          }
          case 'ejecutar':
            if (!sesion || !hijo?.connected || !solicitudHijo || ejecutando || trabajoBloqueado) throw fallo();
            await sesion.verificarBloqueo();
            ejecutando = true;
            await new Promise<void>((resolve, reject) => hijo?.send(
              { tipo: 'ejecutar', solicitud: solicitudHijo, inventario: inventarioAcreditado },
              error => error ? reject(fallo()) : resolve(),
            ));
            return { iniciado: true };
          case 'estado':
            return { terminado: !!finHijo, exitoso: ejecutando && finHijo?.codigo === 0 && finHijo.senal === null };
          case 'drenar': {
            trabajoBloqueado = true;
            if (!hijo || !solicitudHijo || !salidaHijo) throw fallo();
            if (hijo.connected) hijo.disconnect();
            const fin = await salidaHijo;
            drenajeConfirmado = false;
            if (ejecutando && fin.codigo === 0 && fin.senal === null) {
              // tsx puede dejar vivo el servicio esbuild del propio control.
              // Su API pide la parada, pero la salida se comprueba en /proc.
              await detenerEsbuild();
              const limite = performance.now() + 500;
              for (;;) {
                const procesos = (await readdir('/proc')).filter(
                  nombre => /^[0-9]+$/.test(nombre) && nombre !== String(process.pid),
                );
                let otros = false;
                for (const pid of procesos) {
                  try {
                    const stat = await readFile('/proc/' + pid + '/stat', 'utf8');
                    const cierre = stat.lastIndexOf(')');
                    const campos = stat.slice(cierre + 2).split(' ');
                    const identidadValida = [
                      stat.startsWith(pid + ' ('),
                      cierre >= pid.length + 2,
                      stat[cierre + 1] === ' ',
                      /^[0-9]+$/.test(campos[19]),
                    ].every(Boolean);
                    // Solo un zombie identificado se considera terminado.
                    if (!identidadValida) {
                      otros = true;
                      break;
                    }
                    if (campos[0] !== 'Z') {
                      otros = true;
                      break;
                    }
                  } catch {
                    otros = true;
                    break;
                  }
                }
                if (!otros) {
                  drenajeConfirmado = true;
                  break;
                }
                if (performance.now() >= limite) break;
                await esperar(25);
              }
            }
            return { confirmado: drenajeConfirmado, proceso: solicitudHijo.proceso };
          }
          case 'catalogo':
            if (!sesion || !drenajeConfirmado) throw fallo();
            catalogoVacio = await sesion.sinOtrosBackends?.() === true;
            return { vacio: catalogoVacio };
          case 'liberar':
            if (!sesion || (hijo && (!drenajeConfirmado || !catalogoVacio))) throw fallo();
            await sesion.liberarBloqueo();
            return { liberado: true };
          case 'cerrar':
            if (!sesion) throw fallo();
            await sesion.cerrar();
            sesion = undefined;
            cerrado = true;
            return { cerrado: true };
          default: throw fallo();
        }
      }
      try {
        for await (const mensaje of mensajesPiloto(entrada)) {
          if (!objeto(mensaje) || mensaje.id !== siguiente++) throw fallo();
          try {
            const resultado = await atender(mensaje);
            await escribirPiloto(salida, { id: mensaje.id, ok: true, resultado });
            if (mensaje.tipo === 'salir') break;
          } catch {
            await escribirPiloto(salida, { id: mensaje.id, ok: false });
            throw fallo();
          }
        }
      } finally {
        if (hijo?.connected) hijo.disconnect();
        if (hijo && !finHijo && hijo.exitCode === null && hijo.signalCode === null) hijo.kill('SIGTERM');
        if (sesion) await sesion.cerrar().catch(() => { throw fallo(); });
      }
    }

    if (require.main === module) {
      const participante = process.argv[2] === '--participante';
      void (participante ? ejecutarHijoPiloto() : servirControlPiloto(process.stdin, process.stdout, process.env)).catch(() => {
        process.stderr.write('No se pudo mantener el control piloto.\n');
        process.exitCode = 1;
      }).finally(() => {
        if (participante && process.connected) process.disconnect();
        process.stdin.destroy();
      });
    }
    ✓ • 192ms

## Activity

    $ Get-Content tests/adopcion-reserva-pedidos.ts,tests/helpers.ts; rg -n 'Muffin|CREATE TABLE|REFERENCES' docker -g '*.sql'; Get-Content openspec/changes/reserva-exclusiva-testing/design.md
    import { arrancarParticipante, type EntradaParticipante, type CanalParticipante } from '../scripts/testing/bootstrap-reserva';
    import {
      crearPoolReservado, instalarProveedorReservado, type InstalacionProveedorReservado,
    } from '../src/testing/proveedor-conexiones-reservadas';

    type Adopcion = {
      verificar(): Promise<void>;
      persistencia: ReturnType<typeof crearPoolReservado>;
      limpieza: ReturnType<typeof crearPoolReservado>;
      retener(motivo: 'escritura-incierta' | 'propiedad-dudosa'): void;
    };

    let actual: Adopcion | undefined;

    export function seleccionReservadaPedidos(): boolean {
      return actual !== undefined;
    }

    export function obtenerReservaPedidos(): Adopcion {
      if (!actual) throw new Error('No se pudo acreditar la exclusividad de pedidos.');
      return actual;
    }

    export async function arrancarPedidosReservados(
      entrada: EntradaParticipante,
      canal: CanalParticipante,
      instalacion: Omit<InstalacionProveedorReservado, 'proposito'>,
      cargar: () => Promise<void>,
    ) {
      const esperado = entrada.solicitud;
      const { contexto, puertos } = instalacion;
      if (actual || esperado.seleccion.length !== 1 || esperado.seleccion[0] !== 'tests/pedidos.test.ts' ||
          esperado.capacidades.length !== 1 || esperado.capacidades[0] !== 'leer' ||
          contexto.ejecucion !== esperado.ejecucion || contexto.participante !== String(esperado.proceso.pid) ||
          contexto.destino.instancia !== esperado.destino.instancia || contexto.destino.base !== esperado.destino.base ||
          contexto.destino.base !== 'origen_test' || contexto.usuario !== 'origen_test_app' ||
          contexto.capacidades.length !== 3 ||
          !(['peticion', 'persistencia', 'limpieza'] as const).every(p => contexto.capacidades.includes(p))) {
        return { codigoSalida: 1 } as const;
      }
      const perdida = AbortSignal.any([canal.desconexion, puertos.sesion.perdida]);
      async function verificar() {
        if (perdida.aborted || !await instalacion.acreditarParticipante(contexto) || perdida.aborted) {
          throw new Error('Se perdiÃ³ la reserva exclusiva de pedidos.');
        }
      }
      const base = {
        ...instalacion,
        puertos: {
          sesion: {
            perdida,
            comprobar: puertos.sesion.comprobar,
            invalidar: puertos.sesion.invalidar,
          },
          retenerBarrera: puertos.retenerBarrera,
          diagnosticar: puertos.diagnosticar,
        },
      };
      const errores: unknown[] = [];
      const instalado: { recorrido?: Adopcion } = {};
      const salida = await arrancarParticipante(entrada, {
        canal: { desconexion: perdida, solicitar: solicitud => canal.solicitar(solicitud) },
        async instalarGuarda() {
          await verificar();
          instalarProveedorReservado({ ...base, proposito: 'peticion' });
          instalado.recorrido = actual = {
            verificar,
            persistencia: crearPoolReservado({ ...base, proposito: 'persistencia' }),
            limpieza: crearPoolReservado({ ...base, proposito: 'limpieza' }),
            retener: motivo => puertos.retenerBarrera(motivo),
          };
        },
        async cargarSuite() {
          await verificar();
          try { await cargar(); }
          catch (error) { errores.push(error); throw error; }
        },
      });
      const recorrido = instalado.recorrido;
      if (recorrido) {
        actual = undefined;
        for (const pool of [recorrido.persistencia, recorrido.limpieza]) {
          try { await pool.end(); }
          catch (error) {
            errores.push(error);
            try { recorrido.retener('escritura-incierta'); }
            catch (retencion) { errores.push(retencion); }
          }
        }
      }
      if (errores.length === 1) throw errores[0];
      if (errores.length > 1) throw new AggregateError(errores, 'FallÃ³ el recorrido reservado de pedidos o su cierre.');
      return salida;
    }
    import { after } from 'node:test';
    import request from 'supertest';
    import bcrypt from 'bcryptjs';
    import app from '../src/app';
    import * as db from '../src/db';
    import { inicializarBase } from '../src/inicializar';
    import type { ProductoConPrecio, Rol } from '../src/tipos';

    export { app };

    /** Agente de supertest (conserva las cookies entre peticiones). */
    export type Agente = ReturnType<typeof request.agent>;

    /** Cuerpo JSON de una peticiÃ³n. */
    type Cuerpo = Record<string, unknown>;

    // El pool de PostgreSQL mantiene clientes abiertos: sin cerrarlos, el proceso
    // de test queda esperando y la corrida tarda minutos. Se cierra al terminar.
    after(async () => {
      await db.pool.end();
    });

    /**
     * Helpers compartidos por los tests.
     *
     * Los tests son FUNCIONALES: describen el comportamiento esperado del
     * catÃ¡logo, los pedidos y el login. Deben quedar en verde ANTES de las
     * correcciones de seguridad y seguir en verde DESPUÃ‰S de ellas.
     *
     * Para que no se rompan al agregar un token anti-CSRF, el helper busca el
     * token si la aplicaciÃ³n ya lo expone y lo manda; si no existe, sigue
     * adelante. Lo mismo con el rate limiting: se hacen pocos intentos fallidos
     * para no chocar con el lÃ­mite.
     */

    /** Prepara la base de datos (crea las tablas y carga los datos iniciales). */
    export async function prepararBase(): Promise<void> {
      await inicializarBase();
    }

    /** Agente que conserva la cookie de sesiÃ³n entre peticiones. */
    export function agente(): Agente {
      return request.agent(app);
    }

    /**
     * Devuelve el token anti-CSRF si la aplicaciÃ³n lo expone.
     * Antes de las correcciones devuelve null (no hay token).
     *
     * Se prueban varias rutas posibles porque cada grupo puede llamarle distinto
     * al endpoint (por ejemplo /api/csrf-token o /api/auth/csrf-token).
     */
    export async function tokenCsrf(agenteHttp: Agente): Promise<string | null> {
      const rutas = ['/api/csrf-token', '/api/auth/csrf-token', '/api/auth/csrf', '/api/csrf'];
      for (const ruta of rutas) {
        try {
          const res = await agenteHttp.get(ruta);
          if (res.status === 200 && res.body) {
            if (res.body.token) return res.body.token;
            if (res.body.csrfToken) return res.body.csrfToken;
          }
        } catch (err) {
          /* esa ruta no existe: la app todavÃ­a no expone el token */
        }
      }
      return null;
    }

    /** POST con token anti-CSRF si existe. */
    export async function postConToken(agenteHttp: Agente, url: string, cuerpo?: Cuerpo) {
      const token = await tokenCsrf(agenteHttp);
      const payload: Cuerpo = Object.assign({}, cuerpo || {});
      if (token) payload._csrf = token;
      return agenteHttp.post(url).send(payload);
    }

    /** PUT con token anti-CSRF si existe. */
    export async function putConToken(agenteHttp: Agente, url: string, cuerpo?: Cuerpo) {
      const token = await tokenCsrf(agenteHttp);
      const payload: Cuerpo = Object.assign({}, cuerpo || {});
      if (token) payload._csrf = token;
      return agenteHttp.put(url).send(payload);
    }

    /** PATCH con token anti-CSRF si existe. */
    export async function patchConToken(agenteHttp: Agente, url: string, cuerpo?: Cuerpo) {
      const token = await tokenCsrf(agenteHttp);
      const payload: Cuerpo = Object.assign({}, cuerpo || {});
      if (token) payload._csrf = token;
      return agenteHttp.patch(url).send(payload);
    }

    /** DELETE con token anti-CSRF si existe. */
    export async function deleteConToken(agenteHttp: Agente, url: string) {
      const token = await tokenCsrf(agenteHttp);
      const urlConToken = token ? `${url}?_csrf=${encodeURIComponent(token)}` : url;
      return agenteHttp.delete(urlConToken);
    }

    /** Inicia sesiÃ³n con un usuario de prueba. */
    export async function login(agenteHttp: Agente, username: string, password: string) {
      const token = await tokenCsrf(agenteHttp);
      const cuerpo: Cuerpo = { username, password };
      if (token) cuerpo._csrf = token;
      return agenteHttp.post('/api/auth/login').send(cuerpo);
    }

    /**
     * Busca un producto del catÃ¡logo por nombre y devuelve su id y su precio.
     * Se usa en los tests para no depender de los ids concretos.
     */
    export async function productoPorNombre(nombre: string): Promise<ProductoConPrecio> {
      const res = await agente().get('/api/productos');
      const productos: ProductoConPrecio[] = res.body.productos || [];
      const encontrado = productos.find((p) => p.nombre === nombre);
      if (!encontrado) throw new Error(`El producto "${nombre}" no estÃ¡ en el catÃ¡logo`);
      return encontrado;
    }

    /**
     * Crea un usuario de prueba con una contraseÃ±a conocida y verifica que se
     * pueda iniciar sesiÃ³n con Ã©l.
     *
     * NO depende de las contraseÃ±as de la carga inicial (que los alumnos pueden
     * cambiar) y, sobre todo, NO provoca un login fallido: el rate limiting
     * cuenta los intentos fallidos y bloquearÃ­a el resto de la suite.
     *
     * Para saber en quÃ© formato guarda la app las contraseÃ±as se mira la propia
     * tabla: si algÃºn hash de bcrypt ($2a$ / $2b$ / $2y$) estÃ¡ guardado, la app
     * hashea y se inserta el hash; si no, se inserta el texto plano.
     *
     * En el resultado, `hash` indica si la aplicaciÃ³n guarda las contraseÃ±as hasheadas.
     */
    export async function crearUsuarioDePrueba(username: string, password: string, rol: Rol = 'barista') {
      const { rows: muestra } = await db.query(
        "SELECT password FROM usuarios WHERE password LIKE '$2%' LIMIT 1"
      );
      const usaHash = muestra.length > 0;

      let valor = password;
      if (usaHash) {
        valor = await bcrypt.hash(password, 12);
      }

      await db.query(
        `INSERT INTO usuarios (username, password, rol, nombre)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (username) DO UPDATE SET password = EXCLUDED.password, rol = EXCLUDED.rol`,
        [username, valor, rol, 'Usuario de prueba']
      );

      const res = await login(agente(), username, password);
      const { rows } = await db.query('SELECT id FROM usuarios WHERE username = $1', [username]);

      const id: number | null = rows[0] ? rows[0].id : null;
      return { res, id, hash: usaHash };
    }

    /** Elimina un usuario de prueba de la base. */
    export async function borrarUsuarioDePrueba(username: string): Promise<void> {
      await db.query('DELETE FROM usuarios WHERE username = $1', [username]);
    }

    /**
     * Devuelve la cabecera Set-Cookie cruda de una respuesta, tal cual la manda
     * el servidor (sirve para verificar las banderas de la cookie de sesiÃ³n).
     */
    export function cookieCruda(res: request.Response): string {
      const setCookie = res.headers['set-cookie'] as unknown as string[] | undefined;
      if (!setCookie || !setCookie.length) return '';
      return setCookie[0];
    }

    /**
     * Marca con la que la baterÃ­a de seguridad identifica los datos que crea
     * (pedidos, reseÃ±as). Permite borrarlos al terminar.
     */
    export const MARCA_PRUEBA = '__seguridad__';

    /**
     * Borra los datos que creÃ³ la baterÃ­a de seguridad: los pedidos y las reseÃ±as
     * marcados, y los usuarios de prueba (`sec_*`).
     *
     * Esto NO es opcional: sobre la versiÃ³n vulnerable, la baterÃ­a deja pedidos con
     * total negativo y con total `NaN` (el `NaN` arruina cualquier `SUM` de la
     * base y hace fallar los tests funcionales de facturaciÃ³n). La baterÃ­a tiene
     * que dejar la base como la encontrÃ³, asÃ­ que los tests funcionales siguen
     * dando verde despuÃ©s de correr la de seguridad.
     */
    export async function limpiarDatosDePrueba(): Promise<void> {
      await db.query('DELETE FROM pedidos WHERE cliente = $1', [MARCA_PRUEBA]);
      await db.query('DELETE FROM comentarios WHERE autor = $1', [MARCA_PRUEBA]);
      await db.query("DELETE FROM usuarios WHERE username LIKE 'sec\\_%'");
    }
    docker\initdb\01-esquema.sql:6:CREATE TABLE IF NOT EXISTS usuarios (
    docker\initdb\01-esquema.sql:15:CREATE TABLE IF NOT EXISTS productos (
    docker\initdb\01-esquema.sql:28:CREATE TABLE IF NOT EXISTS pedidos (
    docker\initdb\01-esquema.sql:37:CREATE TABLE IF NOT EXISTS pedido_items (
    docker\initdb\01-esquema.sql:39:    pedido_id      INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    docker\initdb\01-esquema.sql:40:    producto_id    INTEGER NOT NULL REFERENCES productos(id),
    docker\initdb\01-esquema.sql:45:CREATE TABLE IF NOT EXISTS comentarios (
    ### AcreditaciÃ³n de la direcciÃ³n efectiva de PostgreSQL en Docker

    El alias DNS utilizado para establecer la conexiÃ³n no constituye evidencia
    de la direcciÃ³n efectiva del servidor.

    El transporte debe contrastar la direcciÃ³n IP observada en la sesiÃ³n
    PostgreSQL con la direcciÃ³n acreditada por el inventario Docker, ademÃ¡s
    del puerto y la base.

    La ausencia de una direcciÃ³n IP acreditada impide construir el cliente.
    No se admite el alias DNS como respaldo.

    Esta aclaraciÃ³n conserva los requisitos de CA-2 y CA-8.

    ### Ciclo de vida del doble de transporte Docker

    El doble de spawn debe reiniciarse antes de configurar
    el proceso simulado de cada caso. La carga del mÃ³dulo
    bajo prueba no debe eliminar el comportamiento configurado.
    Se conservan las expectativas de CA-2 y CA-11 sin cambios.

    ### Dobles de composiciÃ³n del supervisor

    Los dobles de drenaje deben implementar el contrato
    PuertosDrenaje completo, incluidas las seÃ±ales de pÃ©rdida.
    No deben sustituirse por objetos vacÃ­os mediante
    conversiones forzadas de tipos.

    ### SelecciÃ³n y cierre del piloto Docker

    El piloto admite Ãºnicamente `tests/integration/catalogo-variedades.integration.test.ts`
    para el escenario CA-1 Â«devuelve variedades distintas con descripciÃ³nÂ», acordado
    con A. La selecciÃ³n del bootstrap identifica el archivo. El lanzador de
    integraciÃ³n debe restringir la ejecuciÃ³n al caso acordado. La prueba de Vitest
    de catÃ¡logo queda en su recorrido aislado. El piloto no habilita reset ni seed.
    La prueba de integraciÃ³n y sus datos de caso corresponden a A.

    El bootstrap importa exclusivamente el archivo acordado tras instalar la
    guarda y verifica que su exportaciÃ³n `nombreCaso` sea exactamente
    `CA-1: devuelve variedades distintas con descripciÃ³n`. Invoca y espera
    `ejecutarCaso` con tres fachadas de propÃ³sito fijo (preparaciÃ³n,
    persistencia y limpieza) y una instancia real de Apollo cuyo resolver usa
    el proveedor reservado con propÃ³sito peticiÃ³n. Apollo se ejecuta en el
    proceso sin abrir un listener ni cargar la extensiÃ³n destructiva de testing.
    El Ãºnico lote de preparaciÃ³n devuelve los pares de ID y nombre propios.
    La limpieza admite exclusivamente esos pares, usa ambos campos como
    predicado y exige una confirmaciÃ³n completa del borrado. Una respuesta
    ambigua o un fallo conserva la barrera y no autoriza borrar filas dudosas.
    El caso exige catÃ¡logo inicialmente vacÃ­o, `NODE_ENV=test` y contexto sin
    sesiÃ³n. No se admite reset ni seed.

    El piloto puede usar Docker Desktop con el contexto WSL autorizado. La
    autoridad debe acreditar quiÃ©n tiene acceso al daemon y a las credenciales
    y comprobar el aislamiento observable de los recursos del proyecto.
    La identidad del daemon o una etiqueta Compose por sÃ­ solas no acreditan
    esa custodia.

    El supervisor de cierre es el Ãºnico que puede retirar atÃ³micamente la revisiÃ³n
    propia. La composiciÃ³n le entrega la marca y la sesiÃ³n del recorrido y consume
    su resultado sin releer el registro para decidir otro retiro. Una marca creada
    por otra ejecuciÃ³n despuÃ©s del retiro confirmado no cambia ese resultado.

    Si la suite falla y el resultado de su trabajo no estÃ¡ acreditado, la
    composiciÃ³n debe comunicar la incertidumbre al cierre antes de que este pueda
    retirar la marca. Debe bloquear trabajo nuevo y drenar los recursos alcanzables.
    El cierre de recursos y un catÃ¡logo sin actividad no resuelven por sÃ­ solos
    la incertidumbre de la suite. La marca persiste y el fallo original se
    propaga despuÃ©s del intento de drenaje, conforme a CA-11, CA-12 y CA-13.

    ### Perfil Docker privado y descartable del piloto

    Usar `docker-compose.reserva-piloto.yml` como entrada independiente y
    seleccionarla explÃ­citamente. El supervisor del host asigna un proyecto nuevo
    por ejecuciÃ³n en el contexto Docker autorizado y comprueba que no reutiliza
    recursos. El archivo declara solo `db-test` y `control-piloto`, en una Ãºnica red
    interna. La red y el volumen de PostgreSQL pertenecen al proyecto, sin nombres
    globales ni recursos externos. NingÃºn servicio publica puertos.

    El volumen nuevo se prepara con `docker/testing/preparar.sql` y el DDL que ya
    usa el Compose de testing. No se instalan datos iniciales. El host aporta claves
    obligatorias del piloto (`PILOTO_DB_ADMIN_PASSWORD` y `PILOTO_DB_PASSWORD`),
    nuevas para cada ejecuciÃ³n y distintas entre ambos roles. El control recibe
    solo la de `origen_test_app`.
    El host aprovisiona el proyecto y ejecuta el DDL de inicializaciÃ³n antes de
    invocar al supervisor. Dentro del supervisor, la inspecciÃ³n verifica el
    aislamiento efectivo del destino sin conectarse a PostgreSQL. La evidencia
    del esquema que usa el inspector proviene del aprovisionamiento del host.
    Solo despuÃ©s de admitir el inventario, el preflight comprueba el esquema y
    el catÃ¡logo vacÃ­o con sondas de solo lectura vinculadas a ese inventario.
    Las sondas deben terminar y cerrar sus conexiones antes de crear la marca.
    Luego se abre la sesiÃ³n dedicada de control y se acredita al participante.
    El arranque del contenedor no acredita por sÃ­ solo disponibilidad ni esquema.

    El supervisor del host conserva la autoridad Docker y el registro de
    `crearRegistroPersistente` sobre `crearAlmacenMarcasDisco`. El directorio vive en
    un sistema de archivos local del host Linux, bajo una cuenta dedicada, en una
    ruta absoluta privada (0700) ajena al checkout y al proyecto descartable.
    NingÃºn contenedor monta el registro ni recibe acceso al socket o endpoint Docker.
    El control se ejecuta en la red privada y mantiene la misma sesiÃ³n de
    `conectarSesionControl`. El host coordina con ese proceso mediante un canal
    controlado y vinculado a su identidad. Los participantes se inician despuÃ©s de
    la reserva, mediante el bootstrap acreditado y sin heredar acceso al daemon,
    al registro ni a las credenciales administrativas.

    Antes de habilitar el piloto, el transporte autorizado y el inspector deben
    contrastar daemon, proyecto, miembros, red, volumen, ausencia de publicaciones
    y resoluciÃ³n de `db-test` desde control. La evidencia del host debe cubrir
    tambiÃ©n montajes, aislamiento, ausencia de escritores ajenos y procedencia de
    las credenciales, sin volcar entornos. La sesiÃ³n verifica el endpoint IP,
    puerto y base efectivos y los privilegios del rol. Una declaraciÃ³n de Compose,
    una comprobaciÃ³n de disponibilidad o un catÃ¡logo vacÃ­o por sÃ­ solos no acreditan
    la frontera. Las credenciales y el acceso Docker del host forman parte de esa
    frontera y requieren custodia comprobada.

    La primera habilitaciÃ³n requiere integrar el lanzamiento controlado, las
    sondas de frontera y el drenaje con `ejecutarPilotoDocker`. El inspector sigue
    limitado a sus operaciones de lectura y resoluciÃ³n. Se descarta el proyecto
    propio tras acreditar el cierre. Ante incertidumbre se retiene la marca y el
    descarte queda sujeto a recuperaciÃ³n autorizada. El RED sobre el manifiesto
    verifica requisitos declarativos. La evidencia efectiva se verifica por
    separado y sigue siendo necesaria para cualquier ejecuciÃ³n operativa.

    ### ImÃ¡genes del piloto y custodia del volumen gestionado por Docker

    Construir dos imÃ¡genes dedicadas desde el Compose independiente, con
    `docker/testing/piloto-postgres.Dockerfile` y
    `docker/testing/piloto-control.Dockerfile`. La de
    PostgreSQL incorpora `docker/testing/preparar.sql` como
    `/docker-entrypoint-initdb.d/01-preparar.sql` y el DDL compartido como
    `/initdb/01-esquema.sql`, respetando el include relativo del preparador.
    La de control incorpora el cÃ³digo autorizado del piloto y las dependencias
    instaladas desde el archivo de bloqueo. Cada Dockerfile usa copias explÃ­citas
    y su propio archivo de exclusiÃ³n con lista de inclusiÃ³n. El contexto y las
    capas excluyen archivos de entorno, credenciales, metadatos de Git y
    documentos privados. Las claves se entregan al aprovisionar, fuera de la
    construcciÃ³n de imÃ¡genes. El piloto sigue sin seed ni reset.

    NingÃºn servicio utiliza bind mounts. PostgreSQL monta Ãºnicamente el volumen
    de datos del proyecto en `/var/lib/postgresql/data`. Compose declara el
    driver `local`, sin opciones, nombre global ni recurso externo. Control
    no tiene montajes. El registro sigue bajo custodia privada del host.

    La custodia contrasta el inventario acreditado con observaciones del mismo
    daemon autorizado. Exige identidad y proyecto de ambos contenedores, el
    montaje Ãºnico de tipo `volume` en PostgreSQL, nombre idÃ©ntico al volumen
    autorizado y destino exacto. La inspecciÃ³n del volumen debe confirmar nombre,
    proyecto, clave de Compose `datos_piloto`, Ã¡mbito y driver `local`, y
    opciones explÃ­citamente nulas o vacÃ­as. Una consulta completa de usuarios
    del volumen, incluidos los detenidos, debe identificar Ãºnicamente al
    PostgreSQL del proyecto. Se rechazan montajes adicionales, opciones del
    driver y resultados ausentes o ambiguos. El aprovisionamiento sigue
    obligado a crear recursos nuevos y rechazar recursos externos. Una etiqueta
    o nombre observado no acredita por sÃ­ solo esa procedencia.

    La evidencia Docker se decide por identidad y tipo de recurso. `Source` y
    `Mountpoint` no se resuelven con `realpath` en WSL. Las rutas del registro,
    del checkout y del directorio de aprovisionamiento se verifican por separado
    en el host. La decisiÃ³n de custodia requiere las observaciones efectivas y
    mantiene vigente la verificaciÃ³n de frontera aprobada.
    ✓ • 243ms

## Activity

    $ Get-Content tests/adopcion-reserva-pedidos.ts; Get-Content tests/helpers.ts -TotalCount 50; Get-Content docker/initdb/01-esquema.sql; rg -n 'permit|proposito|prepar' src/testing/operaciones-reserva.ts src/testing/proveedor-conexiones-reservadas.ts
    import { arrancarParticipante, type EntradaParticipante, type CanalParticipante } from '../scripts/testing/bootstrap-reserva';
    import {
      crearPoolReservado, instalarProveedorReservado, type InstalacionProveedorReservado,
    } from '../src/testing/proveedor-conexiones-reservadas';

    type Adopcion = {
      verificar(): Promise<void>;
      persistencia: ReturnType<typeof crearPoolReservado>;
      limpieza: ReturnType<typeof crearPoolReservado>;
      retener(motivo: 'escritura-incierta' | 'propiedad-dudosa'): void;
    };

    let actual: Adopcion | undefined;

    export function seleccionReservadaPedidos(): boolean {
      return actual !== undefined;
    }

    export function obtenerReservaPedidos(): Adopcion {
      if (!actual) throw new Error('No se pudo acreditar la exclusividad de pedidos.');
      return actual;
    }

    export async function arrancarPedidosReservados(
      entrada: EntradaParticipante,
      canal: CanalParticipante,
      instalacion: Omit<InstalacionProveedorReservado, 'proposito'>,
      cargar: () => Promise<void>,
    ) {
      const esperado = entrada.solicitud;
      const { contexto, puertos } = instalacion;
      if (actual || esperado.seleccion.length !== 1 || esperado.seleccion[0] !== 'tests/pedidos.test.ts' ||
          esperado.capacidades.length !== 1 || esperado.capacidades[0] !== 'leer' ||
          contexto.ejecucion !== esperado.ejecucion || contexto.participante !== String(esperado.proceso.pid) ||
          contexto.destino.instancia !== esperado.destino.instancia || contexto.destino.base !== esperado.destino.base ||
          contexto.destino.base !== 'origen_test' || contexto.usuario !== 'origen_test_app' ||
          contexto.capacidades.length !== 3 ||
          !(['peticion', 'persistencia', 'limpieza'] as const).every(p => contexto.capacidades.includes(p))) {
        return { codigoSalida: 1 } as const;
      }
      const perdida = AbortSignal.any([canal.desconexion, puertos.sesion.perdida]);
      async function verificar() {
        if (perdida.aborted || !await instalacion.acreditarParticipante(contexto) || perdida.aborted) {
          throw new Error('Se perdiÃ³ la reserva exclusiva de pedidos.');
        }
      }
      const base = {
        ...instalacion,
        puertos: {
          sesion: {
            perdida,
            comprobar: puertos.sesion.comprobar,
            invalidar: puertos.sesion.invalidar,
          },
          retenerBarrera: puertos.retenerBarrera,
          diagnosticar: puertos.diagnosticar,
        },
      };
      const errores: unknown[] = [];
      const instalado: { recorrido?: Adopcion } = {};
      const salida = await arrancarParticipante(entrada, {
        canal: { desconexion: perdida, solicitar: solicitud => canal.solicitar(solicitud) },
        async instalarGuarda() {
          await verificar();
          instalarProveedorReservado({ ...base, proposito: 'peticion' });
          instalado.recorrido = actual = {
            verificar,
            persistencia: crearPoolReservado({ ...base, proposito: 'persistencia' }),
            limpieza: crearPoolReservado({ ...base, proposito: 'limpieza' }),
            retener: motivo => puertos.retenerBarrera(motivo),
          };
        },
        async cargarSuite() {
          await verificar();
          try { await cargar(); }
          catch (error) { errores.push(error); throw error; }
        },
      });
      const recorrido = instalado.recorrido;
      if (recorrido) {
        actual = undefined;
        for (const pool of [recorrido.persistencia, recorrido.limpieza]) {
          try { await pool.end(); }
          catch (error) {
            errores.push(error);
            try { recorrido.retener('escritura-incierta'); }
            catch (retencion) { errores.push(retencion); }
          }
        }
      }
      if (errores.length === 1) throw errores[0];
      if (errores.length > 1) throw new AggregateError(errores, 'FallÃ³ el recorrido reservado de pedidos o su cierre.');
      return salida;
    }
    import { after } from 'node:test';
    import request from 'supertest';
    import bcrypt from 'bcryptjs';
    import app from '../src/app';
    import * as db from '../src/db';
    import { inicializarBase } from '../src/inicializar';
    import type { ProductoConPrecio, Rol } from '../src/tipos';

    export { app };

    /** Agente de supertest (conserva las cookies entre peticiones). */
    export type Agente = ReturnType<typeof request.agent>;

    /** Cuerpo JSON de una peticiÃ³n. */
    type Cuerpo = Record<string, unknown>;

    // El pool de PostgreSQL mantiene clientes abiertos: sin cerrarlos, el proceso
    // de test queda esperando y la corrida tarda minutos. Se cierra al terminar.
    after(async () => {
      await db.pool.end();
    });

    /**
     * Helpers compartidos por los tests.
     *
     * Los tests son FUNCIONALES: describen el comportamiento esperado del
     * catÃ¡logo, los pedidos y el login. Deben quedar en verde ANTES de las
     * correcciones de seguridad y seguir en verde DESPUÃ‰S de ellas.
     *
     * Para que no se rompan al agregar un token anti-CSRF, el helper busca el
     * token si la aplicaciÃ³n ya lo expone y lo manda; si no existe, sigue
     * adelante. Lo mismo con el rate limiting: se hacen pocos intentos fallidos
     * para no chocar con el lÃ­mite.
     */

    /** Prepara la base de datos (crea las tablas y carga los datos iniciales). */
    export async function prepararBase(): Promise<void> {
      await inicializarBase();
    }

    /** Agente que conserva la cookie de sesiÃ³n entre peticiones. */
    export function agente(): Agente {
      return request.agent(app);
    }

    /**
     * Devuelve el token anti-CSRF si la aplicaciÃ³n lo expone.
     * Antes de las correcciones devuelve null (no hay token).
     *
     * Se prueban varias rutas posibles porque cada grupo puede llamarle distinto
    -- =============================================================================
    -- Esquema de la base de datos de la CafeterÃ­a Origen
    -- Se ejecuta UNA sola vez, cuando el volumen de PostgreSQL estÃ¡ vacÃ­o.
    -- =============================================================================

    CREATE TABLE IF NOT EXISTS usuarios (
        id        SERIAL PRIMARY KEY,
        username  TEXT NOT NULL UNIQUE,
        password  TEXT NOT NULL,
        rol       TEXT NOT NULL DEFAULT 'cliente',
        nombre    TEXT,
        creado_en TIMESTAMPTZ DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS productos (
        id               SERIAL PRIMARY KEY,
        nombre           TEXT NOT NULL UNIQUE,
        tipo             TEXT NOT NULL,                 -- espresso | filtrado | pasteleria
        variedad         TEXT,                          -- Colombia | EtiopÃ­a | Brasil | NULL
        tamano           TEXT,                          -- Pocillo | Mediano | Taza grande | NULL
        gramos           INTEGER,
        precio_base      NUMERIC(10, 2) NOT NULL DEFAULT 0,
        precio_por_gramo NUMERIC(10, 2) NOT NULL DEFAULT 0,
        descripcion      TEXT,
        activo           BOOLEAN NOT NULL DEFAULT TRUE
    );

    CREATE TABLE IF NOT EXISTS pedidos (
        id        SERIAL PRIMARY KEY,
        mesa      TEXT,
        cliente   TEXT,
        estado    TEXT NOT NULL DEFAULT 'abierto',
        total     NUMERIC(12, 2) NOT NULL DEFAULT 0,
        creado_en TIMESTAMPTZ DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS pedido_items (
        id             SERIAL PRIMARY KEY,
        pedido_id      INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
        producto_id    INTEGER NOT NULL REFERENCES productos(id),
        cantidad       INTEGER NOT NULL,
        precio_unitario NUMERIC(10, 2) NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS comentarios (
        id           SERIAL PRIMARY KEY,
        autor        TEXT,
        texto        TEXT,
        calificacion INTEGER,
        creado_en    TIMESTAMPTZ DEFAULT now()
    );

    CREATE INDEX IF NOT EXISTS idx_pedidos_mesa ON pedidos(mesa);
    CREATE INDEX IF NOT EXISTS idx_items_pedido ON pedido_items(pedido_id);
    src/testing/proveedor-conexiones-reservadas.ts:36:  readonly proposito: PropositoOperacion;
    src/testing/proveedor-conexiones-reservadas.ts:56:  const { puertos, proposito } = instalacion;
    src/testing/proveedor-conexiones-reservadas.ts:102:    if (!contexto.capacidades.includes(proposito)) throw new Error('La operación no está autorizada en esta reserva.');
    src/testing/proveedor-conexiones-reservadas.ts:144:        try { puertos.retenerBarrera('cierre'); } catch { /* No se permite más trabajo aunque falle el aviso. */ }
    src/testing/proveedor-conexiones-reservadas.ts:197:          const estado = await guarda.ejecutar({ proposito, sql, parametros: valores }, {
    src/testing/operaciones-reserva.ts:5:export type PropositoOperacion = 'preparacion' | 'peticion' | 'persistencia' | 'limpieza' | 'commit' | 'reset' | 'seed';
    src/testing/operaciones-reserva.ts:9:  readonly proposito: PropositoOperacion;
    src/testing/operaciones-reserva.ts:53:    readonly proposito: PropositoOperacion;
    src/testing/operaciones-reserva.ts:68:  readonly operacion: OperacionReservada & { readonly proposito: 'limpieza' };
    src/testing/operaciones-reserva.ts:219:    if (!contexto.capacidades.includes(operacion.proposito)) return { estado: 'rechazada', motivo: 'capacidad' };
    src/testing/operaciones-reserva.ts:231:      if (reversion && (operacion.proposito !== 'limpieza' || operacion.sql.trim().toUpperCase() !== 'ROLLBACK' ||
    src/testing/operaciones-reserva.ts:255:        const autorizacion = await sesion.comprobar({ contexto, cliente, proposito: operacion.proposito });
    src/testing/operaciones-reserva.ts:269:          operacion.proposito === 'limpieza' && !perdida.aborted && vigente()) {
    ✓ • 170ms

## Activity

    $ Get-Content scripts/testing/entrada-piloto-docker.ts | Select-Object -Skip 270; Get-Content scripts/testing/caso-piloto-catalogo.ts | Select-Object -Skip 75; Get-Content docs/base-testing.md | Select-Object -Skip 175 -First 46

    export interface PuertosEntradaPilotoDocker {
      autorizarDaemon(contexto: string, daemonId: string): Promise<boolean>;
      // El host liga el canal y sus observaciones a los recursos que acaba de crear.
      conectarProyecto(
        proyecto: string,
        creado: Pick<Awaited<ReturnType<typeof crearProyectoComposePiloto>>, 'recursos' | 'passwordTesting'>,
        seleccion: typeof seleccionPilotoDocker,
      ): Promise<{
        readonly solicitud: SolicitudPilotoDocker;
        readonly inspeccion: PuertosInspeccionDockerHost;
      }>;
    }

    export async function ejecutarEntradaPilotoDocker(
      rutas: {
        readonly checkout: string; readonly directorioProyecto: string; readonly directorioRegistro: string;
        readonly contexto: string; readonly daemonId: string;
      },
      puertos: PuertosEntradaPilotoDocker,
    ): Promise<ResultadoPilotoDocker> {
      const seleccion = seleccionPilotoDocker;
      const { checkout, directorioProyecto, directorioRegistro } = rutas;
      const archivo = await lstat(resolve(checkout, seleccion.archivo)).catch(() => undefined);
      if (!archivo?.isFile()) throw new Error('Falta el caso de integraciÃ³n acordado de catalogo-variedades.');
      async function exigirAutoridad() {
        if (await puertos.autorizarDaemon(rutas.contexto, rutas.daemonId).catch(() => false) !== true) {
          throw new Error('Falta acreditar la autoridad Docker del piloto.');
        }
      }
      await exigirAutoridad();

      const proyecto = `piloto-${randomUUID()}`;
      const registro = crearRegistroPersistente(crearAlmacenMarcasDisco(directorioRegistro), randomUUID);
      const creado = await crearProyectoComposePiloto({ proyecto, checkout, contexto: rutas.contexto, daemonId: rutas.daemonId });
      const { control: idControl, contenedor, red, volumen } = creado.recursos;
      const { solicitud, inspeccion } =
        await puertos.conectarProyecto(proyecto, { recursos: creado.recursos, passwordTesting: creado.passwordTesting }, seleccion).catch(() => {
          throw new Error('No se pudo acreditar el aprovisionamiento del proyecto piloto.');
        });
      if (solicitud.perfil.proyecto !== proyecto || solicitud.perfil.daemon !== rutas.daemonId ||
        solicitud.perfil.contenedor !== contenedor || solicitud.perfil.red !== red || solicitud.perfil.volumen !== volumen ||
        solicitud.perfil.miembros.length !== 2 || !solicitud.perfil.miembros.includes(solicitud.perfil.contenedor) ||
        idControl === solicitud.perfil.contenedor || !solicitud.perfil.miembros.includes(idControl) ||
        solicitud.solicitud.seleccion.length !== 1 || solicitud.solicitud.seleccion[0] !== seleccion.archivo ||
        solicitud.solicitud.capacidades.length !== 1 || solicitud.solicitud.capacidades[0] !== 'leer') {
        throw new Error('El proyecto aprovisionado no corresponde al piloto autorizado.');
      }

      await exigirAutoridad();
      const canal = await conectarCanalControlPiloto(
        await creado.iniciarControl(), creado.confirmarControlCerrado, exigirAutoridad,
        async marca => {
          const actual = await registro.leer(marca.destino);
          return actual?.ejecucion === marca.ejecucion && actual.revision === marca.revision &&
            actual.destino.instancia === marca.destino.instancia && actual.destino.base === marca.destino.base;
        },
      );
      let resultado: ResultadoPilotoDocker;
      try {
        resultado = await ejecutarPilotoDocker(solicitud, {
          inspeccionar: perfil => inspeccionarDockerHost(perfil, idControl, {
            ...inspeccion, resolverDbTest: canal.resolverDbTest,
          }),
          preflight: (perfil, ejecucion, inventario) => crearPreflightPilotoDocker(directorioRegistro, {
            observarCustodia: crearCustodiaRegistroHostLinux({
              directorio: directorioRegistro, checkout, directorioProyecto, inventario,
            }, inspeccion.docker),
            abrirSonda: canal.abrirSonda,
          })(perfil, ejecucion, inventario),
          registro,
          cierre: crearSupervisorCierre(registro),
          conectarControl: canal.conectarControl,
          participante: canal.participante,
          recorrido: canal.recorrido,
          drenaje: canal.drenaje,
        });
      } catch (error: unknown) {
        await canal.cerrarCanal().catch(() => undefined);
        throw error;
      }
      await canal.cerrarCanal();
      if (await creado.confirmarControlCerrado() !== true) {
        throw new Error('El cierre del contenedor de control no pudo confirmarse.');
      }
      if (resultado.admitida && resultado.bootstrap?.codigoSalida === 0 && resultado.cierre?.estado === 'liberada') {
        await exigirAutoridad();
        if (await creado.descartarPropio(resultado.cierre).catch(() => 'incierto') !== 'confirmado') {
          throw new Error('El descarte del proyecto piloto no pudo confirmarse.');
        }
      }
      return resultado;
    }

    async function ejecutarDesdeWsl(autoridad: string, directorioRegistro: string): Promise<ResultadoPilotoDocker> {
      const fallo = () => new Error('Falta acreditar la custodia del contexto Docker Desktop del piloto.');
      if (process.platform !== 'linux' || !/microsoft.*wsl2/i.test(release()) ||
        process.getuid?.() === 0 || !isAbsolute(autoridad) || !isAbsolute(directorioRegistro)) throw fallo();
      const checkout = await realpath(process.cwd());
      const directorioProyecto = resolve(checkout, 'docker/testing');
      if (resolve(autoridad).startsWith(checkout + '/') || resolve(autoridad) === checkout) throw fallo();
      async function leerAutoridad() {
        if (await realpath(autoridad) !== autoridad) throw fallo();
        const archivo = await open(autoridad, constants.O_RDONLY | constants.O_NOFOLLOW);
        try {
          const estado = await archivo.stat();
          if (!estado.isFile() || estado.uid !== process.getuid?.() ||
              (estado.mode & 0o777) !== 0o600 || estado.size <= 0 || estado.size > 8192) throw fallo();
          return await archivo.readFile('utf8');
        } finally { await archivo.close(); }
      }

      const documento = await leerAutoridad();
      const aprobado: unknown = JSON.parse(documento);
      if (!objeto(aprobado) || typeof aprobado.contexto !== 'string' || typeof aprobado.daemonId !== 'string' ||
          typeof aprobado.endpoint !== 'string' || !aprobado.endpoint.startsWith('unix:///') ||
          typeof aprobado.vigenteHasta !== 'string' || !Number.isSafeInteger(aprobado.uidSocket) ||
          !Number.isSafeInteger(aprobado.gidSocket) ||
          typeof aprobado.referencia !== 'string' || !aprobado.referencia.trim() ||
          aprobado.alcance !== 'custodia-daemon-y-credenciales' ||
          !Array.isArray(aprobado.custodios) || aprobado.custodios.length === 0 ||
          !aprobado.custodios.every(nombre => typeof nombre === 'string' && nombre.trim().length > 0)) throw fallo();
      const { contexto, daemonId, endpoint, vigenteHasta, uidSocket, gidSocket } = aprobado;
      const dockerAutoridad = crearTransporteComandosDocker({ contexto, daemonId });
      async function autorizarDaemon(contextoActual: string, daemonActual: string) {
        if (contexto !== contextoActual || daemonId !== daemonActual || !(Date.parse(vigenteHasta) > Date.now()) ||
            await leerAutoridad() !== documento) return false;
        const contextoEfectivo = await dockerAutoridad.ejecutar(['context', 'inspect', contexto, '--format', formatoEndpointContexto]);
        if (JSON.parse(contextoEfectivo.stdout) !== endpoint) return false;
        const socket = await stat(endpoint.slice('unix://'.length));
        if (!socket.isSocket() || socket.uid !== uidSocket || socket.gid !== gidSocket ||
            (socket.mode & 0o007) !== 0) return false;
        const daemon = await dockerAutoridad.ejecutar(['info', '--format', '{{json .ID}}']);
        return JSON.parse(daemon.stdout) === daemonId;
      }

      return ejecutarEntradaPilotoDocker({ checkout, directorioProyecto, directorioRegistro, contexto, daemonId }, {
        autorizarDaemon,
        async conectarProyecto(proyecto, { recursos }, seleccion) {
          const { contenedor, control, red, volumen } = recursos;
          const destino = { instancia: JSON.stringify([daemonId, volumen]), base: 'origen_test' };
          const ruta = { host: 'db-test', puerto: 5432 };
          const miembros = [contenedor, control];
          const docker = crearTransporteComandosDocker({ contexto, daemonId, recursos: { ...recursos, ruta } });
          return {
            solicitud: {
              ejecucion: proyecto, ruta, plazoCierreMs: 30_000,
              perfil: { tipo: 'docker', destino, ruta, proyecto, daemon: daemonId, contenedor, red, volumen, miembros, observadores: [] },
              solicitud: { ejecucion: proyecto, destino, modo: 'test', seleccion: [seleccion.archivo], capacidades: ['leer'] },
            },
            inspeccion: {
              docker,
              async observarFrontera(recursosObservados) {
                if (recursosObservados.daemon !== daemonId || recursosObservados.proyecto !== proyecto ||
                  recursosObservados.contenedor !== contenedor || recursosObservados.control !== control ||
                  recursosObservados.red !== red || recursosObservados.volumen !== volumen ||
                  !await autorizarDaemon(contexto, daemonId)) throw fallo();
                const sinAdiciones = (valor: unknown) => valor === null || (Array.isArray(valor) && valor.length === 0);
                for (const id of miembros) {
                  const respuesta = await docker.ejecutar(['container', 'inspect', '--format', formatosInspeccionDocker.frontera, id]);
                  const datos: unknown = JSON.parse(respuesta.stdout);
                  if (!objeto(datos) || datos.Id !== id || datos.Privileged !== false || datos.PidMode !== '' ||
                    datos.IpcMode !== 'private' || !sinAdiciones(datos.CapAdd) || !sinAdiciones(datos.Devices) ||
                    !sinAdiciones(datos.SecurityOpt)) throw fallo();
                }
                const observarCustodia = crearCustodiaRegistroHostLinux({
                  directorio: directorioRegistro, checkout, directorioProyecto,
                  inventario: { daemon: daemonId, proyecto, contenedor, volumen, miembros },
                }, docker);
                if ((await observarCustodia(directorioRegistro))?.expuestoAContenedores !== false) throw fallo();
                // El arranque del control espera que termine la inicializaciÃ³n.
                // El preflight comprueba el DDL y el catÃ¡logo con el rol dedicado.
                return { destino, observadores: [], frontera: {
                  esquemaPreparado: true, accesoRestringidoVigente: true, appPreexistenteActiva: false,
                } };
              },
            },
          };
        },
      });
    }

    if (require.main === module) {
      const [autoridad, registro, ...sobrantes] = process.argv.slice(2);
      if (!autoridad || !registro || sobrantes.length) {
        console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto>');
        process.exitCode = 1;
      } else {
        void ejecutarDesdeWsl(autoridad, registro).then(resultado => {
          if (resultado.admitida) console.log(seleccionPilotoDocker.caso);
          else {
            console.error('El piloto no pudo completar la reserva. Revisar la etapa:', resultado.etapa ?? 'desconocida');
            process.exitCode = 1;
          }
        }).catch(() => {
          console.error('El piloto no pudo confirmar el recorrido. Revisar la custodia y las reservas persistentes.');
          process.exitCode = 1;
        });
      }
    }
          const resultado = await limpieza.query(eliminar, [[...ids], [...nombres]]);
          if (resultado.rowCount !== propios.size) throw negar();
          return resultado as QueryResult<Fila>;
        },
      };
    }

    export async function ejecutarParticipanteCatalogo(
      entrada: EntradaParticipante,
      canal: NonNullable<EfectosBootstrap['canal']>,
      instalacion: Omit<InstalacionProveedorReservado, 'proposito' | 'contexto'> & {
        readonly contexto: Omit<InstalacionProveedorReservado['contexto'], 'capacidades'>;
      },
    ): Promise<void> {
      if (process.env.NODE_ENV !== 'test' || entrada.solicitud.seleccion.length !== 1 ||
        entrada.solicitud.seleccion[0] !== archivo || entrada.solicitud.capacidades.length !== 1 ||
        entrada.solicitud.capacidades[0] !== 'leer' || entrada.solicitud.ejecucion !== instalacion.contexto.ejecucion ||
        entrada.solicitud.destino.instancia !== instalacion.contexto.destino.instancia ||
        entrada.solicitud.destino.base !== instalacion.contexto.destino.base) {
        throw new Error('SelecciÃ³n o contexto no autorizado para CA-1.');
      }

      const base = { ...instalacion, contexto: { ...instalacion.contexto, capacidades } };
      const cierres: (() => Promise<unknown>)[] = [];
      const errores: unknown[] = [];
      const salida = await arrancarParticipante(entrada, {
        canal,
        async instalarGuarda() {
          try { instalarProveedorReservado({ ...base, proposito: 'peticion' }); }
          catch (error: unknown) { errores.push(error); throw error; }
        },
        async cargarSuite() {
          try {
            const { pool } = await import('../../src/db');
            cierres.push(() => pool.end());
            const preparacion = crearPoolReservado({ ...base, proposito: 'preparacion' });
            const persistencia = crearPoolReservado({ ...base, proposito: 'persistencia' });
            const limpieza = crearPoolReservado({ ...base, proposito: 'limpieza' });
            for (const recurso of [preparacion, persistencia, limpieza]) cierres.push(() => recurso.end());
            const caso = await import('../../tests/integration/catalogo-variedades.integration.test');
            if (caso.nombreCaso !== nombreCaso || typeof caso.ejecutarCaso !== 'function') throw new Error('Caso de catÃ¡logo no autorizado.');
            const [{ ApolloServer }, { resolvers }, { crearCargadoresPedidos }, { default: express }, { readFile }, { resolve }] =
              await Promise.all([
                import('@apollo/server'), import('../../src/graphql/resolvers'), import('../../src/graphql/loaders'),
                import('express'), import('node:fs/promises'), import('node:path'),
              ]);
            const typeDefs = await readFile(resolve(__dirname, '../../src/graphql/schema.graphql'), 'utf8');
            const servidor = new ApolloServer<import('../../src/graphql/contexto').Contexto>({ typeDefs, resolvers });
            await servidor.start();
            cierres.unshift(() => servidor.stop());
            const app = express();
            // A invoca executeOperation directamente, sin sesiÃ³n ni listener HTTP.
            const contexto = { usuario: null, csrfToken: null, req: app.request, res: app.response, loaders: crearCargadoresPedidos() };
            const consultas = consultasCasoCatalogo(preparacion, persistencia, limpieza);
            await caso.ejecutarCaso({
              preparacion: consultas.preparacion as Pool['query'],
              persistencia: consultas.persistencia as Pool['query'],
              limpieza: consultas.limpieza as Pool['query'],
            }, servidor, contexto);
          } catch (error: unknown) {
            errores.push(error);
            throw error;
          }
        },
      });
      for (const cerrar of cierres) {
        try { await cerrar(); } catch (error: unknown) { errores.push(error); }
      }
      if (salida.codigoSalida !== 0 || errores.length > 0) {
        try { instalacion.puertos.retenerBarrera('cierre'); } catch (error: unknown) { errores.push(error); }
        if (errores.length === 1) throw errores[0];
        if (errores.length > 1) throw new AggregateError(errores, 'Fallaron CA-1 y el cierre de sus recursos.');
        throw new Error('No se pudo acreditar el participante de CA-1.');
      }
    }

    // Se ejecuta dentro del participante, con inventario y canal proporcionados por
    // el supervisor. La Ãºnica fachada que ve db.ts es la del proveedor reservado.
    export async function ejecutarParticipanteCatalogoPostgres(
      entrada: EntradaParticipante,
      canal: NonNullable<EfectosBootstrap['canal']>,
      inventario: Readonly<InventarioDocker>,
      password: string,
      instalacion: Omit<Parameters<typeof ejecutarParticipanteCatalogo>[2], 'adquirir'>,
    ): Promise<void> {
      const { contexto, puertos } = instalacion;
      const direccion = inventario.direccionPostgres;
      if (process.env.NODE_ENV !== 'test' || typeof direccion !== 'string' || !isIP(direccion) ||
        !password || password.trim() !== password || contexto.usuario !== 'origen_test_app' ||
        contexto.destino.base !== 'origen_test' || contexto.destino.base !== inventario.destino?.base ||
        contexto.destino.instancia !== inventario.destino.instancia || contexto.ruta.host !== inventario.ruta?.host ||
        contexto.ruta.puerto !== 5432 || inventario.ruta.puerto !== contexto.ruta.puerto ||
        inventario.accesoRestringidoVigente !== true || inventario.postgresPublicado !== false ||
        inventario.compartidoConDesarrollo !== false || inventario.esquemaPreparado !== true) {
        throw new Error('El destino PostgreSQL del participante no estÃ¡ acreditado.');
      }
      const { Pool: PoolPg } = await import('pg');
      const transporte = new PoolPg({
        host: direccion, port: 5432, database: contexto.destino.base, user: contexto.usuario,
        password, ssl: false, max: 2, connectionTimeoutMillis: 5000, query_timeout: 5000,
      });
      transporte.on('error', () => puertos.sesion.invalidar('actividad'));
      const errores: unknown[] = [];
      try {
        await ejecutarParticipanteCatalogo(entrada, canal, {
          ...instalacion,
          async adquirir() {
            const cliente = await transporte.connect();
            return {
              async identificar() {
                const resultado = await cliente.query<{ ip: string; puerto: number; base: string }>(
                  'SELECT host(inet_server_addr()) AS ip, inet_server_port() AS puerto, current_database() AS base',
                );
                const fila = resultado.rows[0];
                if (resultado.rows.length !== 1 || !fila || fila.ip !== direccion ||
                  fila.puerto !== contexto.ruta.puerto || fila.base !== contexto.destino.base) return undefined;
                return { destino: contexto.destino, ruta: contexto.ruta };
              },
              consultarCatalogo(sql, parametros) {
                return cliente.query<EstadoPrivilegiosTesting>(sql, parametros ? [...parametros] : undefined);
              },
              query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[]) {
                return consultarPostgresReservado<Fila>(cliente, sql, parametros, puertos.sesion.perdida);
              },
              liberar(descartar) { cliente.release(descartar); },
            };
          },
        });
      } catch (error: unknown) { errores.push(error); }
      try { await transporte.end(); } catch (error: unknown) {
        errores.push(error);
        try { puertos.retenerBarrera('cierre'); } catch (retencion: unknown) { errores.push(retencion); }
      }
      if (errores.length === 1) throw errores[0];
      if (errores.length > 1) throw new AggregateError(errores, 'Fallaron CA-1 y el drenaje de PostgreSQL.');
    }
    ### Piloto reservado de catÃ¡logo en Ubuntu WSL 2

    Desde la raÃ­z del repositorio, con las dependencias Node instaladas y el
    contexto de Docker Desktop autorizado, ejecutÃ¡:

    ```bash
    node --import tsx scripts/testing/entrada-piloto-docker.ts "$HOME/.config/origen/piloto-autoridad.json" "$HOME/.local/state/origen/piloto-reservas"
    ```

    La autoridad acordada entrega la constancia JSON del acceso al daemon y a
    las credenciales. Guardala fuera del checkout, con modo `0600` y bajo la
    cuenta que ejecuta el piloto. La constancia contiene:

    - `contexto`, `daemonId` y `endpoint` obtenidos del contexto autorizado.
      El endpoint debe ser el socket Unix local de Docker Desktop en WSL.
    - `uidSocket` y `gidSocket` numÃ©ricos del socket efectivo.
    - `custodios` como lista de cuentas autorizadas, `referencia` al acuerdo que
      acredita el alcance, y `vigenteHasta` como fecha ISO con zona horaria.
    - `alcance` con el valor `custodia-daemon-y-credenciales`.

    El archivo no contiene contraseÃ±as ni sustituye la comprobaciÃ³n del daemon,
    del socket y del proyecto. El directorio del registro debe existir en el
    filesystem Linux local, fuera del checkout, con modo `0700`. El piloto
    genera sus propias credenciales y selecciona Ãºnicamente
    Â«CA-1: devuelve variedades distintas con descripciÃ³nÂ». Si el cierre queda
    incierto, el registro y el proyecto quedan disponibles para la recuperaciÃ³n
    autorizada.
    ✓ • 226ms

## Activity

    $ Get-Content tests/pedidos.test.ts | Select-Object -Last 160; Get-Content scripts/testing/supervisor-piloto-docker.ts -TotalCount 120; git status --porcelain --untracked-files=no

    async function limpiarPedidoPropio(id: number, antes: EstadoPedidos, despues: EstadoPedidos): Promise<void> {
      const reserva = obtenerReservaPedidos();
      const cliente = await reserva.limpieza.connect();
      const errores: unknown[] = [];
      let transaccion = false;
      let descartar = true;
      try {
        await cliente.query('BEGIN');
        transaccion = true;
        await exigirExclusividad();
        const { rows } = await cliente.query('SELECT * FROM pedidos WHERE id = $1 FOR UPDATE', [id]);
        const actual = await leerEstadoPedidos(cliente);
        const propio = altaPropia(antes, actual, id);
        if (!propio || rows.length !== 1 || JSON.stringify(rows[0]) !== JSON.stringify(propio) ||
          !mismoEstado(actual, despues)) {
          throw new Error('CambiÃ³ la evidencia de propiedad antes de la limpieza.');
        }
        await exigirExclusividad();
        const borrado = await cliente.query('DELETE FROM pedidos WHERE id = $1', [id]);
        if (borrado.rowCount !== 1 || !mismoEstado(await leerEstadoPedidos(cliente), antes)) {
          throw new Error('El borrado no restituyÃ³ el estado previo de pedidos e Ã­tems.');
        }
        await exigirExclusividad();
        await cliente.query('COMMIT');
        transaccion = false;
        await exigirExclusividad();
        descartar = false;
      } catch (error) {
        errores.push(error);
        if (transaccion) {
          try { await cliente.query('ROLLBACK'); }
          catch (reversion) { errores.push(reversion); }
        }
        try { reserva.retener('escritura-incierta'); }
        catch (retencion) { errores.push(retencion); }
      } finally {
        try { cliente.release(descartar); }
        catch (error) { errores.push(error); }
      }
      propagarErrores(errores, 'FallÃ³ la limpieza o la reversiÃ³n del pedido.');
    }

    type RespuestaPedido = Awaited<ReturnType<typeof postConToken>>;

    async function comprobarCreacionLocal(
      enviar: () => Promise<RespuestaPedido>,
      comprobar: (respuesta: RespuestaPedido, errores: unknown[]) => void | Promise<void>,
      rechazoEsperado = false,
    ): Promise<void> {
      const reserva = obtenerReservaPedidos();
      await exigirExclusividad();
      const antes = await leerEstadoPedidos(reserva.persistencia);
      const errores: unknown[] = [];
      let id: number | undefined;
      let rechazoCorrecto = false;
      let huboRespuesta = false;
      try {
        await exigirExclusividad();
        const res = await enviar();
        const candidato: unknown = res.body?.id;
        huboRespuesta = true;
        if (typeof candidato === 'number' && Number.isInteger(candidato) && candidato > 0 && candidato <= 2147483647) {
          id = candidato;
        }
        await comprobar(res, errores);
        rechazoCorrecto = rechazoEsperado && errores.length === 0;
      } catch (error) {
        errores.push(error);
      } finally {
        try {
          await exigirExclusividad();
          const despues = await leerEstadoPedidos(reserva.persistencia);
          await exigirExclusividad();
          if (!huboRespuesta) reserva.retener('escritura-incierta');
          const intacto = mismoEstado(antes, despues);
          if (!intacto || (huboRespuesta && !rechazoCorrecto)) {
            if (id === undefined || !altaPropia(antes, despues, id)) {
              throw new Error('No se pudo acreditar la propiedad por ID. Puede quedar un residuo.');
            }
            await limpiarPedidoPropio(id, antes, despues);
          }
        } catch (cause) {
          errores.push(new Error('Limpieza sin confirmar bajo las garantÃ­as de aislamiento. Puede quedar un residuo.', { cause }));
          try { reserva.retener('escritura-incierta'); }
          catch (retencion) { errores.push(retencion); }
        }
      }
      propagarErrores(errores, 'Fallaron el caso de pedidos o su limpieza.');
    }

    describe('Pedidos', () => {
      let muffin: { id: number; precio: number };
      before(async () => {
        const reserva = obtenerReservaPedidos();
        await exigirExclusividad();
        const { rows } = await reserva.persistencia.query<{ id: number; precio: string | number }>(
          'SELECT id, precio_base AS precio FROM productos WHERE nombre = $1 AND activo AND tipo = $2',
          ['Muffin de chocolate', 'pasteleria'],
        ).catch(cause => {
          throw new Error('No se pudo verificar la preparaciÃ³n previa con identidad y privilegios autorizados.', { cause });
        });
        await exigirExclusividad();
        const producto = rows[0];
        if (rows.length !== 1 || !Number.isSafeInteger(producto.id) || producto.id <= 0 ||
          Number(producto.precio) !== 2500) {
          throw new Error('La preparaciÃ³n previa del Muffin de chocolate no estÃ¡ acreditada.');
        }
        muffin = { id: producto.id, precio: Number(producto.precio) };
      });

      test('CA-19: REST acepta 100 unidades y calcula el total', async () => {
        const cliente = 'CA19-' + randomBytes(10).toString('hex');
        await comprobarCreacionLocal(
          () => postConToken(agente(), '/api/pedidos', {
            mesa: '3',
            cliente,
            items: [{ productoId: muffin.id, cantidad: 100 }],
          }),
          res => {
            assert.equal(res.status, 201);
            assert.equal(res.body.items.length, 1);
            assert.equal(res.body.items[0].cantidad, 100);
            assert.equal(Number(res.body.total), 100 * muffin.precio);
          },
        );
      });

      test('CA-20: REST exige mesa y cliente sin guardar pedidos incompletos', async (t) => {
        const items = [{ productoId: muffin.id, cantidad: 1 }];

        async function contarFilas() {
          const { rows } = await obtenerReservaPedidos().persistencia.query<{ pedidos: string; items: string }>(
            `SELECT (SELECT count(*) FROM pedidos) AS pedidos,
                    (SELECT count(*) FROM pedido_items) AS items`
          );
          return rows[0];
        }

        for (const { omitido, error } of [
          { omitido: 'mesa', error: 'La mesa no es vÃ¡lida.' },
          { omitido: 'cliente', error: 'El nombre del cliente no es vÃ¡lido.' },
        ]) {
          await t.test(`sin ${omitido}`, async () => {
            const marca = randomBytes(10).toString('hex');
            const datos = omitido === 'mesa' ? { cliente: marca } : { mesa: marca };
            const antes = await contarFilas();
            await comprobarCreacionLocal(
              () => postConToken(agente(), '/api/pedidos', { ...datos, items }),
              async (res, errores) => {
                try { assert.equal(res.status, 400); } catch (fallo) { errores.push(fallo); }
                try { assert.deepEqual(res.body, { error }); } catch (fallo) { errores.push(fallo); }
                try { assert.deepEqual(await contarFilas(), antes); } catch (fallo) { errores.push(fallo); }
              },
              true,
            );
          });
        }
      });
    });
    import { entradaCoincide, evidenciaDockerCoincide, identificadorExplicito, type InventarioDocker, type PerfilTesting, type RutaTesting } from '../../src/testing/reserva-exclusiva';
    import type { MarcaPersistente, ControlRecorrido, PuertosDrenaje, ResultadoCierre, SupervisorCierreReserva, RegistroCierreReserva } from './cierre-reserva';
    import { arrancarParticipante, type EntornoExplicito, type IdentidadProceso, type EfectosBootstrap, type SalidaBootstrap, type SolicitudParticipante } from './bootstrap-reserva';
    import type { RegistroReserva } from './reserva-exclusiva';
    import type { SesionControlVerificable } from './sesion-control';

    type PerfilDocker = Extract<PerfilTesting, { readonly tipo: 'docker' }>;
    type PlanParticipantePiloto = Omit<SolicitudParticipante, 'proceso'>;

    export const seleccionPilotoDocker = Object.freeze({
      archivo: 'tests/integration/catalogo-variedades.integration.test.ts',
      caso: 'CA-1: devuelve variedades distintas con descripciÃ³n',
    } as const);

    export interface EvidenciaPreflightDocker {
      readonly proyecto: string;
      readonly identidades: {
        readonly postgres: string;
        readonly control: string;
        readonly red: string;
        readonly volumen: string;
      };
      readonly registroHost: {
        readonly custodiaAcreditada: boolean;
        readonly filesystemLocal: boolean;
        readonly permisosPrivados: boolean;
      };
      readonly esquemaVerificado: boolean;
      readonly catalogoVacio: boolean;
    }

    interface ReservaPilotoDocker {
      readonly marca: MarcaPersistente;
      readonly sesion: SesionControlVerificable;
    }

    export interface ContextoPilotoDocker extends ReservaPilotoDocker {
      readonly solicitud: SolicitudParticipante;
    }

    export interface PuertosSupervisorPilotoDocker {
      // Observa el proyecto que ya aprovisionÃ³ el host, sin abrir conexiones PostgreSQL.
      inspeccionar(perfil: PerfilDocker): Promise<InventarioDocker>;
      // Acredita sobre el inventario inspeccionado. Las sondas de solo lectura
      // usan ese destino y cierran antes de devolver evidencia.
      preflight(
        perfil: PerfilDocker,
        ejecucion: string,
        inventarioAcreditado: Readonly<InventarioDocker>,
      ): Promise<EvidenciaPreflightDocker>;
      readonly registro: RegistroReserva & RegistroCierreReserva;
      conectarControl(
        perfil: PerfilDocker,
        inventario: InventarioDocker,
      ): Promise<SesionControlVerificable>;
      // Si el lanzamiento falla antes de devolver la identidad, este puerto conserva
      // el handle y se ocupa de detener el proceso. El supervisor conserva la marca.
      participante(contexto: ReservaPilotoDocker & { readonly solicitud: PlanParticipantePiloto }): {
        readonly proceso: IdentidadProceso;
        readonly entorno: EntornoExplicito;
        readonly efectos: EfectosBootstrap;
      } | Promise<{
        readonly proceso: IdentidadProceso;
        readonly entorno: EntornoExplicito;
        readonly efectos: EfectosBootstrap;
      }>;
      recorrido(contexto: ContextoPilotoDocker): ControlRecorrido;
      drenaje(contexto: ContextoPilotoDocker): PuertosDrenaje;
      readonly cierre: SupervisorCierreReserva;
    }

    export interface SolicitudPilotoDocker {
      readonly ejecucion: string;
      readonly perfil: PerfilDocker;
      readonly ruta: RutaTesting;
      readonly solicitud: PlanParticipantePiloto;
      readonly plazoCierreMs: number;
    }

    export interface ResultadoPilotoDocker {
      readonly admitida: boolean;
      readonly bootstrap?: SalidaBootstrap;
      readonly cierre?: ResultadoCierre;
      readonly etapa?: 'perfil' | 'registro' | 'control' | 'bloqueo' | 'bootstrap' | 'cierre';
    }

    // El host aprovisiona el proyecto antes de entrar en el supervisor.
    export async function ejecutarPilotoDocker(
      solicitud: SolicitudPilotoDocker,
      puertos: PuertosSupervisorPilotoDocker,
    ): Promise<ResultadoPilotoDocker> {
      const { ejecucion, perfil, ruta, plazoCierreMs, solicitud: plan } = solicitud;
      const rutaSuite = seleccionPilotoDocker.archivo;
      if (!identificadorExplicito(ejecucion) || !entradaCoincide(perfil, ruta) ||
        plan.ejecucion !== ejecucion || plan.modo !== 'test' || 'proceso' in plan ||
        plan.destino.instancia !== perfil.destino.instancia ||
        plan.destino.base !== perfil.destino.base ||
        plan.seleccion.length !== 1 || plan.seleccion[0] !== rutaSuite ||
        plan.capacidades.length !== 1 || plan.capacidades[0] !== 'leer') {
        return { admitida: false, etapa: 'perfil' };
      }

      let inventario: InventarioDocker;
      try {
        inventario = await puertos.inspeccionar(perfil);
      } catch {
        return { admitida: false, etapa: 'perfil' };
      }

      if (!evidenciaDockerCoincide(perfil, inventario)) {
        return { admitida: false, etapa: 'perfil' };
      }

      let preflight: EvidenciaPreflightDocker;
      try {
        preflight = await puertos.preflight(perfil, ejecucion, inventario);
      } catch {
        return { admitida: false, etapa: 'perfil' };
      }

    ✓ • 274ms

## Activity

    $ Get-Content docker/testing/preparar.sql; rg -n 'preparaci.n|referencia|catalogoVacio|schema|permiso' scripts/testing/sonda-postgres-preflight.ts src/testing/operaciones-reserva.ts; Get-Content openspec/changes/correccion-limpieza-pedidos-test/specs/limpieza-pedidos-test/spec.md -Encoding utf8
    -- Ejecutar con psql 16 como administrador solo en una instancia nueva y dedicada.
    \set ON_ERROR_STOP on
    \set ECHO none
    BEGIN;
    SET LOCAL search_path = public;
    SET LOCAL password_encryption = 'scram-sha-256';

    DO $$
    BEGIN
      IF current_database() <> 'origen_test'
         OR NOT EXISTS (SELECT FROM pg_roles WHERE rolname = current_user AND rolsuper)
         OR EXISTS (SELECT FROM pg_database WHERE NOT datistemplate
                      AND datname NOT IN ('postgres', 'origen_test'))
         OR EXISTS (SELECT FROM pg_roles WHERE rolname = 'origen_test_app')
         OR EXISTS (SELECT FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                      WHERE n.nspname = 'public') THEN
        RAISE EXCEPTION 'Se requiere una base origen_test vacÃ­a en una instancia exclusiva y un rol nuevo.';
      END IF;
    END
    $$;

    \set clave ''
    \getenv clave DB_PASSWORD
    SELECT :'clave' ~ '[^[:space:]]' AS clave_valida \gset
    \if :clave_valida
      CREATE ROLE origen_test_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
        NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD :'clave';
    \else
      DO $$ BEGIN RAISE EXCEPTION 'Falta la clave del rol de testing.'; END $$;
    \endif
    \unset clave

    REVOKE ALL ON DATABASE origen_test FROM PUBLIC;
    GRANT CONNECT, TEMPORARY ON DATABASE origen_test TO origen_test_app;
    REVOKE CREATE ON SCHEMA public FROM PUBLIC;
    GRANT USAGE ON SCHEMA public TO origen_test_app;

    -- Instalar Ãºnicamente el DDL compartido. El rol habitual de desarrollo queda fuera.
    \ir ../initdb/01-esquema.sql

    -- El cambio de propietario tambiÃ©n transfiere las secuencias SERIAL vinculadas.
    ALTER TABLE public.usuarios OWNER TO origen_test_app;
    ALTER TABLE public.productos OWNER TO origen_test_app;
    ALTER TABLE public.pedidos OWNER TO origen_test_app;
    ALTER TABLE public.pedido_items OWNER TO origen_test_app;
    ALTER TABLE public.comentarios OWNER TO origen_test_app;
    COMMIT;
    src/testing/operaciones-reserva.ts:5:export type PropositoOperacion = 'preparacion' | 'peticion' | 'persistencia' | 'limpieza' | 'commit' | 'reset' | 'seed';
    scripts/testing/sonda-postgres-preflight.ts:34:    readonly catalogoVacio?: boolean;
    scripts/testing/sonda-postgres-preflight.ts:130:            const filas = await consultar('SELECT NOT EXISTS (SELECT 1 FROM public.productos) AS "catalogoVacio"');
    scripts/testing/sonda-postgres-preflight.ts:131:            if (filas.length !== 1 || filas[0]?.catalogoVacio !== true) throw fallo();
    scripts/testing/sonda-postgres-preflight.ts:132:            return { esquemaVerificado: true, catalogoVacio: true };
    scripts/testing/sonda-postgres-preflight.ts:233:          if (evidencia?.esquemaVerificado !== true || evidencia.catalogoVacio !== true) {
    scripts/testing/sonda-postgres-preflight.ts:238:          return { esquemaVerificado: true, catalogoVacio: true };
    # Delta de limpieza de pedidos

    ## ADDED Requirements

    ### Requirement: Limpieza ante los resultados de las regresiones REST de creación

    Cada ejecución de CA-19 y cada subcaso de CA-20 de `crear-pedido` SHALL distinguir rechazo sin escritura, alta propia acreditada y resultado incierto. La limpieza MUST conservar las aserciones, los datos enviados y todos los fallos. Solo un ID válido devuelto por ese POST y acreditado como nuevo y propio habilita el borrado parametrizado. Quedan prohibidos los selectores por coincidencias, la limpieza global, el reset y el seed.

    #### Scenario: CA-4 Alta de cien unidades con coincidencias previas

    - **GIVEN** CA-19 con el cliente aleatorio original, mesa `3`, cien unidades de Muffin de chocolate y un pedido anterior con igual cliente y mesa e ítems propios
    - **WHEN** el POST devuelve el ID de la única alta acreditada
    - **THEN** se registra antes de cualquier aserción funcional y se comprueban HTTP 201, un ítem, cantidad 100 y total igual a 100 por el precio del producto
    - **AND** se elimina únicamente ese pedido por ID parametrizado con sus ítems y permanecen intactas todas las filas anteriores

    #### Scenario: CA-5 Fallo funcional posterior al alta de CA-19

    - **GIVEN** un ID devuelto y propio registrado antes de las comprobaciones
    - **WHEN** falla una aserción de estado, ítems, cantidad o importe
    - **THEN** se limpia por ese ID aunque falle la primera aserción y se conserva el fallo original

    #### Scenario: CA-6 Rechazos correctos de CA-20 sin borrados

    - **GIVEN** los dos subcasos originales con una unidad de Muffin de chocolate y pedidos previos que coinciden con la marca en cliente o mesa
    - **WHEN** se omite mesa y luego se omite cliente en peticiones independientes
    - **THEN** cada respuesta tiene HTTP 400 y cuerpo exacto `{"error":"La mesa no es válida."}` y `{"error":"El nombre del cliente no es válido."}` respectivamente
    - **AND** cada subcaso comprueba ambos conteos antes y después del POST sin nuevas filas, conserva pedidos e ítems previos y no intenta ningún borrado

    #### Scenario: CA-7 Alta inesperada acreditada en CA-20

    - **GIVEN** cualquiera de las dos omisiones de CA-20
    - **WHEN** se crea un pedido y la respuesta devuelve su ID válido con propiedad inequívoca
    - **THEN** se registra el ID inmediatamente y se evalúa la ausencia de escrituras antes de limpiar, incluso si el estado o el cuerpo son incorrectos
    - **AND** solo se limpia por ese ID parametrizado, se preservan las filas anteriores y el subcaso falla aun si la limpieza tiene éxito

    #### Scenario: CA-8 Falta de evidencia de propiedad

    - **GIVEN** un alta esperada, una creación inesperada o un resultado anómalo en cualquiera de los casos
    - **WHEN** falta el ID, es inválido, ya existía, no corresponde al alta, hay varias altas posibles o no se puede verificar la propiedad
    - **THEN** el caso falla sin intentar borrar, informa la causa y cualquier posible residuo, y conserva los errores funcionales
    - **AND** ni una marca coincidente ni una diferencia de filas permiten reconstruir el ID para borrar

    #### Scenario: CA-9 Error durante la limpieza

    - **GIVEN** una creación propia acreditada con o sin fallo funcional previo
    - **WHEN** falla el borrado, no afecta exactamente un pedido o falla la comprobación del estado final
    - **THEN** el caso falla e informa el error de limpieza y el posible residuo junto con todo fallo original sin ampliar el borrado

    #### Scenario: CA-10 Pérdida de garantías de aislamiento

    - **GIVEN** una ejecución sin garantía de exclusividad, identidad efectiva o privilegios autorizados
    - **WHEN** se intenta iniciar el caso o limpiar un alta
    - **THEN** se interrumpe antes de la escritura afectada y se reporta el riesgo sin exponer secretos ni descartar errores anteriores
    ✓ • 93ms

## Activity

    $ Get-Content scripts/testing/entrada-piloto-docker.ts | Select-Object -Last 20; Get-Content scripts/testing/transporte-postgres-reservado.ts; Get-Content src/app.ts | Select-Object -Last 65; Get-Content tests/pedidos.test.ts -TotalCount 75; rg -n 'escuchar|preparar' scripts/testing/bootstrap-reserva.ts
    }

    if (require.main === module) {
      const [autoridad, registro, ...sobrantes] = process.argv.slice(2);
      if (!autoridad || !registro || sobrantes.length) {
        console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto>');
        process.exitCode = 1;
      } else {
        void ejecutarDesdeWsl(autoridad, registro).then(resultado => {
          if (resultado.admitida) console.log(seleccionPilotoDocker.caso);
          else {
            console.error('El piloto no pudo completar la reserva. Revisar la etapa:', resultado.etapa ?? 'desconocida');
            process.exitCode = 1;
          }
        }).catch(() => {
          console.error('El piloto no pudo confirmar el recorrido. Revisar la custodia y las reservas persistentes.');
          process.exitCode = 1;
        });
      }
    }
    import type { PoolClient, QueryResultRow } from 'pg';
    import type { RechazoSqlConfirmado } from '../../src/testing/operaciones-reserva';

    const esperaProtocoloMs = 5000;

    export async function consultarPostgresReservado<Fila extends QueryResultRow>(
      cliente: PoolClient, sql: string, parametros: readonly unknown[], perdida: AbortSignal,
    ) {
      const conexion = cliente.connection;
      let rechazoServidor: unknown;
      let interrumpida = false;
      let resolverEstado!: (abortada: boolean) => void;
      const estado = new Promise<boolean>(resolve => { resolverEstado = resolve; });
      const registrarRechazo = (error: unknown) => { rechazoServidor = error; };
      const recibirEstado = (mensaje: { status?: string }) => {
        resolverEstado(rechazoServidor !== undefined && mensaje.status === 'E');
      };
      const interrumpir = () => {
        interrumpida = true;
        resolverEstado(false);
      };
      let reloj: ReturnType<typeof setTimeout> | undefined;

      // pg rechaza la promesa al procesar ErrorResponse. ReadyForQuery puede
      // llegar despuÃ©s y es el que acredita el estado de esta misma conexiÃ³n.
      conexion.once('errorMessage', registrarRechazo);
      conexion.once('readyForQuery', recibirEstado);
      cliente.once('error', interrumpir);
      cliente.once('end', interrumpir);
      perdida.addEventListener('abort', interrumpir, { once: true });
      try {
        return await cliente.query<Fila>(sql, [...parametros]);
      } catch (error) {
        if (error instanceof Error && error === rechazoServidor && !perdida.aborted && !interrumpida) {
          reloj = setTimeout(interrumpir, esperaProtocoloMs);
          if (await estado && !perdida.aborted && !interrumpida && Object.isExtensible(error)) {
            const evidencia = {
              estado: 'rechazo-sql-confirmado', transaccion: 'abortada',
            } satisfies Omit<RechazoSqlConfirmado, 'error'>;
            Object.defineProperty(error, 'evidencia', { value: evidencia });
          }
        }
        throw error;
      } finally {
        clearTimeout(reloj);
        conexion.removeListener('errorMessage', registrarRechazo);
        conexion.removeListener('readyForQuery', recibirEstado);
        cliente.removeListener('error', interrumpir);
        cliente.removeListener('end', interrumpir);
        perdida.removeEventListener('abort', interrumpir);
      }
    }
       *  - helmet (cabeceras de seguridad: CSP, X-Content-Type-Options, HSTS...)
       *  - lÃ­mite de tamaÃ±o del cuerpo mÃ¡s estricto por ruta
       *  - rate limiting global
       *  - polÃ­tica de CORS restringida al propio origen
       *  - helmet CSP ademÃ¡s sirve como capa extra frente al XSS
       */
      app.use(
        helmet({
          contentSecurityPolicy: {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:'],
              fontSrc: ["'self'", 'data:'],
              connectSrc: ["'self'"],
              objectSrc: ["'none'"],
              baseUri: ["'self'"],
              frameAncestors: ["'none'"],
              formAction: ["'self'"],
            },
          },
        })
      );

      // /graphql va antes del parser global: body-parser no vuelve a leer un cuerpo
      // ya leÃ­do, asÃ­ que el lÃ­mite que vale es el del primer parser.
      app.use(
        '/graphql',
        express.json({ limit: '100kb' }),
        manejarExcesoGraphQL,
        expressMiddleware(servidor, { context: crearContexto })
      );

      app.use(express.json({ limit: '1mb' }));
      app.use(express.urlencoded({ extended: true }));

      // Archivos subidos por el panel de administraciÃ³n.
      app.use('/uploads', express.static(config.uploadsDir));

      // Sitio web estÃ¡tico
      app.use(express.static(path.join(__dirname, 'public')));

      // --- API --------------------------------------------------------------------
      app.get('/api/salud', (req, res) => {
        res.json({ ok: true, servicio: 'cafeteria-origen', hora: new Date().toISOString() });
      });

      app.use('/api/auth', authRoutes);
      app.use('/api/productos', productosRoutes);
      app.use('/api/pedidos', pedidosRoutes);
      app.use('/api/reportes', reportesRoutes);
      app.use('/api/comentarios', comentariosRoutes);
      app.use('/api/admin', adminRoutes);
      app.use('/api/_diagnostico', debugRoutes);

      app.use('/api', rutaNoEncontrada);

      app.use(manejadorErrores);

      return app;
    }

    /** La app real: la usan src/server.ts y los tests. */
    export default crearApp();
    import { test, before, after, describe } from 'node:test';
    import assert from 'node:assert/strict';
    import { randomBytes } from 'node:crypto';
    import * as db from '../src/db';
    import { obtenerReservaPedidos, seleccionReservadaPedidos } from './adopcion-reserva-pedidos';
    import { agente, prepararBase, postConToken, patchConToken, productoPorNombre } from './helpers';

    describe('Pedidos', { skip: seleccionReservadaPedidos() }, () => {
      const pedidosCreados: number[] = [];

      before(async () => {
        await prepararBase();
      });

      after(async () => {
        if (pedidosCreados.length === 0) return;
        await db.query('DELETE FROM pedidos WHERE id = ANY($1::int[])', [pedidosCreados]);
      });

      test('POST /api/pedidos calcula el total del pedido', async () => {
        const espresso = await productoPorNombre('Espresso Pocillo Colombia'); // $5740
        const muffin = await productoPorNombre('Muffin de chocolate'); // $2500

        const res = await postConToken(agente(), '/api/pedidos', {
          mesa: '3',
          cliente: 'Ana',
          items: [
            { productoId: espresso.id, cantidad: 2 },
            { productoId: muffin.id, cantidad: 1 },
          ],
        });
        const id = Number(res.body?.id);
        if (Number.isInteger(id)) pedidosCreados.push(id);

        assert.equal(res.status, 201);
        assert.equal(res.body.mesa, '3');
        assert.equal(res.body.cliente, 'Ana');
        assert.equal(res.body.estado, 'abierto');
        // 5740 x 2 + 2500 x 1 = 13980
        assert.equal(Number(res.body.total), 13980);
        assert.equal(res.body.items.length, 2);
      });

      test('el total es la suma de calcularPrecio() por cantidad', async () => {
        const filtrado = await productoPorNombre('Filtrado Taza grande Brasil'); // $6700

        const res = await postConToken(agente(), '/api/pedidos', {
          mesa: '1',
          cliente: 'Beto',
          items: [{ productoId: filtrado.id, cantidad: 3 }],
        });
        const id = Number(res.body?.id);
        if (Number.isInteger(id)) pedidosCreados.push(id);

        assert.equal(res.status, 201);
        assert.equal(Number(res.body.total), 6700 * 3);
      });

      test('GET /api/pedidos lista los pedidos de todas las mesas', async () => {
        const res = await agente().get('/api/pedidos');
        assert.equal(res.status, 200);
        assert.ok(Array.isArray(res.body.pedidos));
        assert.ok(res.body.pedidos.length >= 2);
      });

      test('GET /api/pedidos/:id devuelve el pedido con sus items', async () => {
        const etiopia = await productoPorNombre('Espresso Taza grande EtiopÃ­a'); // $11140

        const creado = await postConToken(agente(), '/api/pedidos', {
          mesa: '7',
          cliente: 'Caro',
          items: [{ productoId: etiopia.id, cantidad: 1 }],
        });
        const id = Number(creado.body?.id);
        if (Number.isInteger(id)) pedidosCreados.push(id);
    5:export type CapacidadParticipante = 'leer' | 'preparar' | 'escuchar';
    105:      capacidad === 'leer' || capacidad === 'preparar' || capacidad === 'escuchar');
    ✓ • 159ms

## Activity

    $ rg -n 'funcion|preparaci.n|escrit|operaci.n' openspec/changes/reserva-exclusiva-testing/specs/reserva-exclusiva-testing/spec.md; rg -n 'extern|inspect|vigente' scripts/testing/entrada-piloto-docker.ts; Get-Content scripts/testing/entrada-piloto-docker.ts -TotalCount 165
    5:El runner SHALL admitir únicamente destinos dedicados autorizados según la decisión 56 y `base-testing`. MUST evaluar evidencia de topología, configuración y alcance según el perfil antes de conectar al destino. La autorización operativa exige una frontera vigente que restrinja el acceso de escritura a participantes admitidos.
    19:- **AND** rechaza sin conectar ni lanzar la suite si faltan datos, hay un miembro externo, infraestructura compartida con desarrollo, un observador no autorizado con credenciales de escritura o un servicio distinto aunque se llame `db-test`.
    23:El runner SHALL prevalerse de una barrera persistente de admisión por destino canónico y del bloqueo de sesión PostgreSQL para coordinar con los participantes compatibles. La infraestructura MUST acreditar el contexto de cada participante por un canal activo controlado por el runner antes de cargar la aplicación, importar la suite o habilitar su preparación. Los procesos de aplicación MUST usar el destino y modo aprobados, sin recurrir a valores por defecto.
    44:#### Scenario: CA-6 Imports y preparación antes del primer efecto
    48:- **THEN** la evaluación de módulos, la construcción del pool, la preparación y la escucha solo aparecen en la traza después de la acreditación y de instalar la guarda
    58:### Requirement: Control de conexiones y operaciones durante el recorrido
    60:La infraestructura SHALL comprobar la reserva en cada operación de una conexión potencialmente escritora. MUST verificar destino, identidad efectiva y de sesión y privilegios de `base-testing` en el mismo cliente que escribe, incluso tras un préstamo o reconexión. La preparación, las peticiones, la verificación de persistencia y la limpieza propia MUST permanecer dentro del recorrido acreditado.
    65:- **WHEN** la aplicación, un fixture o la preparación intenta operar con ese cliente
    72:- **THEN** se observa la autorización vigente en cada camino de acceso y la verificación del cliente real antes de habilitar su tramo escritor
    73:- **AND** solicitar reset o seed desde una selección de limpieza individual o usar un cliente no registrado se rechaza antes de la operación, incluso con un token de reset válido.
    75:#### Scenario: CA-10 Pérdida observable antes de una escritura o limpieza
    78:- **WHEN** llega esa señal antes de despachar una nueva operación o un `COMMIT`
    82:#### Scenario: CA-11 Propiedad dudosa, fallo previo y resultado de escritura incierto
    84:- **GIVEN** un error del caso y un recurso cuya propiedad no está acreditada, o una escritura ya enviada cuyo resultado no se pudo conocer tras perder garantías
    115:- **WHEN** se evalúan admisión, importación, operación, pérdida y cierre con dobles
    233:        if ((await pedir('vigilar')).vigente !== true) { perder.abort(); throw fallo(); }
    387:      typeof aprobado.vigenteHasta !== 'string' || !Number.isSafeInteger(aprobado.uidSocket) ||
    393:  const { contexto, daemonId, endpoint, vigenteHasta, uidSocket, gidSocket } = aprobado;
    396:    if (contexto !== contextoActual || daemonId !== daemonActual || !(Date.parse(vigenteHasta) > Date.now()) ||
    398:    const contextoEfectivo = await dockerAutoridad.ejecutar(['context', 'inspect', contexto, '--format', formatoEndpointContexto]);
    430:              const respuesta = await docker.ejecutar(['container', 'inspect', '--format', formatosInspeccionDocker.frontera, id]);
    import { randomUUID } from 'node:crypto';
    import { lstat, open, realpath, stat } from 'node:fs/promises';
    import { constants } from 'node:fs';
    import { isAbsolute, resolve } from 'node:path';
    import { release } from 'node:os';
    import { crearAlmacenMarcasDisco } from './almacen-marcas-disco';
    import { crearSupervisorCierre } from './cierre-reserva';
    import { crearCustodiaRegistroHostLinux } from './custodia-registro-piloto';
    import { formatosInspeccionDocker, inspeccionarDockerHost, type PuertosInspeccionDockerHost } from './inspeccion-docker-host';
    import { crearPreflightPilotoDocker, type PuertosPreflightPilotoDocker } from './preflight-piloto-docker';
    import { crearRegistroPersistente } from './registro-persistente';
    import { crearProyectoComposePiloto, crearTransporteComandosDocker, formatoEndpointContexto } from './transporte-comandos-docker';
    import { escribirPiloto, mensajesPiloto, objeto } from './control-piloto-docker';
    import type { ChildProcessWithoutNullStreams } from 'node:child_process';
    import type { SesionControlVerificable } from './sesion-control';
    import type { IdentidadProceso } from './bootstrap-reserva';
    import type { MarcaPersistente } from './cierre-reserva';
    import { setTimeout as esperar } from 'node:timers/promises';
    import {
      ejecutarPilotoDocker, seleccionPilotoDocker,
      type PuertosSupervisorPilotoDocker, type ResultadoPilotoDocker, type SolicitudPilotoDocker,
    } from './supervisor-piloto-docker';

    export { seleccionPilotoDocker };

    type ControlPiloto = Pick<PuertosSupervisorPilotoDocker, 'conectarControl' | 'participante' | 'recorrido' | 'drenaje'> &
      Pick<PuertosPreflightPilotoDocker, 'abrirSonda'>;

    export async function conectarCanalControlPiloto(proceso: Pick<ChildProcessWithoutNullStreams, 'stdin' | 'stdout' | 'stderr'> & {
      once(evento: 'error', listener: (error: Error) => void): void;
      once(evento: 'close', listener: (codigo: number | null, senal: NodeJS.Signals | null) => void): void;
    }, confirmarCierre?: () => Promise<boolean>, comprobarAutoridad?: () => Promise<void>,
    comprobarMarca?: (marca: MarcaPersistente) => Promise<boolean>): Promise<
      ControlPiloto & { cerrarCanal(): Promise<void>; resolverDbTest(): Promise<readonly string[]> }
    > {
      const perder = new AbortController();
      const fallo = () => new Error('El canal del control piloto no pudo confirmarse.');
      let turno = Promise.resolve();
      let id = 0;
      let finalizando = false;
      let cierre: Promise<void> | undefined;
      let responder: ((valor: unknown) => void) | undefined;
      let participante: IdentidadProceso | undefined;
      const terminado = new Promise<boolean>(resolver => {
        proceso.once('error', () => { perder.abort(); resolver(false); });
        proceso.once('close', (codigo, senal) => {
          if (!finalizando || codigo !== 0 || senal !== null) perder.abort();
          resolver(codigo === 0 && senal === null);
        });
      });
      proceso.stdin.on('error', () => perder.abort());
      proceso.stderr.resume();
      void (async () => {
        for await (const respuesta of mensajesPiloto(proceso.stdout)) {
          if (!responder) throw fallo();
          const resolver = responder;
          responder = undefined;
          resolver(respuesta);
        }
        if (!finalizando) perder.abort();
      })().catch(() => perder.abort());

      function pedir(tipo: string, datos: object = {}) {
        const promesa = turno.then(async () => {
          if (perder.signal.aborted || finalizando) throw fallo();
          if (comprobarAutoridad && tipo !== 'cerrar' && tipo !== 'salir') {
            try { await comprobarAutoridad(); } catch { perder.abort(); proceso.stdin.destroy(); throw fallo(); }
          }
          if (tipo === 'salir') finalizando = true;
          const correlacion = ++id;
          const espera = new Promise<unknown>(resolver => { responder = resolver; });
          const vencimiento = AbortSignal.timeout(15_000);
          const interrupcion = AbortSignal.any([perder.signal, vencimiento]);
          const interrumpir = () => responder?.(undefined);
          interrupcion.addEventListener('abort', interrumpir, { once: true });
          try {
            if (interrupcion.aborted) throw fallo();
            const recibida = await Promise.race([
              escribirPiloto(proceso.stdin, { ...datos, id: correlacion, tipo }).then(() => espera),
              espera,
            ]);
            if (interrupcion.aborted || !objeto(recibida) || recibida.id !== correlacion ||
              recibida.ok !== true || !objeto(recibida.resultado)) throw fallo();
            return recibida.resultado;
          } catch {
            perder.abort();
            proceso.stdin.destroy();
            throw fallo();
          } finally {
            responder = undefined;
            interrupcion.removeEventListener('abort', interrumpir);
          }
        });
        turno = promesa.then(() => undefined, () => undefined);
        return promesa;
      }

      function cerrarCanal() {
        cierre ??= (async () => {
          if (!perder.signal.aborted) {
            try { if ((await pedir('salir')).fin !== true) perder.abort(); }
            catch { perder.abort(); }
          }
          proceso.stdin.end();
          const plazo = AbortSignal.timeout(10_000);
          const confirmacion = await Promise.race([terminado, new Promise<boolean>(resolve => {
            plazo.addEventListener('abort', () => resolve(false), { once: true });
          })]);
          if (!confirmacion || perder.signal.aborted) { perder.abort(); throw fallo(); }
        })();
        return cierre;
      }

      if ((await pedir('inicio')).listo !== true) { proceso.stdin.destroy(); throw fallo(); }
      return {
        cerrarCanal,
        async resolverDbTest() {
          const { ips } = await pedir('resolver');
          if (!Array.isArray(ips) || !ips.every((ip): ip is string => typeof ip === 'string')) throw fallo();
          return ips;
        },
        async participante({ solicitud, sesion, marca }) {
          if (comprobarMarca && !await comprobarMarca(marca)) throw fallo();
          const respuesta = await pedir('lanzar', { plan: solicitud, marca });
          const identidad = respuesta.proceso;
          if (!objeto(identidad) || typeof identidad.pid !== 'number' || !Number.isSafeInteger(identidad.pid) ||
              identidad.pid <= 0 || typeof identidad.inicio !== 'string' || !/^\d+$/.test(identidad.inicio)) throw fallo();
          const procesoAsignado = Object.freeze({ pid: identidad.pid, inicio: identidad.inicio });
          participante = procesoAsignado;
          return {
            proceso: procesoAsignado,
            entorno: { NODE_ENV: 'test', DB_NAME: solicitud.destino.base },
            efectos: {
              canal: {
                desconexion: perder.signal,
                async solicitar(presentada) {
                  await sesion.verificarBloqueo();
                  return presentada.ejecucion === solicitud.ejecucion &&
                    presentada.proceso.pid === procesoAsignado.pid && presentada.proceso.inicio === procesoAsignado.inicio
                    ? { aceptada: true, participante: presentada } : { aceptada: false };
                },
              },
              async instalarGuarda() { await sesion.verificarBloqueo(); },
              async cargarSuite(seleccion) {
                if (seleccion.length !== 1 || seleccion[0] !== seleccionPilotoDocker.archivo ||
                    (await pedir('ejecutar')).iniciado !== true) throw fallo();
                const plazo = AbortSignal.any([perder.signal, AbortSignal.timeout(60_000)]);
                while (!plazo.aborted) {
                  const estado = await pedir('estado');
                  if (estado.terminado === true) {
                    if (estado.exitoso === true) return;
                    throw new Error('FallÃ³ el caso CA-1 de catÃ¡logo en el participante.');
                  }
                  await esperar(200, undefined, { signal: plazo });
                }
                throw fallo();
              },
            },
          };
        },
        recorrido({ marca, solicitud }) {
          if (!participante || participante.pid !== solicitud.proceso.pid || participante.inicio !== solicitud.proceso.inicio) throw fallo();
          return { marca, hijo: participante, descendientes: [], backends: [] };
        },
        drenaje({ solicitud, sesion }) {
    ✓ • 137ms

## Activity

    $ Get-Content src/app.ts -TotalCount 94; Get-Content src/config.ts; Get-Content src/routes/pedidos.routes.ts -TotalCount 80; Get-Content node_modules/supertest/lib/test.js -TotalCount 120; Get-Content node_modules/supertest/lib/agent.js -TotalCount 80
    import fs from 'fs';
    import path from 'path';
    import express from 'express';
    import type { ErrorRequestHandler, Express } from 'express';
    import helmet from 'helmet';
    import { expressMiddleware } from '@apollo/server/express4';

    import config from './config';
    import { rutaNoEncontrada, manejadorErrores } from './middleware/errores';
    import authRoutes from './routes/auth.routes';
    import productosRoutes from './routes/productos.routes';
    import pedidosRoutes from './routes/pedidos.routes';
    import reportesRoutes from './routes/reportes.routes';
    import comentariosRoutes from './routes/comentarios.routes';
    import adminRoutes from './routes/admin.routes';
    import debugRoutes from './routes/debug.routes';
    import { crearContexto } from './graphql/contexto';
    import { resolvers } from './graphql/resolvers';
    import { errorConMensajeFijo } from './graphql/seguridad';
    import { crearServidor } from './graphql/servidor';
    import type { ResolversGraphQL } from './graphql/servidor';

    /**
     * Esquema y resolvers de /graphql (design, secciÃ³n 2). Sin opciones se usa el
     * esquema real; los tests pasan un esquema chico propio.
     */
    export interface OpcionesGraphQL {
      typeDefs?: string;
      resolvers?: ResolversGraphQL;
    }

    /** Esquema real. La ruta es relativa a este archivo, no al directorio de trabajo. */
    const RUTA_ESQUEMA = path.join(__dirname, 'graphql', 'schema.graphql');

    // Montado en /graphql, donde la ruta relativa del endpoint es "/".
    const manejarExcesoGraphQL: ErrorRequestHandler = (err: unknown, req, res, next) => {
      if (
        req.method === 'POST' && req.path === '/' &&
        typeof err === 'object' && err !== null &&
        'type' in err && err.type === 'entity.too.large' &&
        'status' in err && err.status === 413
      ) {
        res.status(413).json({ errors: [errorConMensajeFijo('BAD_USER_INPUT')] });
        return;
      }
      next(err);
    };

    /**
     * Crea la app de Express con /graphql y las rutas REST (design, secciÃ³n 1).
     * Es sÃ­ncrona: Apollo arranca en segundo plano dentro de crearServidor.
     */
    export function crearApp(opciones: OpcionesGraphQL = {}): Express {
      const typeDefs = opciones.typeDefs ?? fs.readFileSync(RUTA_ESQUEMA, 'utf8');
      const servidor = crearServidor({ typeDefs, resolvers: opciones.resolvers ?? resolvers });

      const app = express();

      /**
       * FALLA â€” Ajustes de configuraciÃ³n (OWASP A05:2021)
       *
       * Faltan:
       *  - helmet (cabeceras de seguridad: CSP, X-Content-Type-Options, HSTS...)
       *  - lÃ­mite de tamaÃ±o del cuerpo mÃ¡s estricto por ruta
       *  - rate limiting global
       *  - polÃ­tica de CORS restringida al propio origen
       *  - helmet CSP ademÃ¡s sirve como capa extra frente al XSS
       */
      app.use(
        helmet({
          contentSecurityPolicy: {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:'],
              fontSrc: ["'self'", 'data:'],
              connectSrc: ["'self'"],
              objectSrc: ["'none'"],
              baseUri: ["'self'"],
              frameAncestors: ["'none'"],
              formAction: ["'self'"],
            },
          },
        })
      );

      // /graphql va antes del parser global: body-parser no vuelve a leer un cuerpo
      // ya leÃ­do, asÃ­ que el lÃ­mite que vale es el del primer parser.
      app.use(
        '/graphql',
        express.json({ limit: '100kb' }),
        manejarExcesoGraphQL,
        expressMiddleware(servidor, { context: crearContexto })
    import path from 'path';

    /**
     * ConfiguraciÃ³n de la aplicaciÃ³n.
     *
     * -----------------------------------------------------------------------------
     * FALLA 1 â€” Cifrado de datos y gestiÃ³n de secretos (Ajustes de configuraciÃ³n)
     * -----------------------------------------------------------------------------
     * Las credenciales de la base de datos y el secreto de sesiÃ³n estÃ¡n escritos
     * a mano en el cÃ³digo fuente. Cualquiera que clone el repositorio las conoce.
     *
     * CorrecciÃ³n: leer todo desde variables de entorno (ver .env.example) o desde
     * un gestor de secretos, y no versionar ningÃºn secreto.
     * -----------------------------------------------------------------------------
     */
    export default {
      port: Number(process.env.PORT || 3000),
      nodeEnv: process.env.NODE_ENV || 'development',

      db: {
        host: process.env.DB_HOST || 'db',
        port: Number(process.env.DB_PORT || 5432),
        database: process.env.DB_NAME || 'origen',
        // FALLA: la aplicaciÃ³n se conecta con el superusuario de la base de datos
        // (mÃ­nimos privilegios). Existe un usuario `origen_app` con permisos
        // reducidos para usar como correcciÃ³n.
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
      },

      // FALLA: secreto fijo y predecible, escrito en el cÃ³digo.
      // Se necesita para firmar el token anti-CSRF (correcciÃ³n del CSRF).
      sessionSecret: process.env.SESSION_SECRET,

      // FALLA: credenciales por defecto que nunca se cambian.

      uploadsDir: process.env.UPLOADS_DIR || path.join(__dirname, '..', 'uploads'),
    };
    import express from 'express';
    import * as pedidos from '../services/pedidos.service';
    import { proteccionCsrf } from '../middleware/csrf';

    const router = express.Router();

    router.use(proteccionCsrf);

    /**
     * POST /api/pedidos
     * Crea un pedido y devuelve su total calculado.
     *
     * FALLAS:
     *  - CSRF: no hay token anti-CSRF ni verificaciÃ³n de Origin/Referer, y la
     *    cookie de sesiÃ³n no tiene SameSite. Una pÃ¡gina externa puede POSTear
     *    con las cookies de la vÃ­ctima.
     *  - ValidaciÃ³n de entrada dÃ©bil: no se valida tipo, rango ni longitud de
     *    `cantidad`, `mesa`, `cliente` ni de la lista de items.
     *  - No requiere autenticaciÃ³n ni rol.
     */
    router.post('/', async (req, res, next) => {
      try {
        const { mesa, cliente, items } = req.body || {};
        const pedido = await pedidos.crear({ mesa, cliente, items });
        res.status(201).json(pedido);
      } catch (err) {
        next(err);
      }
    });

    /**
     * GET /api/pedidos?mesa=
     * Lista los pedidos de todas las mesas.
     *
     * FALLA â€” InyecciÃ³n SQL en el filtro de mesa.
     * FALLA â€” AutorizaciÃ³n: cualquier visitante puede ver los pedidos de TODAS
     * las mesas (los datos de los clientes de los demÃ¡s).
     */
    router.get('/', async (req, res, next) => {
      try {
        res.json({ pedidos: await pedidos.listar(req.query.mesa as string | undefined) });
      } catch (err) {
        next(err);
      }
    });

    /**
     * GET /api/pedidos/:id
     * FALLA â€” IDOR: no se verifica que el pedido pertenezca al usuario que pregunta.
     */
    router.get('/:id', async (req, res, next) => {
      try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({
            error: 'El ID debe ser un entero positivo.',
          });
        }

        const pedido = await pedidos.obtenerConItems(id);
        if (!pedido) {
          return res.status(404).json({ error: 'Pedido no encontrado.' });
        }
        res.json(pedido);
      } catch (err) {
        next(err);
      }
    });

    /** PATCH /api/pedidos/:id/estado */
    router.patch('/:id/estado', async (req, res, next) => {
      try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({
            error: 'El ID debe ser un entero positivo.',
          });
        }
    'use strict';

    /**
     * Module dependencies.
     */

    const { inspect } = require('util');
    const http = require('http');
    const { STATUS_CODES } = require('http');
    const { Server } = require('tls');
    const { deepStrictEqual } = require('assert');
    const { Request } = require('superagent');
    let http2;
    try {
      http2 = require('http2'); // eslint-disable-line global-require
    } catch (_) {
      // eslint-disable-line no-empty
    }

    /** @typedef {import('superagent').Response} Response */

    // Tracks only servers started by SuperTest.  WeakMap keeps the bookkeeping
    // private and lets user-owned servers remain untouched.
    const serverStates = new WeakMap();

    /**
     * Starts listening on `server` and tracks it as started by SuperTest.
     *
     * @param {Server} server
     * @return {Object} state
     * @api private
     */
    function startServer(server) {
      const state = {
        pending: 0,
        listening: false,
        closing: false,
        error: null,
        waiting: [],
        reopen: []
      };

      function settle(err) {
        server.removeListener('listening', onListening);
        server.removeListener('error', onError);
        server.removeListener('close', onClose);
        state.listening = !err;
        state.error = err;
        const waiting = state.waiting;
        state.waiting = [];
        waiting.forEach(function (callback) {
          callback(err);
        });
      }
      function onListening() {
        settle(null);
      }
      function onError(err) {
        settle(err);
      }
      function onClose() {
        settle(new Error('SuperTest server closed before listening'));
      }

      serverStates.set(server, state);
      server.once('listening', onListening);
      server.once('error', onError);
      server.once('close', onClose);
      // Bind to the same address the client connects to. A wildcard bind can
      // share its port with another process's 127.0.0.1 listener on macOS,
      // and the request would then reach that process instead.
      server.listen(0, '127.0.0.1');
      return state;
    }

    /**
     * Holds `server` open for one request and calls `fn(err, release)` once it
     * is listening. A server that is not listening is started, and one SuperTest
     * is still closing is started again after the close. `release(done)` closes
     * the server after its last hold, then calls `done`. A server its caller
     * started is left alone, and `release` is then `null`.
     *
     * @param {Server} server
     * @param {Function} fn
     * @api private
     */
    function holdServer(server, fn) {
      let state = serverStates.get(server);

      // The caller closed a server SuperTest started, so start it again.
      if (state && state.listening && !state.closing && !server.address()) {
        serverStates.delete(server);
        state = undefined;
      }

      if (state && state.closing) {
        state.reopen.push(function () {
          holdServer(server, fn);
        });
        return;
      }

      if (!state) {
        if (server.address()) return fn(null, null);
        state = startServer(server);
      }

      state.pending += 1;
      const release = function (done) {
        state.pending -= 1;
        if (state.pending > 0 || serverStates.get(server) !== state) return done();

        if (!state.listening || !server.address()) {
          serverStates.delete(server);
          return done();
        }

        state.closing = true;
        server.close(function () {
          serverStates.delete(server);
    'use strict';

    /**
     * Module dependencies.
     */

    const { agent: Agent } = require('superagent');
    const methods = require('methods');
    const http = require('http');
    let http2;
    try {
      http2 = require('http2'); // eslint-disable-line global-require
    } catch (_) {
      // eslint-disable-line no-empty
    }
    const Test = require('./test.js');

    /**
     * Initialize a new `TestAgent`.
     *
     * @param {Function|Server} app
     * @param {Object} options
     * @api public
     */

    function TestAgent(app, options = {}) {
      if (!(this instanceof TestAgent)) return new TestAgent(app, options);

      const agent = new Agent(options);
      Object.assign(this, agent);

      this._options = options;

      if (typeof app === 'function') {
        if (options.http2) {
          if (!http2) {
            throw new Error(
              'supertest: this version of Node.js does not support http2'
            );
          }
          app = http2.createServer(app); // eslint-disable-line no-param-reassign
        } else {
          app = http.createServer(app); // eslint-disable-line no-param-reassign
        }
      }
      this.app = app;
    }

    /**
     * Inherits from `Agent.prototype`.
     */

    Object.setPrototypeOf(TestAgent.prototype, Agent.prototype);

    // Preserve the original query method before overriding HTTP methods
    const originalQuery = Agent.prototype.query;

    // set a host name
    TestAgent.prototype.host = function(host) {
      this._host = host;
      return this;
    };

    // override HTTP verb methods
    methods.forEach(function(method) {
      // Skip 'query' method to prevent overwriting superagent's query functionality
      if (method === 'query') {
        return;
      }

      TestAgent.prototype[method] = function(url, fn) { // eslint-disable-line no-unused-vars
        const req = new Test(this.app, method.toUpperCase(), url);
        if (this._options.http2) {
          req.http2();
        }

        if (this._host) {
          req.set('host', this._host);
        }

    ✓ • 202ms

## Assistant

El esquema del piloto ya incluye las tablas y claves foráneas que requieren los casos. La preparación puede limitarse al Muffin, mediante la fachada reservada de preparación. Voy a comprobar con Node real cómo se reporta el grupo histórico omitido.

## Activity

    $ Get-Content tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts -TotalCount 210; rg -n 'mock|arrancarPedidos|node:test' tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts
    import { beforeEach, expect, it, vi } from 'vitest';
    import { EventEmitter } from 'node:events';
    import { PassThrough } from 'node:stream';
    import { ejecutarEntradaPilotoDocker, seleccionPilotoDocker, type PuertosEntradaPilotoDocker } from '../../scripts/testing/entrada-piloto-docker';
    import type { PuertosSupervisorPilotoDocker } from '../../scripts/testing/supervisor-piloto-docker';

    const dobles = vi.hoisted(() => ({
      lstat: vi.fn(),
      almacen: vi.fn(),
      registro: vi.fn(),
      cierre: vi.fn(),
      custodia: vi.fn(),
      preflight: vi.fn(),
      inspeccion: vi.fn(),
      supervisor: vi.fn(),
      crearProyecto: vi.fn(),
    }));
    vi.mock('node:fs/promises', () => ({ lstat: dobles.lstat }));
    vi.mock('../../scripts/testing/almacen-marcas-disco', () => ({ crearAlmacenMarcasDisco: dobles.almacen }));
    vi.mock('../../scripts/testing/registro-persistente', () => ({ crearRegistroPersistente: dobles.registro }));
    vi.mock('../../scripts/testing/cierre-reserva', () => ({ crearSupervisorCierre: dobles.cierre }));
    vi.mock('../../scripts/testing/custodia-registro-piloto', () => ({ crearCustodiaRegistroHostLinux: dobles.custodia }));
    vi.mock('../../scripts/testing/preflight-piloto-docker', () => ({ crearPreflightPilotoDocker: dobles.preflight }));
    vi.mock('../../scripts/testing/inspeccion-docker-host', () => ({ inspeccionarDockerHost: dobles.inspeccion }));
    vi.mock('../../scripts/testing/supervisor-piloto-docker', async importar => ({
      ...await importar<typeof import('../../scripts/testing/supervisor-piloto-docker')>(),
      ejecutarPilotoDocker: dobles.supervisor,
    }));
    vi.mock('../../scripts/testing/transporte-comandos-docker', () => ({ crearProyectoComposePiloto: dobles.crearProyecto }));

    const rutas = {
      checkout: '/home/piloto/repo', directorioProyecto: '/tmp/piloto', directorioRegistro: '/var/lib/piloto/marcas',
      contexto: 'piloto-local', daemonId: 'daemon',
    };
    const destino = { instancia: 'instancia-piloto', base: 'origen_test' };
    const ruta = { host: 'db-test', puerto: 5432 };

    function preparar() {
      const descartarPropio = vi.fn(async () => 'confirmado' as const);
      const inspeccion = { docker: { ejecutar: vi.fn() }, observarFrontera: vi.fn() };
      const control = { abrirSonda: vi.fn(), conectarControl: vi.fn(), participante: vi.fn(), recorrido: vi.fn(), drenaje: vi.fn() };
      const proceso = Object.assign(new EventEmitter(), {
        stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough(),
      });
      proceso.stdin.on('data', datos => {
        const { id, tipo } = JSON.parse(String(datos));
        proceso.stdout.write(JSON.stringify({ id, ok: true, resultado: tipo === 'salir' ? { fin: true } : { listo: true } }) + '\n');
      });
      proceso.stdin.once('end', () => { proceso.stdout.end(); proceso.emit('close', 0, null); });
      const creado = {
        recursos: { contenedor: 'db', control: 'control', red: 'red', volumen: 'datos' },
        passwordTesting: 'valor-ficticio-de-prueba', descartarPropio,
        iniciarControl: vi.fn(async () => proceso),
        confirmarControlCerrado: vi.fn(async () => true),
      };
      dobles.crearProyecto.mockResolvedValue(creado);
      const conectarProyecto = vi.fn<PuertosEntradaPilotoDocker['conectarProyecto']>(async proyecto => ({
        solicitud: {
          ejecucion: proyecto, ruta, plazoCierreMs: 5000,
          perfil: {
            tipo: 'docker', destino, ruta, proyecto, daemon: 'daemon', contenedor: 'db', red: 'red',
            volumen: 'datos', miembros: ['db', 'control'], observadores: [],
          },
          solicitud: {
            ejecucion: proyecto, destino, modo: 'test', seleccion: [seleccionPilotoDocker.archivo],
            capacidades: ['leer'],
          },
        },
        inspeccion, control,
      }));
      return { autorizarDaemon: vi.fn(async () => true), conectarProyecto, creado, descartarPropio, inspeccion, control };
    }

    beforeEach(() => {
      vi.resetAllMocks();
      dobles.lstat.mockResolvedValue({ isFile: () => true });
    });

    it('CA-2/CA-7: si falta el caso de A no aprovisiona ni abre el registro', async () => {
      const c = preparar();
      dobles.lstat.mockRejectedValueOnce(new Error('No existe'));
      await expect(ejecutarEntradaPilotoDocker(rutas, c)).rejects.toThrow(/caso de integraciÃ³n/);
      expect(dobles.crearProyecto).not.toHaveBeenCalled();
      expect(c.conectarProyecto).not.toHaveBeenCalled();
      expect(dobles.almacen).not.toHaveBeenCalled();
    });

    it('CA-2/CA-8/CA-12: compone custodia, preflight y cierre propios antes del descarte', async () => {
      const c = preparar();
      const registro = { leer: vi.fn() };
      dobles.registro.mockReturnValue(registro);
      dobles.supervisor.mockImplementation(async (solicitud, puertos: PuertosSupervisorPilotoDocker) => {
        const inventario = { proyecto: solicitud.perfil.proyecto };
        dobles.inspeccion.mockResolvedValueOnce(inventario);
        expect(await puertos.inspeccionar(solicitud.perfil)).toBe(inventario);
        const preflight = vi.fn(async () => undefined);
        dobles.preflight.mockReturnValueOnce(preflight);
        await puertos.preflight(solicitud.perfil, solicitud.ejecucion, inventario);
        expect(preflight).toHaveBeenCalledWith(solicitud.perfil, solicitud.ejecucion, inventario);
        expect(puertos.registro).toBe(registro);
        expect(typeof puertos.conectarControl).toBe('function');
        expect(c.creado.iniciarControl).toHaveBeenCalledOnce();
        expect(c.descartarPropio).not.toHaveBeenCalled();
        return { admitida: true, bootstrap: { codigoSalida: 0 }, cierre: { estado: 'liberada' } };
      });

      await expect(ejecutarEntradaPilotoDocker(rutas, c)).resolves.toMatchObject({ admitida: true });
      expect(c.conectarProyecto).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^piloto-/), {
        recursos: c.creado.recursos, passwordTesting: c.creado.passwordTesting,
      }, seleccionPilotoDocker);
      expect(dobles.cierre).toHaveBeenCalledWith(registro);
      expect(dobles.custodia).toHaveBeenCalledWith(expect.objectContaining({ directorio: rutas.directorioRegistro }), c.inspeccion.docker);
      expect(c.descartarPropio).toHaveBeenCalledOnce();
    });

    it('CA-2: si falta acreditar la autoridad no crea ni arranca el proyecto', async () => {
      const c = preparar();
      c.autorizarDaemon.mockResolvedValueOnce(false);
      await expect(ejecutarEntradaPilotoDocker(rutas, c)).rejects.toThrow(/autoridad Docker/);
      expect(dobles.crearProyecto).not.toHaveBeenCalled();
      expect(c.creado.iniciarControl).not.toHaveBeenCalled();
    });

    it('CA-11/CA-13: conserva el proyecto si el supervisor no confirma la liberaciÃ³n', async () => {
      const c = preparar();
      const resultado = { admitida: false, cierre: { estado: 'retenida' } };
      dobles.supervisor.mockResolvedValueOnce(resultado);
      await expect(ejecutarEntradaPilotoDocker(rutas, c)).resolves.toEqual(resultado);
      expect(c.descartarPropio).not.toHaveBeenCalled();
    });
    304:    ['node:test', {
    394:      const { arrancarPedidosReservados } = exportados.get('adopcion') as typeof import('../adopcion-reserva-pedidos');
    415:      const salida = await arrancarPedidosReservados({ solicitud, entorno: { NODE_ENV: 'test', DB_NAME: destino.base } }, {
    545:  suite = compilar(fuente, archivo, ['node:test', 'node:assert/strict', 'node:crypto', '../src/db',
    ✓ • 151ms

## Activity

    $ Get-Content src/services/pedidos.service.ts -TotalCount 155; Get-Content src/testing/proveedor-conexiones-reservadas.ts | Select-Object -Skip 215; rg -n '18|19|20|referen' openspec/changes/crear-pedido/specs -g '*.md'; rg -n 'supertest|SESSION_SECRET' package*.json src/middleware/sesion.ts
    import type { PoolClient } from 'pg';
    import * as db from '../db';
    import { calcularPrecio } from '../catalogo';
    import { esEstadoPedidoPersistido, type EstadoPedidoPersistido } from '../estadosPedido';
    import type { OrdenPedido } from '../graphql/generated/types';
    import { obtenerPorIds } from './catalogo.service';
    import { ErrorDatosInvalidos } from './errores';
    import type {
      Pedido,
      PedidoConItems,
      PedidoItem,
      Producto,
      ErrorHttp,
    } from '../tipos';
    /** Un renglÃ³n del pedido, tal como llega en el cuerpo de la peticiÃ³n. */
    export interface ItemPedido {
      productoId: number;
      cantidad: number;
    }

    /** Pedido nuevo, tal como llega en el cuerpo de la peticiÃ³n. */
    export interface NuevoPedido {
      mesa: string;
      cliente: string;
      items: ItemPedido[];
    }

    /** Id tal como llega en la URL (texto) o ya convertido. */
    type Id = number | string;

    /**
     * Servicio de pedidos.
     *
     * -----------------------------------------------------------------------------
     * FALLA â€” ValidaciÃ³n de entrada dÃ©bil o insuficiente (OWASP A04:2021)
     * -----------------------------------------------------------------------------
     * No se valida nada de lo que llega en el cuerpo de la peticiÃ³n:
     *  - `cantidad` puede ser negativa (el total del pedido queda negativo),
     *    cero, un nÃºmero decimal o un texto.
     *  - No hay un mÃ¡ximo de items ni de cantidad (DoS / facturas absurdas).
     *  - `mesa` y `cliente` no se validan ni se acotan en longitud.
     *  - Si el productoId no existe, la excepciÃ³n sube y se filtra el stack.
     *
     * La correcciÃ³n es validar TIPO (entero), RANGO (1..N), LONGITUD y FORMATO
     * de cada campo en el servidor, usando listas blancas.
     * -----------------------------------------------------------------------------
     */

    /**
     * Crea un pedido a partir de una lista de items { productoId, cantidad }.
     * Total = suma de calcularPrecio(producto) x cantidad
     */
    export async function crear({
      mesa,
      cliente,
      items,
    }: NuevoPedido): Promise<PedidoConItems | null> {

      // Genera un error HTTP 400 para las entradas invÃ¡lidas.
      const errorValidacion = (mensaje: string): ErrorHttp => {
        const error = new Error(mensaje) as ErrorHttp;
        error.status = 400;
        return error;
      };

      // Validar los datos generales del pedido.
      if (
        typeof mesa !== 'string' ||
        mesa.trim().length === 0 ||
        mesa.length > 20
      ) {
        throw errorValidacion('La mesa no es vÃ¡lida.');
      }

      if (
        typeof cliente !== 'string' ||
        cliente.trim().length === 0 ||
        cliente.length > 100
      ) {
        throw errorValidacion('El nombre del cliente no es vÃ¡lido.');
      }

      if (
        !Array.isArray(items) ||
        items.length === 0 ||
        items.length > 20
      ) {
        throw errorValidacion(
          'El pedido debe tener entre 1 y 20 productos.'
        );
      }

      // Validar todos los items antes de consultar o modificar la base.
      for (const item of items) {
        if (
          !item ||
          !Number.isSafeInteger(item.productoId) ||
          item.productoId <= 0
        ) {
          throw errorValidacion(
            'El identificador del producto no es vÃ¡lido.'
          );
        }

        if (
          !Number.isSafeInteger(item.cantidad) ||
          item.cantidad < 1 ||
          item.cantidad > 100
        ) {
          throw errorValidacion(
            'La cantidad debe ser un entero entre 1 y 100.'
          );
        }
      }

      const filas: ItemConPrecio[] = [];

      for (const item of items) {
        const producto = await buscarProducto(item.productoId);

        if (!producto) {
          throw errorValidacion(
            'El producto solicitado no existe.'
          );
        }

        const precioUnitario = calcularPrecio(producto);

        filas.push({
          productoId: producto.id,
          cantidad: item.cantidad,
          precioUnitario,
        });
      }

      const pedido = await guardarPedido(db.pool, mesa, cliente, filas);
      return obtenerConItems(pedido.id);
    }

    const ID_MAXIMO_POSTGRES = 2_147_483_647;

    /** CreaciÃ³n pÃºblica por GraphQL. La entrada REST conserva sus propias reglas. */
    export async function crearDesdeGraphQL({ items, mesaId, cliente }: {
      items: ItemPedido[];
      mesaId?: number | null;
      cliente?: string | null;
    }) {
      if (items.length < 1 || items.length > 20) return null;
      if (items.some(({ productoId, cantidad }) =>
        !Number.isInteger(productoId) || productoId < 1 || productoId > ID_MAXIMO_POSTGRES ||
        !Number.isInteger(cantidad) || cantidad < 1 || cantidad > 20
      )) return null;

      const mesa = mesaId == null ? null : String(mesaId);
      const conexion = await db.pool.connect();
            }
          });
          turno = pendiente.then(() => undefined, () => undefined);
          return pendiente;
        }

        prestamos.add(control);
        if (cerrado || perdida.aborted) {
          solicitarLiberacion(true);
          exigirVigencia();
        }
        return Object.freeze({ query, release: solicitarLiberacion });
      }

      const fachada = Object.assign(new EventEmitter(), {
        async query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []): Promise<QueryResult<Fila>> {
          if (typeof sql !== 'string' || !Array.isArray(parametros) || arguments.length > 2) {
            throw new Error('La conexiÃ³n reservada requiere SQL y parÃ¡metros mediante promesas.');
          }
          const valores = [...parametros];
          const prestado = await adquirir('pool-directo');
          return prestado.query<Fila>(sql, valores);
        },
        async connect() {
          if (arguments.length !== 0) throw new Error('La conexiÃ³n reservada requiere prÃ©stamos mediante promesas.');
          return adquirir('prestamo');
        },
        async end() {
          cerrado = true;
          await Promise.all([...prestamos].map(prestamo => prestamo.cerrar()));
        },
      });

      // db.ts conserva el tipo histÃ³rico de pg. La fachada reservada solo ofrece los
      // mÃ©todos anteriores y el emisor local, sin exponer el cliente ni su transporte.
      return fachada as unknown as Pool;
    }
    rg: openspec/changes/crear-pedido/specs: IO error for operation on openspec/changes/crear-pedido/specs: El sistema no puede encontrar la ruta especificada. (os error 3)
    rg: package*.json: El nombre de archivo, el nombre de directorio o la sintaxis de la etiqueta del volumen no son correctos. (os error 123)
    ✗ (1) • 237ms

## Activity

    $ openspec list --json | ConvertFrom-Json | Select-Object -ExpandProperty root; git status --porcelain --untracked-files=no

    path                                                      source
    ----                                                      ------
    D:\Programas\Programas\Programacion VI\trabajo-practico-4 nearest


    ✓ • 915ms

## Activity

    $ Get-Content tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts | Select-Object -Skip 260 -First 178; Get-Content scripts/testing/bootstrap-reserva.ts | Select-Object -Skip 132 -First 69; rg -n 'NODE_ENV|NODE_TEST_CONTEXT|typecheck|supertest' package.json; rg -n 'const|if' src/graphql/servidor.ts | Select-Object -Last 25
          });
        } catch (error) {
          errores.push(error);
        } finally {
          await cerrar(cierres, nombre);
        }
      }

      async function cerrar(cierres: Cierre[], nombre: string) {
        for (const cierre of cierres) {
          eventos.push('cierre: ' + nombre);
          try {
            await cierre();
          } catch (error) {
            errores.push(error);
          }
        }
      }

      async function ejecutarEnGrupo(caso: typeof registrados[number]) {
        const ruta: Grupo[] = [];
        for (let grupo: Grupo | undefined = caso.grupo; grupo; grupo = grupo.padre) ruta.unshift(grupo);

        async function entrar(indice: number): Promise<void> {
          const grupo = ruta[indice];
          if (!grupo) {
            await ejecutar(caso.nombre, caso.fn);
            return;
          }
          try {
            for (const preparar of grupo.preparaciones) await preparar();
            await entrar(indice + 1);
          } catch (error) {
            errores.push(error);
          } finally {
            await cerrar(grupo.cierres, 'suite');
          }
        }

        await entrar(0);
      }

      const modulos = new Map<string, object>([
        ['node:test', {
          describe(_nombre: string, opciones: { skip?: boolean } | (() => void), registrar?: () => void) {
            const padre = grupoActual;
            const grupo: Grupo = { padre, omitido: typeof opciones !== 'function' && opciones.skip,
              preparaciones: [], cierres: [] };
            grupos.push(grupo);
            grupoActual = grupo;
            try { (typeof opciones === 'function' ? opciones : registrar!)(); }
            finally { grupoActual = padre; }
          },
          before: (fn: Cierre) => grupoActual.preparaciones.push(fn),
          after: (fn: Cierre) => grupoActual.cierres.push(fn),
          test: (nombre: string, fn: Callback) => registrados.push({ nombre, fn, grupo: grupoActual }),
        }],
        ['node:assert/strict', {
          equal: (actual: unknown, esperado: unknown, mensaje?: string) =>
            comprobar(actual, esperado, Object.is(actual, esperado), mensaje),
          deepEqual: (actual: unknown, esperado: unknown, mensaje?: string) =>
            comprobar(actual, esperado, iguales(actual, esperado), mensaje),
          ok: (actual: unknown, mensaje?: string) => comprobar(actual, true, Boolean(actual), mensaje),
        }],
        ['node:crypto', {
          randomBytes: (n: number) => n === 10 ? { toString: (enc: string) => enc === 'hex'
            ? marca : fueraDeContrato('CodificaciÃ³n no contemplada') } : fueraDeContrato('Cantidad de bytes no contemplada'),
        }],
        ['../src/db', {
          query,
          pool: {
            connect: async () => {
              if (conexion) fueraDeContrato('Se adquirieron clientes superpuestos');
              conexion = true;
              const cliente = ++siguienteCliente;
              return {
                query: (sql: string, parametros?: unknown[]) => query(sql, parametros, cliente),
                release: () => { conexion = false; },
              };
            },
          },
        }],
        ['./helpers', {
          agente: () => agente,
          prepararBase: async () => { eventos.push('prepararBase'); },
          productoPorNombre: async (nombre: string) => nombre === 'Muffin de chocolate'
            ? muffin : fueraDeContrato('Producto no contemplado'),
          postConToken,
          patchConToken: () => fueraDeContrato('PATCH no contemplado'),
        }],
      ]);

      const modulosDeValidacion = new Map<string, object>([
        ['node:crypto', { timingSafeEqual: () => fueraDeContrato('ComparaciÃ³n de tokens fuera de esta prueba') }],
        ['graphql', { GraphQLError: class extends Error {
          extensions: object;
          constructor(mensaje: string, opciones: { extensions: object }) {
            super(mensaje);
            this.extensions = opciones.extensions;
          }
        } }],
      ]);

      function causas(error: unknown): string[] {
        if (!(error instanceof Error)) return [String(error)];
        const indice = fallosAsercion.indexOf(error);
        return [
          indice < 0 ? otrosErrores.get(error) ?? error.message : 'aserciÃ³n original ' + indice,
          ...(error instanceof AggregateError ? error.errors.flatMap(causas) : []),
          ...(error.cause === undefined ? [] : causas(error.cause)),
        ];
      }

      return {
        async ejecutarAdopcion(registrar: (require: (modulo: string) => object, exports: object) => void,
          fuentes: Record<string, (require: (modulo: string) => object, exports: object) => void>) {
          const exportados = new Map<string, object>();
          const aliases: Record<string, string> = {
            './reserva-exclusiva': 'modelo', '../../src/testing/reserva-exclusiva': 'modelo',
            './operaciones-reserva': 'guarda', '../scripts/testing/bootstrap-reserva': 'bootstrap',
            '../src/testing/proveedor-conexiones-reservadas': 'proveedor',
          };
          for (const nombre of ['modelo', 'bootstrap', 'guarda', 'proveedor', 'adopcion']) {
            const exports = Object.create(null);
            fuentes[nombre](modulo => {
              if (modulo === 'node:events') return { EventEmitter: class {} };
              if (modulo === 'node:net') return { isIP: () => fueraDeContrato('InspecciÃ³n de red fuera de esta prueba') };
              if (modulo === './aislamiento') return modulos.get('../src/testing/aislamiento')!;
              return exportados.get(aliases[modulo]) ?? fueraDeContrato('ImportaciÃ³n de adopciÃ³n no permitida: ' + modulo);
            }, exports);
            exportados.set(nombre, exports);
          }
          modulos.set('./adopcion-reserva-pedidos', exportados.get('adopcion')!);
          const { arrancarPedidosReservados } = exportados.get('adopcion') as typeof import('../adopcion-reserva-pedidos');
          const { acreditarParticipante } = exportados.get('bootstrap') as typeof import('../../scripts/testing/bootstrap-reserva');
          const { fijarProveedorReservado } = exportados.get('proveedor') as typeof import('../../src/testing/proveedor-conexiones-reservadas');
          const perdida = new AbortController();
          const canal = { etiqueta: 'canal-del-caso', desconexion: perdida.signal };
          const destino = { instancia: 'instancia-aislada', base: 'origen_test' };
          const ruta = { host: '127.0.0.1', puerto: 5432 };
          const solicitud = {
            ejecucion: 'pedidos-aislados', destino, proceso: { pid: 42, inicio: '1' },
            modo: 'test', seleccion: [archivoSimulado()], capacidades: ['leer'],
          } as const;
          function archivoSimulado() { return 'tests/pedidos.test.ts'; }
          const acreditar = () => acreditarParticipante({
            marcaPropia: true, bloqueoVigente: !garantiaActiva('exclusividad') && !perdida.signal.aborted,
            asignado: { ...solicitud, canal },
          }, canal, solicitud, {
            estado: () => 'activo',
            registrar() { eventos.push('acreditar:participante'); },
          });
          revocarReserva = () => perdida.abort('bloqueo');
          let informe: Awaited<ReturnType<typeof correr>> | undefined;
          const salida = await arrancarPedidosReservados({ solicitud, entorno: { NODE_ENV: 'test', DB_NAME: destino.base } }, {
            ...canal, async solicitar() { return acreditar(); },
          }, {
            contexto: { destino, ruta, ejecucion: solicitud.ejecucion, participante: '42',
              usuario: 'origen_test_app', capacidades: ['peticion', 'persistencia', 'limpieza'] },
            async acreditarParticipante() { return acreditar().aceptada; },
            puertos: {
              sesion: {
                perdida: perdida.signal,
                async comprobar({ proposito }) {
                  eventos.push('autorizar:' + proposito);
                  return perdida.signal.aborted ? 'denegado' : 'vigente';
                },
                invalidar() { perdida.abort('actividad'); },
              },
              retenerBarrera(motivo) { eventos.push('retener:' + motivo); },
              diagnosticar() {},
            },
            async adquirir() {
              if (conexion) fueraDeContrato('Se adquirieron clientes superpuestos');
              conexion = true;
              const cliente = ++siguienteCliente;
              return {
                async identificar() { return { destino, ruta }; },
    ): Acreditacion {
      try {
        const { asignado } = reserva;
        if (reserva.marcaPropia !== true || reserva.bloqueoVigente !== true ||
            !canalObservado || canalObservado !== asignado.canal || canalObservado.desconexion?.aborted ||
            !participanteValido(asignado) || !coincideParticipante(asignado, solicitud)) {
          return { aceptada: false };
        }
        const participante = copiarParticipante(solicitud);
        if (registro.estado(participante.proceso) !== 'activo' || canalObservado.desconexion?.aborted) {
          return { aceptada: false };
        }
        registro.registrar(participante);
        return canalObservado.desconexion?.aborted ? { aceptada: false } : { aceptada: true, participante };
      } catch {
        return { aceptada: false };
      }
    }

    async function esperarAcreditacion(
      canal: CanalParticipante,
      desconexion: AbortSignal,
      solicitud: SolicitudParticipante,
    ): Promise<Acreditacion> {
      if (desconexion.aborted) return { aceptada: false };

      let cancelar: () => void = () => undefined;
      const alDesconectar = new Promise<Acreditacion>(resolve => {
        cancelar = () => resolve({ aceptada: false });
      });
      desconexion.addEventListener('abort', cancelar, { once: true });
      try {
        return await Promise.race([alDesconectar, canal.solicitar(solicitud)]);
      } finally {
        desconexion.removeEventListener('abort', cancelar);
      }
    }

    export async function arrancarParticipante(
      entrada: EntradaParticipante,
      efectos: EfectosBootstrap,
    ): Promise<SalidaBootstrap> {
      try {
        const { canal } = efectos;
        const { entorno, solicitud } = entrada;
        if (!canal) return { codigoSalida: 1 };
        const { desconexion } = canal;
        if (desconexion.aborted || entorno.NODE_ENV !== 'test' ||
            !participanteValido(solicitud) || entorno.DB_NAME !== solicitud.destino.base ||
            Object.keys(entorno).some(clave => configuracionDeCarga.test(clave))) {
          return { codigoSalida: 1 };
        }

        const esperado = copiarParticipante(solicitud);
        const respuesta = await esperarAcreditacion(canal, desconexion, esperado);
        if (desconexion.aborted || respuesta?.aceptada !== true ||
            !coincideParticipante(esperado, respuesta.participante)) return { codigoSalida: 1 };

        await efectos.instalarGuarda(esperado);
        // La guarda tambiÃ©n puede ceder el control mientras se instala.
        if (desconexion.aborted) return { codigoSalida: 1 };
        await efectos.cargarSuite(esperado.seleccion);
        return { codigoSalida: 0 };
      } catch {
        return { codigoSalida: 1 };
      }
    }

    function configuracionReservadaValida(entrada: EntradaRunner, politica: PoliticaEntrada): boolean {
    10:        "typecheck": "tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json",
    52:                            "@types/supertest":  "^6.0.2",
    54:                            "supertest":  "^7.0.0",
    37: * Un error en el esquema o en los resolvers lo lanza el constructor, así que
    41:  const servidor = new ApolloServer<Contexto>({
    ✓ • 132ms

## Activity

    $ node -p "require('./package-lock.json').packages['node_modules/supertest'].version"; node -p "require('supertest/package.json').version"; rg -n 'function guardarPedido|COMMIT|ROLLBACK' src/services/pedidos.service.ts; rg -n 'ejecutarPilotoDocker\(|tests/pedidos' tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts
    7.3.2
    7.3.2
    163:      await conexion.query('COMMIT');
    168:      if (!confirmado) await conexion.query('ROLLBACK');
    210:async function guardarPedido(
    426:    await conexion.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    441:      await conexion.query('COMMIT');
    446:        await conexion.query('ROLLBACK');
    245:    ejecutar: () => ejecutarPilotoDocker({
    ✓ • 140ms

## Activity

    $ rg -n 'async function leerEstado|interface|type Estado|function altaPropia' tests/pedidos.test.ts; Get-Content tests/pedidos.test.ts | Select-Object -Skip 121 -First 60; Get-Content tsconfig.vitest.json; rg -n 'NODE_TEST_CONTEXT|NODE_OPTIONS' scripts/testing/bootstrap-reserva.ts; rg -n 'actualiza|volumen|muffin' docs/base-testing.md
    105:type EstadoPedidos = Awaited<ReturnType<typeof leerEstadoPedidos>>;
    111:async function leerEstadoPedidos(cliente: Pick<Conexion, 'query'>) {
    121:function altaPropia(antes: EstadoPedidos, despues: EstadoPedidos, id: number) {
      if (antes.pedidos.some(pedido => pedido.id === id) || antes.items.some(item => item.pedido_id === id)) return undefined;
      const nuevas = despues.pedidos.filter(pedido => pedido.id === id);
      if (nuevas.length !== 1) return undefined;
      const idsPrevios = new Set(antes.items.map(item => item.id));
      if (despues.items.some(item => !idsPrevios.has(item.id) && item.pedido_id !== id)) return undefined;
      const resto = {
        pedidos: despues.pedidos.filter(pedido => pedido.id !== id),
        items: despues.items.filter(item => item.pedido_id !== id),
      };
      return mismoEstado(resto, antes) ? nuevas[0] : undefined;
    }

    function propagarErrores(errores: unknown[], mensaje: string): void {
      if (errores.length === 1) throw errores[0];
      if (errores.length > 1) throw new AggregateError(errores, mensaje);
    }

    async function limpiarPedidoPropio(id: number, antes: EstadoPedidos, despues: EstadoPedidos): Promise<void> {
      const reserva = obtenerReservaPedidos();
      const cliente = await reserva.limpieza.connect();
      const errores: unknown[] = [];
      let transaccion = false;
      let descartar = true;
      try {
        await cliente.query('BEGIN');
        transaccion = true;
        await exigirExclusividad();
        const { rows } = await cliente.query('SELECT * FROM pedidos WHERE id = $1 FOR UPDATE', [id]);
        const actual = await leerEstadoPedidos(cliente);
        const propio = altaPropia(antes, actual, id);
        if (!propio || rows.length !== 1 || JSON.stringify(rows[0]) !== JSON.stringify(propio) ||
          !mismoEstado(actual, despues)) {
          throw new Error('CambiÃ³ la evidencia de propiedad antes de la limpieza.');
        }
        await exigirExclusividad();
        const borrado = await cliente.query('DELETE FROM pedidos WHERE id = $1', [id]);
        if (borrado.rowCount !== 1 || !mismoEstado(await leerEstadoPedidos(cliente), antes)) {
          throw new Error('El borrado no restituyÃ³ el estado previo de pedidos e Ã­tems.');
        }
        await exigirExclusividad();
        await cliente.query('COMMIT');
        transaccion = false;
        await exigirExclusividad();
        descartar = false;
      } catch (error) {
        errores.push(error);
        if (transaccion) {
          try { await cliente.query('ROLLBACK'); }
          catch (reversion) { errores.push(reversion); }
        }
        try { reserva.retener('escritura-incierta'); }
        catch (retencion) { errores.push(retencion); }
      } finally {
        try { cliente.release(descartar); }
        catch (error) { errores.push(error); }
      }
      propagarErrores(errores, 'FallÃ³ la limpieza o la reversiÃ³n del pedido.');
    }

    type RespuestaPedido = Awaited<ReturnType<typeof postConToken>>;
    {
      "extends": "./tsconfig.json",
      "compilerOptions": {
        "lib": ["ES2022", "DOM"],
        "types": ["node"],
        "strict": true,
        "noEmit": true
      },
      "include": [
        "vitest.config.ts",
        "scripts/vitest-pg-guard.ts",
        "scripts/vitest-state-setup.ts",
        "tests/vitest/**/*.ts"
      ],
      "exclude": ["node_modules", "src/public"]
    }
    86:const configuracionDeCarga = /^(?:NODE_OPTIONS|NODE_PATH|DOTENV_.*|TSX_TSCONFIG_PATH)$/i;
    143:administrativo solo al inicializar un volumen vacío. Cambiar variables no rota
    144:claves de un volumen existente. Ante un fallo de preparación, revisá el estado
    159:el compose habitual conserve sus servicios, volumen y red.
    173:Para cerrar el entorno conservando el volumen de testing, ejecutá
    ✓ • 137ms

## Activity

    $ Get-Content tests/pedidos.test.ts | Select-Object -Skip 100 -First 22; rg -n 'sinOtros|verificarBloqueo|actividad' scripts/testing/sesion-control.ts; rg -n 'confirmarControlCerrado|iniciarControl|control-piloto-docker' scripts/testing/transporte-comandos-docker.ts; Get-Content docker-compose.reserva-piloto.yml
      });
    });

    type Conexion = import('pg').PoolClient;
    type EstadoPedidos = Awaited<ReturnType<typeof leerEstadoPedidos>>;

    function exigirExclusividad(): Promise<void> {
      return obtenerReservaPedidos().verificar();
    }

    async function leerEstadoPedidos(cliente: Pick<Conexion, 'query'>) {
      const { rows: pedidos } = await cliente.query<{ id: number }>('SELECT * FROM pedidos ORDER BY id');
      const { rows: items } = await cliente.query<{ id: number; pedido_id: number }>('SELECT * FROM pedido_items ORDER BY id');
      return { pedidos, items };
    }

    function mismoEstado(actual: EstadoPedidos, esperado: EstadoPedidos): boolean {
      return JSON.stringify(actual) === JSON.stringify(esperado);
    }

    function altaPropia(antes: EstadoPedidos, despues: EstadoPedidos, id: number) {
      if (antes.pedidos.some(pedido => pedido.id === id) || antes.items.some(item => item.pedido_id === id)) return undefined;
    41:  sinOtrosBackends?(): Promise<boolean>;
    44:  verificarBloqueo(): Promise<void>;
    155:  async function verificarBloqueo(): Promise<void> {
    194:    async sinOtrosBackends() {
    195:      await verificarBloqueo();
    201:      await verificarBloqueo();
    256:            try { await verificarBloqueo(); } catch { /* La verificación ya revocó la sesión. */ }
    270:    verificarBloqueo,
    287:    async iniciarControl() {
    312:    async confirmarControlCerrado(): Promise<boolean> {
    services:
      db-test:
        build:
          context: .
          dockerfile: docker/testing/piloto-postgres.Dockerfile
        entrypoint:
          - /bin/sh
          - -ec
          - |
            if [ "$${POSTGRES_PASSWORD}" = "$${DB_PASSWORD}" ]; then
              echo "El administrador y la aplicaciÃ³n requieren claves distintas." >&2
              exit 1
            fi
            exec docker-entrypoint.sh postgres
        environment:
          POSTGRES_DB: origen_test
          POSTGRES_USER: origen_test_admin
          POSTGRES_PASSWORD: "${PILOTO_DB_ADMIN_PASSWORD:?Falta la clave administrativa exclusiva del piloto}"
          POSTGRES_INITDB_ARGS: "--auth-host=scram-sha-256 --auth-local=scram-sha-256"
          DB_PASSWORD: "${PILOTO_DB_PASSWORD:?Falta la clave exclusiva del rol de testing}"
        volumes:
          - datos_piloto:/var/lib/postgresql/data
        networks: [red_piloto]

      control-piloto:
        build:
          context: .
          dockerfile: docker/testing/piloto-control.Dockerfile
        working_dir: /piloto
        command: [node, --import, tsx, scripts/testing/control-piloto-docker.ts]
        stdin_open: true
        environment:
          NODE_ENV: test
          DB_HOST: db-test
          DB_PORT: "5432"
          DB_NAME: origen_test
          DB_USER: origen_test_app
          DB_PASSWORD: "${PILOTO_DB_PASSWORD:?Falta la clave exclusiva del rol de testing}"
        depends_on:
          db-test:
            condition: service_started
        networks: [red_piloto]

    networks:
      red_piloto:
        driver: bridge
        internal: true

    volumes:
      datos_piloto:
        driver: local
    ✓ • 111ms

## Activity

    $ Get-Content src/testing/operaciones-reserva.ts | Select-Object -Skip 183 -First 122; Get-Content scripts/testing/sesion-control.ts | Select-Object -Skip 120 -First 89; rg -n 'INSERT INTO productos|Muffin' src/inicializar.ts; rg -n '^[^/]*import' src/inicializar.ts
        return !invalidada;
      }

      function retener(motivo: MotivoRetencion): void {
        if (barreraRetenida) return;
        try {
          puertos.retenerBarrera(motivo);
          barreraRetenida = true;
        } catch (error) {
          fallosCierre.push({ etapa: 'cierre', error });
        }
      }

      function diagnosticar(etapa: CausaCaso): void {
        try {
          puertos.diagnosticar(etapa);
        } catch {
          // El diagnÃ³stico no altera la decisiÃ³n ni reemplaza las causas originales.
        }
      }

      function conexionIncompatible(error?: unknown): ResultadoOperacion {
        if (!vigente()) {
          if (error !== undefined) fallosReserva.push({ etapa: 'reserva-perdida', error });
          return rechazoReserva;
        }
        fallosReserva.push({ etapa: 'conexion-incompatible', error });
        invalidar('conexion-incompatible');
        diagnosticar('conexion-incompatible');
        return { estado: 'rechazada', motivo: 'conexion' };
      }

      async function ejecutar(solicitada: OperacionReservada, fuente: FuenteConexionReservada): Promise<ResultadoOperacion> {
        if (!vigente()) return rechazoReserva;
        const operacion = Object.freeze({ ...solicitada, parametros: Object.freeze([...solicitada.parametros]) });
        if (!contexto.capacidades.includes(operacion.proposito)) return { estado: 'rechazada', motivo: 'capacidad' };

        let cliente: ConexionReservada;
        try {
          cliente = await fuente.adquirir();
        } catch (error) {
          return conexionIncompatible(error);
        }

        let descartar = true;
        const reversion = pendientesDeReversion.has(cliente);
        try {
          if (reversion && (operacion.proposito !== 'limpieza' || operacion.sql.trim().toUpperCase() !== 'ROLLBACK' ||
              operacion.parametros.length !== 0)) {
            descartar = false;
            return { estado: 'rechazada', motivo: 'capacidad' };
          }
          if (!vigente()) return rechazoReserva;
          try {
            // En una transacciÃ³n abortada el catÃ¡logo no admite consultas. La
            // excepciÃ³n se limita a revertir el mismo cliente ya verificado.
            if (!reversion) {
              const evidencia = await cliente.identificar();
              if (!vigente()) return rechazoReserva;
              if (!coincideConexion(contexto, evidencia)) return conexionIncompatible();
              await verificarPrivilegiosTesting({
                query: (sql, parametros) => cliente.query(sql, parametros),
                release() { throw new Error('La devoluciÃ³n corresponde a la guarda de reserva.'); },
              }, contexto.destino.base, contexto.usuario);
            }
          } catch (error) {
            return conexionIncompatible(error);
          }

          if (!vigente()) return rechazoReserva;
          try {
            const autorizacion = await sesion.comprobar({ contexto, cliente, proposito: operacion.proposito });
            if (!vigente()) return rechazoReserva;
            if (autorizacion === 'no-registrado') return { estado: 'rechazada', motivo: 'no-registrado' };
            if (autorizacion === 'denegado') return { estado: 'rechazada', motivo: 'capacidad' };
            if (autorizacion !== 'vigente') throw new Error('Resultado de autorizaciÃ³n indeterminado.');
          } catch (error) {
            vigente();
            fallosReserva.push({ etapa: 'reserva-perdida', error });
            invalidar('actividad');
            return rechazoReserva;
          }

          const envio = await esperarEnvio(cliente, operacion, perdida);
          if (envio.confirmado && envio.rechazo && !reversion && fuente.via === 'prestamo' &&
              operacion.proposito === 'limpieza' && !perdida.aborted && vigente()) {
            pendientesDeReversion.add(cliente);
            descartar = false;
            return envio.rechazo;
          }
          if (!envio.confirmado || envio.rechazo || (reversion && perdida.aborted)) {
            const causa = envio.confirmado ? envio.rechazo?.error : envio.error;
            fallosEscritura.push({ etapa: 'escritura-incierta', error: causa });
            vigente(true);
            invalidar('actividad');
            retener('escritura-incierta');
            return { estado: 'incierta' };
          }
          if (reversion) pendientesDeReversion.delete(cliente);
          descartar = !vigente();
          return { estado: 'confirmada' };
        } finally {
          if (reversion && descartar) {
            invalidar('actividad');
            retener('escritura-incierta');
          }
          try {
            await cliente.devolver(descartar);
          } catch (error) {
            fallosCierre.push({ etapa: 'cierre', error });
            invalidar('actividad');
            retener('cierre');
          }
        }
      }

      async function resolverLimpieza(plan: LimpiezaReservada): Promise<void> {
        if (!vigente()) {
          retener('limpieza-pendiente');
          return;
        }
        let observados: readonly IdentidadRecurso[];
      }

      function invalidar(): void {
        if (perdida.signal.aborted) return;
        bloqueoPropio = false;
        perdida.abort();
        try { detenerVigilancia(); } catch { /* La seÃ±al ya impide continuar la vigilancia. */ }
      }

      function exigirActiva(): void {
        if (cerrando || perdida.signal.aborted) throw new Error('La sesiÃ³n de control ya no estÃ¡ disponible.');
      }

      function iniciarTransicion(): void {
        exigirActiva();
        if (transicion) throw new Error('Hay otra operaciÃ³n de control en curso.');
        transicion = true;
      }

      async function consultar(sql: string, parametros?: readonly unknown[]): Promise<Record<string, unknown>> {
        exigirActiva();
        const { rows } = await cliente.query(sql, parametros);
        exigirActiva();
        return filaUnica(rows);
      }

      async function exigirBloqueoPropio(): Promise<void> {
        const fila = await consultar(comprobarBloqueo, clavePlaywright);
        const observado = leerIdentidad(fila);
        if (fila.propio !== true || observado.pid !== identidad?.pid || observado.inicio !== identidad.inicio) {
          throw new Error('El backend acreditado ya no posee el bloqueo de control.');
        }
      }

      async function verificarBloqueo(): Promise<void> {
        exigirActiva();
        if (!bloqueoPropio || transicion) throw new Error('No hay un bloqueo propio verificable.');
        verificacionPendiente ??= exigirBloqueoPropio().catch(() => {
          if (!cerrando) invalidar();
          throw new Error('No se pudo confirmar la propiedad del bloqueo de control.');
        }).finally(() => { verificacionPendiente = undefined; });
        await verificacionPendiente;
        exigirActiva();
      }

      function cerrar(): Promise<void> {
        if (!cierre) {
          cerrando = true;
          cierre = Promise.resolve().then(() => {
            try { detenerVigilancia(); } catch { /* El cierre del transporte sigue siendo necesario. */ }
            return cliente.end();
          }).catch(() => {
            invalidar();
            throw new Error('No se pudo confirmar el cierre de la sesiÃ³n de control.');
          });
        }
        return cierre;
      }

      try {
        cliente.on('error', invalidar);
        cliente.on('end', () => { if (!cerrando) invalidar(); });
        await cliente.connect();
        exigirActiva();
      } catch {
        invalidar();
        try { await cerrar(); } catch { /* La apertura sigue sin estar acreditada. */ }
        throw new Error('No se pudo abrir la sesiÃ³n de control.');
      }

      return {
        perdida: perdida.signal,
        identidadBackend: () => identidad,
        async sinOtrosBackends() {
          await verificarBloqueo();
          const fila = await consultar(`
            SELECT NOT EXISTS (
              SELECT 1 FROM pg_catalog.pg_stat_activity
              WHERE datname = current_database() AND pid <> pg_backend_pid()
            ) AS vacio`);
          await verificarBloqueo();
          return fila.vacio === true;
        },
        async validarDestino(esperado) {
          iniciarTransicion();
          try {
            if (!mismoDestino(destino, esperado) || bloqueoPropio || bloqueoLiberado) return false;
            const efectivo = await cliente.identificarDestino();
            exigirActiva();
    72:      `INSERT INTO productos
    1:import * as db from './db';
    2:import { CATALOGO } from './catalogo';
    3:import type { Rol } from './tipos';
    4:import bcrypt from "bcryptjs";
    ✓ • 123ms

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-entrada-piloto-docker.vitest.test.ts
    @@ -130 +130,29 @@
     });
    +
    +it('CA-19/CA-20: admite exclusivamente el recorrido de pedidos solicitado', async () => {
    +  const c = preparar();
    +  const crear = c.conectarProyecto.getMockImplementation()!;
    +  c.conectarProyecto.mockImplementation(async (...argumentos) => {
    +    const proyecto = await crear(...argumentos);
    +    return {
    +      ...proyecto,
    +      solicitud: {
    +        ...proyecto.solicitud,
    +        solicitud: { ...proyecto.solicitud.solicitud, seleccion: ['tests/pedidos.test.ts'], capacidades: ['leer', 'preparar', 'escuchar'] },
    +      },
    +    };
    +  });
    +  dobles.supervisor.mockResolvedValueOnce({ admitida: true, bootstrap: { codigoSalida: 0 }, cierre: { estado: 'liberada' } });
    +  await expect(Reflect.apply(ejecutarEntradaPilotoDocker, undefined, [rutas, c, '--pedidos-ca19-ca20']))
    +    .resolves.toMatchObject({ admitida: true });
    +  expect(c.conectarProyecto.mock.calls[0][2].archivo).toBe('tests/pedidos.test.ts');
    +  expect(c.descartarPropio).toHaveBeenCalledOnce();
    +});
    +
    +it('CA-AD-1: rechaza una selección combinada antes de crear el proyecto', async () => {
    +  const c = preparar();
    +  dobles.supervisor.mockResolvedValueOnce({ admitida: false });
    +  await expect(Reflect.apply(ejecutarEntradaPilotoDocker, undefined, [rutas, c, '--pedidos-ca19-ca20,CA-1']))
    +    .rejects.toThrow(/selección/i);
    +  expect(dobles.crearProyecto).not.toHaveBeenCalled();
    +});

## Activity

    $ node node_modules/vitest/vitest.mjs run tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

     ❯ tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts (6 tests | 2 failed) 29ms
       × CA-19/CA-20: admite exclusivamente el recorrido de pedidos solicitado 6ms
       × CA-AD-1: rechaza una selección combinada antes de crear el proyecto 5ms

    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

     FAIL  tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts > CA-19/CA-20: admite exclusivamente el recorrido de pedidos solicitado
    AssertionError: promise rejected "Error: El proyecto aprovisionado no corre…" instead of resolving
     ❯ tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts:146:104
        144|   });
        145|   dobles.supervisor.mockResolvedValueOnce({ admitida: true, bootstrap:…
        146|   await expect(Reflect.apply(ejecutarEntradaPilotoDocker, undefined, […
           |                                                                                                        ^
        147|     .resolves.toMatchObject({ admitida: true });
        148|   expect(c.conectarProyecto.mock.calls[0][2].archivo).toBe('tests/pedi…

    Caused by: Error: El proyecto aprovisionado no corresponde al piloto autorizado.
     ❯ ejecutarEntradaPilotoDocker scripts/testing/entrada-piloto-docker.ts:317:11
     ❯ tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts:146:3

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯

     FAIL  tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts > CA-AD-1: rechaza una selección combinada antes de crear el proyecto
    AssertionError: promise resolved "{ admitida: false }" instead of rejecting

    - Expected
    + Received

    - Error {
    -   "message": "rejected promise",
    + {
    +   "admitida": false,
      }

     ❯ tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts:155:109
        153|   const c = preparar();
        154|   dobles.supervisor.mockResolvedValueOnce({ admitida: false });
        155|   await expect(Reflect.apply(ejecutarEntradaPilotoDocker, undefined, […
           |                                                                                                             ^
        156|     .rejects.toThrow(/selección/i);
        157|   expect(dobles.crearProyecto).not.toHaveBeenCalled();

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯


     Test Files  1 failed (1)
          Tests  2 failed | 4 passed (6)
       Start at  21:33:10
       Duration  563ms (import 62%, transform 23%, tests 8%, setup 6%, worker 2%)

    ✗ (1) • 1.15s

## Activity

    $ git add -- tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts
        if ($LASTEXITCODE -eq 0) { git diff --cached --check }
        if ($LASTEXITCODE -eq 0) { git commit -m 'test: cubrir selección operativa de pedidos (rojo)' -m 'RED aislado: 2 fallos de selección operativa y 4 escenarios verdes.' }
    fatal: Unable to create 'D:/Programas/Programas/Programacion VI/trabajo-practico-4/.git/index.lock': Permission denied
    ✗ (1) • 26ms

## Activity

    $ git add -- tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts
        if ($LASTEXITCODE -eq 0) { git diff --cached --check }
        if ($LASTEXITCODE -eq 0) { git commit -m 'test: cubrir selección operativa de pedidos (rojo)' -m 'RED aislado: 2 fallos de selección operativa y 4 escenarios verdes.' }
    [feat/correccion-limpieza-pedidos-test-impl da48820] test: cubrir selección operativa de pedidos (rojo)
     1 file changed, 28 insertions(+)
    ✓ • 220ms

## Activity

    $ Get-Content scripts/testing/caso-piloto-catalogo.ts -TotalCount 28; Get-Content scripts/testing/entrada-piloto-docker.ts | Select-Object -Skip 210 -First 61; Get-Content scripts/vitest-state-setup.ts -TotalCount 80; rg -n 'detener|child_process|listen' vitest.config.ts scripts/vitest-pg-guard.ts; rg -n 'CA-19|CA-20' openspec -g 'spec.md' | Select-Object -First 12
    import type { Pool, QueryResult, QueryResultRow } from 'pg';
    import { isIP } from 'node:net';
    import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
    import type { EntradaParticipante, EfectosBootstrap } from './bootstrap-reserva';
    import { arrancarParticipante } from './bootstrap-reserva';
    import {
      crearPoolReservado, instalarProveedorReservado, type InstalacionProveedorReservado,
    } from '../../src/testing/proveedor-conexiones-reservadas';
    import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    import { seleccionPilotoDocker } from './supervisor-piloto-docker';
    import { consultarPostgresReservado } from './transporte-postgres-reservado';

    const { archivo, caso: nombreCaso } = seleccionPilotoDocker;
    const insertar = `INSERT INTO public.productos (nombre, tipo, variedad, activo, precio_base)
      VALUES ($1, $5, $7, $9, $11), ($2, $5, $7, $9, $11),
             ($3, $6, NULL, $9, $11), ($4, $5, $8, $10, $11)
      RETURNING id, nombre`;
    const eliminar = `DELETE FROM public.productos AS producto
      USING unnest($1::integer[], $2::text[]) AS propio(id, nombre)
      WHERE producto.id = propio.id AND producto.nombre = propio.nombre`;
    const vacio = 'SELECT 1 FROM public.productos LIMIT 1';
    const residuos = 'SELECT 1 FROM public.productos WHERE id = ANY($1::integer[]) LIMIT 1';
    const capacidades = ['preparacion', 'peticion', 'persistencia', 'limpieza'] as const;

    type Query = <Fila extends QueryResultRow>(sql: string, parametros?: readonly unknown[]) => Promise<QueryResult<Fila>>;
    type Fachada = { query(sql: string, parametros?: unknown[]): Promise<QueryResult> };

    export function consultasCasoCatalogo(
            observada.soloLectura !== true || !objeto(catalogo) ||
            catalogo.esquemaVerificado !== true || catalogo.catalogoVacio !== true) throw fallo();
          const evidencia = { direccion: observada.direccion, puerto: observada.puerto, base: observada.base, soloLectura: true };
          return {
            async observarSesion() { return evidencia; },
            async leerCatalogo() { return { esquemaVerificado: true, catalogoVacio: true }; },
            // Una respuesta positiva de la sonda solo se emite tras confirmar su cierre.
            async cerrar() { return 'confirmado'; },
          };
        },
        async conectarControl(_perfil, inventario): Promise<SesionControlVerificable> {
          const apertura = await pedir('abrir', { inventario });
          const backend = apertura.backend;
          if (apertura.valido !== true || !objeto(backend) || typeof backend.pid !== 'number' ||
            !Number.isSafeInteger(backend.pid) || backend.pid <= 0 || typeof backend.inicio !== 'string') throw fallo();
          const identidad = { pid: backend.pid, inicio: backend.inicio };
          let vigilancia: ReturnType<typeof setInterval> | undefined;
          let comprobando = false;
          let cierreSesion: Promise<void> | undefined;
          const detener = () => { clearInterval(vigilancia); vigilancia = undefined; };
          perder.signal.addEventListener('abort', detener, { once: true });
          async function verificarBloqueo() {
            if ((await pedir('vigilar')).vigente !== true) { perder.abort(); throw fallo(); }
          }
          return {
            perdida: perder.signal,
            identidadBackend: () => perder.signal.aborted ? undefined : identidad,
            async validarDestino(destino) {
              return !perder.signal.aborted && destino.instancia === inventario.destino?.instancia &&
                destino.base === inventario.destino.base;
            },
            async intentarBloqueo(clave) {
              if (clave[0] !== 0x454245 || clave[1] !== 1 || vigilancia) return false;
              if ((await pedir('bloquear')).propio !== true) return false;
              vigilancia = setInterval(() => {
                if (comprobando) return;
                comprobando = true;
                void verificarBloqueo().catch(() => perder.abort()).finally(() => { comprobando = false; });
              }, 1000);
              vigilancia.unref();
              return true;
            },
            verificarBloqueo,
            async liberarBloqueo() {
              detener();
              if ((await pedir('liberar')).liberado !== true) throw fallo();
            },
            cerrar() {
              detener();
              cierreSesion ??= (async () => {
                if ((await pedir('cerrar')).cerrado !== true) throw fallo();
                await cerrarCanal();
                if (confirmarCierre && await confirmarCierre() !== true) throw fallo();
              })();
              return cierreSesion;
            },
          };
        },
      };
    }

    import { afterEach, beforeEach, vi } from 'vitest';

    type PropertySnapshot = PropertyDescriptor | undefined;
    type StorageEntry = readonly [key: string, value: string];

    interface TestStateSnapshot {
      fetch: PropertySnapshot;
      consultar: PropertySnapshot;
      localStorage: Storage | undefined;
      localStorageEntries: StorageEntry[] | undefined;
    }

    let snapshot: TestStateSnapshot | undefined;

    beforeEach(() => {
      let storage: Storage | undefined;
      let storageEntries: StorageEntry[] | undefined;

      if (typeof window !== 'undefined') {
        storage = window.localStorage;
        storageEntries = [];
        for (let index = 0; index < storage.length; index += 1) {
          const key = storage.key(index);
          if (key !== null) storageEntries.push([key, storage.getItem(key) ?? '']);
        }
      }

      snapshot = {
        fetch: Object.getOwnPropertyDescriptor(globalThis, 'fetch'),
        consultar: Object.getOwnPropertyDescriptor(globalThis, 'consultar'),
        localStorage: storage,
        localStorageEntries: storageEntries,
      };
    });

    afterEach(() => {
      const errors: Error[] = [];
      const attempt = (operation: string, action: () => void): void => {
        try {
          action();
        } catch (error) {
          errors.push(
            new Error(`FallÃ³ la restauraciÃ³n de ${operation}.`, {
              cause: error,
            })
          );
        }
      };

      attempt('vi.restoreAllMocks', () => vi.restoreAllMocks());
      attempt('vi.resetAllMocks', () => vi.resetAllMocks());
      attempt('vi.unstubAllGlobals', () => vi.unstubAllGlobals());

      const currentSnapshot = snapshot;
      attempt('descriptor de fetch', () => {
        restoreDescriptor('fetch', currentSnapshot?.fetch);
      });
      attempt('descriptor de globalThis.consultar', () => {
        restoreDescriptor('consultar', currentSnapshot?.consultar);
      });

      if (currentSnapshot?.localStorage && currentSnapshot.localStorageEntries) {
        const storage = currentSnapshot.localStorage;
        let currentKeys: string[] = [];
        attempt('enumeraciÃ³n de localStorage', () => {
          currentKeys = Array.from(
            { length: storage.length },
            (_, index) => storage.key(index)
          ).filter((key): key is string => key !== null);
        });

        for (const key of currentKeys) {
          attempt(`borrado de localStorage[${key}]`, () => {
            storage.removeItem(key);
          });
        }
        for (const [key, value] of currentSnapshot.localStorageEntries) {
          attempt(`restauraciÃ³n de localStorage[${key}]`, () => {
            storage.setItem(key, value);
          });
    openspec\specs\catalogo-productos\spec.md:135:#### Scenario: CA-19 producto inactivo
    openspec\specs\catalogo-productos\spec.md:151:#### Scenario: CA-20 parámetros del listado
    openspec\specs\autorizacion\spec.md:147:#### Scenario: CA-19 devuelve Mesa.pedidos a un usuario con rol MOZO
    openspec\specs\autorizacion\spec.md:157:#### Scenario: CA-20 rechaza facturacion sin sesión con UNAUTHENTICATED
    openspec\specs\sesion\spec.md:150:#### Scenario: CA-19 un logout por GraphQL cierra la sesión para el REST
    openspec\specs\sesion\spec.md:158:#### Scenario: CA-20 yo sin sesión devuelve null
    openspec\specs\administracion-productos\spec.md:140:#### Scenario: CA-19 eliminarProducto rechaza un producto inexistente con NOT_FOUND
    openspec\specs\administracion-productos\spec.md:145:#### Scenario: CA-20 rechaza un id mal formado con BAD_USER_INPUT
    openspec\specs\resenas\spec.md:128:#### Scenario: CA-19 rechaza un puntaje fuera de rango o que no es entero con BAD_USER_INPUT
    openspec\specs\resenas\spec.md:137:#### Scenario: CA-20 eliminarResena con rol ADMIN borra la reseña
    openspec\changes\frontend-sesion\specs\frontend-sesion\spec.md:134:#### Scenario: CA-19 Solicitud de cierre
    openspec\changes\frontend-sesion\specs\frontend-sesion\spec.md:140:#### Scenario: CA-20 Cierre confirmado
    ✗ (1) • 298ms

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\supervisor-piloto-docker.ts
    @@ -14,2 +14,30 @@

    +export const opcionPedidosDocker = '--pedidos-ca19-ca20';
    +export const seleccionPedidosDocker = Object.freeze({
    +  archivo: 'tests/pedidos.test.ts',
    +  caso: 'CA-19 y CA-20 de pedidos',
    +} as const);
    +type SeleccionPiloto = typeof seleccionPilotoDocker | typeof seleccionPedidosDocker;
    +const capacidadesCatalogo = Object.freeze(['leer'] as const);
    +const capacidadesPedidos = Object.freeze(['leer', 'preparar', 'escuchar'] as const);
    +
    +export function resolverSeleccionPiloto(opcion?: string): SeleccionPiloto {
    +  if (opcion === undefined) return seleccionPilotoDocker;
    +  if (opcion === opcionPedidosDocker) return seleccionPedidosDocker;
    +  throw new Error('La selección del piloto no está autorizada.');
    +}
    +
    +export function capacidadesSeleccionPiloto(seleccion: SeleccionPiloto) {
    +  return seleccion === seleccionPedidosDocker ? capacidadesPedidos : capacidadesCatalogo;
    +}
    +
    +export function coincideSeleccionPiloto(
    +  seleccion: SeleccionPiloto, archivos: unknown, capacidades: unknown,
    +): boolean {
    +  const esperadas = capacidadesSeleccionPiloto(seleccion);
    +  return Array.isArray(archivos) && archivos.length === 1 && archivos[0] === seleccion.archivo &&
    +    Array.isArray(capacidades) && capacidades.length === esperadas.length &&
    +    esperadas.every((capacidad, indice) => capacidades[indice] === capacidad);
    +}
    +
     export interface EvidenciaPreflightDocker {
    @@ -90,5 +118,7 @@
       puertos: PuertosSupervisorPilotoDocker,
    +  opcion?: string,
     ): Promise<ResultadoPilotoDocker> {
       const { ejecucion, perfil, ruta, plazoCierreMs, solicitud: plan } = solicitud;
    -  const rutaSuite = seleccionPilotoDocker.archivo;
    +  const seleccionAprobada = resolverSeleccionPiloto(opcion);
    +  const rutaSuite = seleccionAprobada.archivo;
       if (!identificadorExplicito(ejecucion) || !entradaCoincide(perfil, ruta) ||
    @@ -97,4 +127,3 @@
         plan.destino.base !== perfil.destino.base ||
    -    plan.seleccion.length !== 1 || plan.seleccion[0] !== rutaSuite ||
    -    plan.capacidades.length !== 1 || plan.capacidades[0] !== 'leer') {
    +    !coincideSeleccionPiloto(seleccionAprobada, plan.seleccion, plan.capacidades)) {
         return { admitida: false, etapa: 'perfil' };

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\entrada-piloto-docker.ts
    @@ -19,3 +19,4 @@
     import {
    -  ejecutarPilotoDocker, seleccionPilotoDocker,
    +  ejecutarPilotoDocker, seleccionPilotoDocker, resolverSeleccionPiloto, opcionPedidosDocker,
    +  capacidadesSeleccionPiloto, coincideSeleccionPiloto,
       type PuertosSupervisorPilotoDocker, type ResultadoPilotoDocker, type SolicitudPilotoDocker,
    @@ -144,3 +145,3 @@
               async cargarSuite(seleccion) {
    -            if (seleccion.length !== 1 || seleccion[0] !== seleccionPilotoDocker.archivo ||
    +            if (seleccion.length !== 1 || seleccion[0] !== solicitud.seleccion[0] ||
                     (await pedir('ejecutar')).iniciado !== true) throw fallo();
    @@ -151,3 +152,3 @@
                     if (estado.exitoso === true) return;
    -                throw new Error('Falló el caso CA-1 de catálogo en el participante.');
    +                throw new Error('Falló la selección autorizada en el participante.');
                   }
    @@ -277,3 +278,3 @@
         creado: Pick<Awaited<ReturnType<typeof crearProyectoComposePiloto>>, 'recursos' | 'passwordTesting'>,
    -    seleccion: typeof seleccionPilotoDocker,
    +    seleccion: ReturnType<typeof resolverSeleccionPiloto>,
       ): Promise<{
    @@ -290,7 +291,8 @@
       puertos: PuertosEntradaPilotoDocker,
    +  opcion?: string,
     ): Promise<ResultadoPilotoDocker> {
    -  const seleccion = seleccionPilotoDocker;
    +  const seleccion = resolverSeleccionPiloto(opcion);
       const { checkout, directorioProyecto, directorioRegistro } = rutas;
       const archivo = await lstat(resolve(checkout, seleccion.archivo)).catch(() => undefined);
    -  if (!archivo?.isFile()) throw new Error('Falta el caso de integración acordado de catalogo-variedades.');
    +  if (!archivo?.isFile()) throw new Error('Falta el caso de integración acordado.');
       async function exigirAutoridad() {
    @@ -314,4 +316,3 @@
         idControl === solicitud.perfil.contenedor || !solicitud.perfil.miembros.includes(idControl) ||
    -    solicitud.solicitud.seleccion.length !== 1 || solicitud.solicitud.seleccion[0] !== seleccion.archivo ||
    -    solicitud.solicitud.capacidades.length !== 1 || solicitud.solicitud.capacidades[0] !== 'leer') {
    +    !coincideSeleccionPiloto(seleccion, solicitud.solicitud.seleccion, solicitud.solicitud.capacidades)) {
         throw new Error('El proyecto aprovisionado no corresponde al piloto autorizado.');
    @@ -346,3 +347,3 @@
           drenaje: canal.drenaje,
    -    });
    +    }, opcion);
       } catch (error: unknown) {
    @@ -364,3 +365,3 @@

    -async function ejecutarDesdeWsl(autoridad: string, directorioRegistro: string): Promise<ResultadoPilotoDocker> {
    +async function ejecutarDesdeWsl(autoridad: string, directorioRegistro: string, opcion?: string): Promise<ResultadoPilotoDocker> {
       const fallo = () => new Error('Falta acreditar la custodia del contexto Docker Desktop del piloto.');
    @@ -390,2 +391,4 @@
           aprobado.alcance !== 'custodia-daemon-y-credenciales' ||
    +      (opcion === opcionPedidosDocker && aprobado.seleccion !== 'CA-19,CA-20') ||
    +      (opcion === undefined && aprobado.seleccion === 'CA-19,CA-20') ||
           !Array.isArray(aprobado.custodios) || aprobado.custodios.length === 0 ||
    @@ -418,3 +421,6 @@
               perfil: { tipo: 'docker', destino, ruta, proyecto, daemon: daemonId, contenedor, red, volumen, miembros, observadores: [] },
    -          solicitud: { ejecucion: proyecto, destino, modo: 'test', seleccion: [seleccion.archivo], capacidades: ['leer'] },
    +          solicitud: {
    +            ejecucion: proyecto, destino, modo: 'test',
    +            seleccion: [seleccion.archivo], capacidades: capacidadesSeleccionPiloto(seleccion),
    +          },
             },
    @@ -449,3 +455,3 @@
         },
    -  });
    +  }, opcion);
     }
    @@ -453,9 +459,9 @@
     if (require.main === module) {
    -  const [autoridad, registro, ...sobrantes] = process.argv.slice(2);
    -  if (!autoridad || !registro || sobrantes.length) {
    -    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto>');
    +  const [autoridad, registro, opcion, ...sobrantes] = process.argv.slice(2);
    +  if (!autoridad || !registro || sobrantes.length || (opcion !== undefined && opcion !== opcionPedidosDocker)) {
    +    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto> [--pedidos-ca19-ca20]');
         process.exitCode = 1;
       } else {
    -    void ejecutarDesdeWsl(autoridad, registro).then(resultado => {
    -      if (resultado.admitida) console.log(seleccionPilotoDocker.caso);
    +    void ejecutarDesdeWsl(autoridad, registro, opcion).then(resultado => {
    +      if (resultado.admitida) console.log(resolverSeleccionPiloto(opcion).caso);
           else {

## Activity

    $ git diff -- scripts/testing/entrada-piloto-docker.ts; rg -n 'capacit|export interface' scripts/testing/caso-piloto-catalogo.ts
    diff --git a/scripts/testing/entrada-piloto-docker.ts b/scripts/testing/entrada-piloto-docker.ts
    index d80f325..026f4ec 100644
    --- a/scripts/testing/entrada-piloto-docker.ts
    +++ b/scripts/testing/entrada-piloto-docker.ts
    @@ -17,7 +17,8 @@ import type { IdentidadProceso } from './bootstrap-reserva';
     import type { MarcaPersistente } from './cierre-reserva';
     import { setTimeout as esperar } from 'node:timers/promises';
     import {
    -  ejecutarPilotoDocker, seleccionPilotoDocker,
    +  ejecutarPilotoDocker, seleccionPilotoDocker, resolverSeleccionPiloto, opcionPedidosDocker,
    +  capacidadesSeleccionPiloto, coincideSeleccionPiloto,
       type PuertosSupervisorPilotoDocker, type ResultadoPilotoDocker, type SolicitudPilotoDocker,
     } from './supervisor-piloto-docker';

    @@ -142,14 +143,14 @@ comprobarMarca?: (marca: MarcaPersistente) => Promise<boolean>): Promise<
               },
               async instalarGuarda() { await sesion.verificarBloqueo(); },
               async cargarSuite(seleccion) {
    -            if (seleccion.length !== 1 || seleccion[0] !== seleccionPilotoDocker.archivo ||
    +            if (seleccion.length !== 1 || seleccion[0] !== solicitud.seleccion[0] ||
                     (await pedir('ejecutar')).iniciado !== true) throw fallo();
                 const plazo = AbortSignal.any([perder.signal, AbortSignal.timeout(60_000)]);
                 while (!plazo.aborted) {
                   const estado = await pedir('estado');
                   if (estado.terminado === true) {
                     if (estado.exitoso === true) return;
    -                throw new Error('Falló el caso CA-1 de catálogo en el participante.');
    +                throw new Error('Falló la selección autorizada en el participante.');
                   }
                   await esperar(200, undefined, { signal: plazo });
                 }
    @@ -275,7 +276,7 @@ export interface PuertosEntradaPilotoDocker {
       conectarProyecto(
         proyecto: string,
         creado: Pick<Awaited<ReturnType<typeof crearProyectoComposePiloto>>, 'recursos' | 'passwordTesting'>,
    -    seleccion: typeof seleccionPilotoDocker,
    +    seleccion: ReturnType<typeof resolverSeleccionPiloto>,
       ): Promise<{
         readonly solicitud: SolicitudPilotoDocker;
         readonly inspeccion: PuertosInspeccionDockerHost;
    @@ -288,11 +289,12 @@ export async function ejecutarEntradaPilotoDocker(
         readonly contexto: string; readonly daemonId: string;
       },
       puertos: PuertosEntradaPilotoDocker,
    +  opcion?: string,
     ): Promise<ResultadoPilotoDocker> {
    -  const seleccion = seleccionPilotoDocker;
    +  const seleccion = resolverSeleccionPiloto(opcion);
       const { checkout, directorioProyecto, directorioRegistro } = rutas;
       const archivo = await lstat(resolve(checkout, seleccion.archivo)).catch(() => undefined);
    -  if (!archivo?.isFile()) throw new Error('Falta el caso de integración acordado de catalogo-variedades.');
    +  if (!archivo?.isFile()) throw new Error('Falta el caso de integración acordado.');
       async function exigirAutoridad() {
         if (await puertos.autorizarDaemon(rutas.contexto, rutas.daemonId).catch(() => false) !== true) {
           throw new Error('Falta acreditar la autoridad Docker del piloto.');
    @@ -312,8 +314,7 @@ export async function ejecutarEntradaPilotoDocker(
         solicitud.perfil.contenedor !== contenedor || solicitud.perfil.red !== red || solicitud.perfil.volumen !== volumen ||
         solicitud.perfil.miembros.length !== 2 || !solicitud.perfil.miembros.includes(solicitud.perfil.contenedor) ||
         idControl === solicitud.perfil.contenedor || !solicitud.perfil.miembros.includes(idControl) ||
    -    solicitud.solicitud.seleccion.length !== 1 || solicitud.solicitud.seleccion[0] !== seleccion.archivo ||
    -    solicitud.solicitud.capacidades.length !== 1 || solicitud.solicitud.capacidades[0] !== 'leer') {
    +    !coincideSeleccionPiloto(seleccion, solicitud.solicitud.seleccion, solicitud.solicitud.capacidades)) {
         throw new Error('El proyecto aprovisionado no corresponde al piloto autorizado.');
       }

    @@ -344,7 +345,7 @@ export async function ejecutarEntradaPilotoDocker(
           participante: canal.participante,
           recorrido: canal.recorrido,
           drenaje: canal.drenaje,
    -    });
    +    }, opcion);
       } catch (error: unknown) {
         await canal.cerrarCanal().catch(() => undefined);
         throw error;
    @@ -362,7 +363,7 @@ export async function ejecutarEntradaPilotoDocker(
       return resultado;
     }

    -async function ejecutarDesdeWsl(autoridad: string, directorioRegistro: string): Promise<ResultadoPilotoDocker> {
    +async function ejecutarDesdeWsl(autoridad: string, directorioRegistro: string, opcion?: string): Promise<ResultadoPilotoDocker> {
       const fallo = () => new Error('Falta acreditar la custodia del contexto Docker Desktop del piloto.');
       if (process.platform !== 'linux' || !/microsoft.*wsl2/i.test(release()) ||
         process.getuid?.() === 0 || !isAbsolute(autoridad) || !isAbsolute(directorioRegistro)) throw fallo();
    @@ -388,6 +389,8 @@ async function ejecutarDesdeWsl(autoridad: string, directorioRegistro: string):
           !Number.isSafeInteger(aprobado.gidSocket) ||
           typeof aprobado.referencia !== 'string' || !aprobado.referencia.trim() ||
           aprobado.alcance !== 'custodia-daemon-y-credenciales' ||
    +      (opcion === opcionPedidosDocker && aprobado.seleccion !== 'CA-19,CA-20') ||
    +      (opcion === undefined && aprobado.seleccion === 'CA-19,CA-20') ||
           !Array.isArray(aprobado.custodios) || aprobado.custodios.length === 0 ||
           !aprobado.custodios.every(nombre => typeof nombre === 'string' && nombre.trim().length > 0)) throw fallo();
       const { contexto, daemonId, endpoint, vigenteHasta, uidSocket, gidSocket } = aprobado;
    @@ -416,7 +419,10 @@ async function ejecutarDesdeWsl(autoridad: string, directorioRegistro: string):
             solicitud: {
               ejecucion: proyecto, ruta, plazoCierreMs: 30_000,
               perfil: { tipo: 'docker', destino, ruta, proyecto, daemon: daemonId, contenedor, red, volumen, miembros, observadores: [] },
    -          solicitud: { ejecucion: proyecto, destino, modo: 'test', seleccion: [seleccion.archivo], capacidades: ['leer'] },
    +          solicitud: {
    +            ejecucion: proyecto, destino, modo: 'test',
    +            seleccion: [seleccion.archivo], capacidades: capacidadesSeleccionPiloto(seleccion),
    +          },
             },
             inspeccion: {
               docker,
    @@ -447,17 +453,17 @@ async function ejecutarDesdeWsl(autoridad: string, directorioRegistro: string):
             },
           };
         },
    -  });
    +  }, opcion);
     }

     if (require.main === module) {
    -  const [autoridad, registro, ...sobrantes] = process.argv.slice(2);
    -  if (!autoridad || !registro || sobrantes.length) {
    -    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto>');
    +  const [autoridad, registro, opcion, ...sobrantes] = process.argv.slice(2);
    +  if (!autoridad || !registro || sobrantes.length || (opcion !== undefined && opcion !== opcionPedidosDocker)) {
    +    console.error('Uso: node --import tsx scripts/testing/entrada-piloto-docker.ts <constancia-absoluta> <registro-absoluto> [--pedidos-ca19-ca20]');
         process.exitCode = 1;
       } else {
    -    void ejecutarDesdeWsl(autoridad, registro).then(resultado => {
    -      if (resultado.admitida) console.log(seleccionPilotoDocker.caso);
    +    void ejecutarDesdeWsl(autoridad, registro, opcion).then(resultado => {
    +      if (resultado.admitida) console.log(resolverSeleccionPiloto(opcion).caso);
           else {
             console.error('El piloto no pudo completar la reserva. Revisar la etapa:', resultado.etapa ?? 'desconocida');
             process.exitCode = 1;
    ✗ (1) • 32ms

## Activity

    $ $catalogo = 'scripts/testing/caso-piloto-catalogo.ts'
        $transporte = 'scripts/testing/transporte-postgres-reservado.ts'
        $src = Get-Content -LiteralPath $catalogo -Raw -Encoding utf8
        $inicio = $src.IndexOf('// Se ejecuta dentro del participante')
        $wrapper = $src.Substring($inicio).Replace('ejecutarParticipanteCatalogoPostgres','conTransportePostgresReservado').Replace("  entrada: EntradaParticipante,`r`n  canal: NonNullable<EfectosBootstrap['canal']>,`r`n",'')
        $wrapper = $wrapper -replace '(?m)^  entrada: EntradaParticipante,\r?\n  canal: NonNullable<EfectosBootstrap\[''canal''\]>,\r?\n',''
        $wrapper = $wrapper.Replace("Omit<Parameters<typeof ejecutarParticipanteCatalogo>[2], 'adquirir'>,","Omit<InstalacionProveedorReservado, 'proposito' | 'adquirir'>,`n  ejecutar: (instalacion: Omit<InstalacionProveedorReservado, 'proposito'>) => Promise<void>,")
        $wrapper = $wrapper.Replace('await ejecutarParticipanteCatalogo(entrada, canal, {','await ejecutar({').Replace('Fallaron CA-1 y el drenaje de PostgreSQL.','Fallaron el participante y el drenaje de PostgreSQL.')
        $utf8 = [Text.UTF8Encoding]::new($false)
        $base = Get-Content -LiteralPath $transporte -Raw -Encoding utf8
        $imports = @'
        import { isIP } from 'node:net';
        import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
        import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
        import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
        '@
        [IO.File]::WriteAllText((Resolve-Path $transporte), "$imports`n" + $base.TrimEnd() + "`n`n" + $wrapper, $utf8)
        $nuevo = $src.Substring(0,$inicio) -replace "(?m)^import \{ isIP \} from 'node:net';\r?\n","" -replace "(?m)^import type \{ EstadoPrivilegiosTesting \} from '../../src/testing/aislamiento';\r?\n",""
        $nuevo = $nuevo.Replace('consultarPostgresReservado','conTransportePostgresReservado')
        $nuevo += @'
        // El transporte conserva la acreditación y el drenaje del cliente efectivo.
        export async function ejecutarParticipanteCatalogoPostgres(
          entrada: EntradaParticipante,
          canal: NonNullable<EfectosBootstrap['canal']>,
          inventario: Readonly<InventarioDocker>,
          password: string,
          instalacion: Omit<Parameters<typeof ejecutarParticipanteCatalogo>[2], 'adquirir'>,
        ): Promise<void> {
          await conTransportePostgresReservado(inventario, password, {
            ...instalacion, contexto: { ...instalacion.contexto, capacidades },
          }, acreditada => ejecutarParticipanteCatalogo(entrada, canal, acreditada));
        }
        '@
        [IO.File]::WriteAllText((Resolve-Path $catalogo), $nuevo + "`n", $utf8)
        rg -n 'conTransporte|entrada:|canal:' scripts/testing/transporte-postgres-reservado.ts
    60:export async function conTransportePostgresReservado(
    ✓ • 85ms

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\control-piloto-docker.ts
    @@ -9,3 +9,3 @@
     import { acreditarParticipante, type IdentidadProceso, type SolicitudParticipante } from './bootstrap-reserva';
    -import { seleccionPilotoDocker } from './supervisor-piloto-docker';
    +import { coincideSeleccionPiloto, seleccionPedidosDocker, seleccionPilotoDocker } from './supervisor-piloto-docker';
     import { conectarSesionControl, type SesionControlVerificable } from './sesion-control';
    @@ -98,10 +98,14 @@
       }
    -  const { ejecutarParticipanteCatalogoPostgres } = await import('./caso-piloto-catalogo');
    -  await ejecutarParticipanteCatalogoPostgres({ solicitud, entorno: process.env }, {
    +  const entrada = { solicitud, entorno: process.env };
    +  const canal = {
         desconexion: perdido.signal,
         async solicitar() {
    -      return await autorizar('acreditar') ? { aceptada: true, participante: solicitud } : { aceptada: false };
    +      return await autorizar('acreditar') ? { aceptada: true as const, participante: solicitud } : { aceptada: false as const };
         },
    -  }, inventario, process.env.DB_PASSWORD, {
    -    contexto: { ejecucion: solicitud.ejecucion, participante: String(process.pid), destino: solicitud.destino, ruta, usuario: 'origen_test_app' },
    +  };
    +  const instalacion: Parameters<typeof import('./caso-piloto-catalogo').ejecutarParticipanteCatalogoPostgres>[4] = {
    +    contexto: {
    +      ejecucion: solicitud.ejecucion, participante: String(process.pid),
    +      destino: solicitud.destino, ruta, usuario: 'origen_test_app',
    +    },
         acreditarParticipante: () => autorizar('vigencia'),
    @@ -116,3 +120,11 @@
         },
    -  });
    +  };
    +  if (coincideSeleccionPiloto(seleccionPedidosDocker, solicitud.seleccion, solicitud.capacidades)) {
    +    const { ejecutarParticipantePedidosPostgres } = await import('./participante-pedidos');
    +    await ejecutarParticipantePedidosPostgres(entrada, canal, inventario, process.env.DB_PASSWORD, instalacion,
    +      () => autorizar('escuchar'));
    +  } else if (coincideSeleccionPiloto(seleccionPilotoDocker, solicitud.seleccion, solicitud.capacidades)) {
    +    const { ejecutarParticipanteCatalogoPostgres } = await import('./caso-piloto-catalogo');
    +    await ejecutarParticipanteCatalogoPostgres(entrada, canal, inventario, process.env.DB_PASSWORD, instalacion);
    +  } else throw fallo();
       if (perdido.signal.aborted) throw fallo();
    @@ -200,6 +212,5 @@
                 mensaje.plan.destino.base !== inventarioAcreditado.destino.base ||
    -            !Array.isArray(mensaje.plan.seleccion) || mensaje.plan.seleccion.length !== 1 ||
    -            mensaje.plan.seleccion[0] !== seleccionPilotoDocker.archivo ||
    -            !Array.isArray(mensaje.plan.capacidades) || mensaje.plan.capacidades.length !== 1 ||
    -            mensaje.plan.capacidades[0] !== 'leer') throw fallo();
    +            !Array.isArray(mensaje.plan.seleccion) || !Array.isArray(mensaje.plan.capacidades)) throw fallo();
    +        const pedidos = coincideSeleccionPiloto(seleccionPedidosDocker, mensaje.plan.seleccion, mensaje.plan.capacidades);
    +        if (!pedidos && !coincideSeleccionPiloto(seleccionPilotoDocker, mensaje.plan.seleccion, mensaje.plan.capacidades)) throw fallo();
             await sesion.verificarBloqueo();
    @@ -232,3 +243,3 @@
               ejecucion: mensaje.plan.ejecucion, destino: inventarioAcreditado.destino, modo: 'test',
    -          proceso: identidad, seleccion: [seleccionPilotoDocker.archivo], capacidades: ['leer'],
    +          proceso: identidad, seleccion: [...mensaje.plan.seleccion], capacidades: [...mensaje.plan.capacidades],
             };
    @@ -256,3 +267,4 @@
                     } else {
    -                  autorizado = registrado && (proposito === 'vigencia' || propositos.includes(proposito));
    +                  autorizado = registrado && (proposito === 'vigencia' || propositos.includes(proposito) ||
    +                    (pedidos && proposito === 'escuchar'));
                     }

## Reasoning

**Preparing callback integration**

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\adopcion-reserva-pedidos.ts
    @@ -4,2 +4,3 @@
     } from '../src/testing/proveedor-conexiones-reservadas';
    +import { coincideSeleccionPiloto, seleccionPedidosDocker } from '../scripts/testing/supervisor-piloto-docker';

    @@ -31,4 +32,6 @@
       const { contexto, puertos } = instalacion;
    +  const operativo = coincideSeleccionPiloto(seleccionPedidosDocker, esperado.seleccion, esperado.capacidades);
    +  const propositos = ['peticion', 'persistencia', 'limpieza'] as const;
       if (actual || esperado.seleccion.length !== 1 || esperado.seleccion[0] !== 'tests/pedidos.test.ts' ||
    -      esperado.capacidades.length !== 1 || esperado.capacidades[0] !== 'leer' ||
    +      (!operativo && (esperado.capacidades.length !== 1 || esperado.capacidades[0] !== 'leer')) ||
           contexto.ejecucion !== esperado.ejecucion || contexto.participante !== String(esperado.proceso.pid) ||
    @@ -36,4 +39,5 @@
           contexto.destino.base !== 'origen_test' || contexto.usuario !== 'origen_test_app' ||
    -      contexto.capacidades.length !== 3 ||
    -      !(['peticion', 'persistencia', 'limpieza'] as const).every(p => contexto.capacidades.includes(p))) {
    +      contexto.capacidades.length !== (operativo ? 4 : 3) ||
    +      (operativo && !contexto.capacidades.includes('preparacion')) ||
    +      !propositos.every(p => contexto.capacidades.includes(p))) {
         return { codigoSalida: 1 } as const;

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\adopcion-reserva-pedidos.ts
    @@ -4,3 +4,2 @@
     } from '../src/testing/proveedor-conexiones-reservadas';
    -import { coincideSeleccionPiloto, seleccionPedidosDocker } from '../scripts/testing/supervisor-piloto-docker';

    @@ -32,6 +31,8 @@
       const { contexto, puertos } = instalacion;
    -  const operativo = coincideSeleccionPiloto(seleccionPedidosDocker, esperado.seleccion, esperado.capacidades);
    +  const [lectura, preparacion, escucha] = esperado.capacidades;
    +  const operativo = esperado.capacidades.length === 3 && lectura === 'leer' &&
    +    preparacion === 'preparar' && escucha === 'escuchar';
       const propositos = ['peticion', 'persistencia', 'limpieza'] as const;
       if (actual || esperado.seleccion.length !== 1 || esperado.seleccion[0] !== 'tests/pedidos.test.ts' ||
    -      (!operativo && (esperado.capacidades.length !== 1 || esperado.capacidades[0] !== 'leer')) ||
    +      (!operativo && (esperado.capacidades.length !== 1 || lectura !== 'leer')) ||
           contexto.ejecucion !== esperado.ejecucion || contexto.participante !== String(esperado.proceso.pid) ||

## Activity

    $ rg -n 'ejecutarParticipantePedidos' --glob '!docs/**'; Get-Content scripts/testing/caso-piloto-catalogo.ts | Select-Object -Skip 79 -First 10; Get-Content scripts/testing/transporte-postgres-reservado.ts | Select-Object -Skip 55 -First 20

    export async function ejecutarParticipanteCatalogo(
      entrada: EntradaParticipante,
      canal: NonNullable<EfectosBootstrap['canal']>,
      instalacion: Omit<InstalacionProveedorReservado, 'proposito' | 'contexto'> & {
        readonly contexto: Omit<InstalacionProveedorReservado['contexto'], 'capacidades'>;
      },
    ): Promise<void> {
      if (process.env.NODE_ENV !== 'test' || entrada.solicitud.seleccion.length !== 1 ||
        entrada.solicitud.seleccion[0] !== archivo || entrada.solicitud.capacidades.length !== 1 ||
    }

    // Se ejecuta dentro del participante, con inventario y canal proporcionados por
    // el supervisor. La Ãºnica fachada que ve db.ts es la del proveedor reservado.
    export async function conTransportePostgresReservado(
      inventario: Readonly<InventarioDocker>,
      password: string,
      instalacion: Omit<InstalacionProveedorReservado, 'proposito' | 'adquirir'>,
      ejecutar: (instalacion: Omit<InstalacionProveedorReservado, 'proposito'>) => Promise<void>,
    ): Promise<void> {
      const { contexto, puertos } = instalacion;
      const direccion = inventario.direccionPostgres;
      if (process.env.NODE_ENV !== 'test' || typeof direccion !== 'string' || !isIP(direccion) ||
        !password || password.trim() !== password || contexto.usuario !== 'origen_test_app' ||
        contexto.destino.base !== 'origen_test' || contexto.destino.base !== inventario.destino?.base ||
        contexto.destino.instancia !== inventario.destino.instancia || contexto.ruta.host !== inventario.ruta?.host ||
        contexto.ruta.puerto !== 5432 || inventario.ruta.puerto !== contexto.ruta.puerto ||
        inventario.accesoRestringidoVigente !== true || inventario.postgresPublicado !== false ||
        inventario.compartidoConDesarrollo !== false || inventario.esquemaPreparado !== true) {
        throw new Error('El destino PostgreSQL del participante no estÃ¡ acreditado.');
    ✓ • 90ms

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts
    @@ -3,5 +3,9 @@
     import { finished } from 'node:stream/promises';
    -import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    -import { arrancarPedidosReservados } from '../../tests/adopcion-reserva-pedidos';
    +import { Server } from 'node:http';
    +import { crearPoolReservado, type InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    +import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
    +import { arrancarPedidosReservados, obtenerReservaPedidos } from '../../tests/adopcion-reserva-pedidos';
     import type { CanalParticipante, EntradaParticipante } from './bootstrap-reserva';
    +import { coincideSeleccionPiloto, seleccionPedidosDocker } from './supervisor-piloto-docker';
    +import { conTransportePostgresReservado } from './transporte-postgres-reservado';

    @@ -15,5 +19,80 @@

    -// Entrada del participante para un supervisor que ya acreditó el destino.
    -// Ningún perfil operativo registra esta entrada.
    -export function ejecutarParticipantePedidos(
    +export async function ejecutarCasosPedidos(signal: AbortSignal): Promise<void> {
    +  const errores: unknown[] = [];
    +  const pendientes = new Set(esperados);
    +  let gruposOmitidos = 0;
    +  let gruposEjecutados = 0;
    +  // La suite histórica se registra omitida en el mismo proceso que instaló la guarda.
    +  const eventos = run({ files: [archivo], isolation: 'none', concurrency: 1, signal });
    +  eventos.on('test:fail', ({ details }) => { errores.push(details.error); });
    +  eventos.on('test:pass', ({ details, name, nesting, skip, todo }) => {
    +    if (details.type === 'suite' && name === 'Pedidos' && nesting === 0 && !todo) {
    +      if (skip) gruposOmitidos++;
    +      else gruposEjecutados++;
    +      return;
    +    }
    +    const esperado = esperados.find(({ nombre, nivel }) => name === nombre && nesting === nivel);
    +    if (details.type !== 'test' || !esperado || skip || todo || !pendientes.delete(esperado)) {
    +      errores.push(new Error('Se observó un caso no autorizado o incompleto en la selección de pedidos.'));
    +    }
    +  });
    +  const fin = finished(eventos, { cleanup: true });
    +  eventos.resume();
    +  await fin;
    +  signal.throwIfAborted();
    +  if (pendientes.size || gruposOmitidos !== 1 || gruposEjecutados !== 1) {
    +    errores.push(new Error('La selección reservada de pedidos quedó incompleta.'));
    +  }
    +  if (errores.length) throw new AggregateError(errores, 'Falló la selección reservada de pedidos.');
    +}
    +
    +const muffin = ['Muffin de chocolate', 'pasteleria', true, 2500] as const;
    +const insertarMuffin = `INSERT INTO public.productos (nombre, tipo, activo, precio_base)
    +  SELECT $1, $2, $3, $4 WHERE NOT EXISTS (SELECT 1 FROM public.productos)
    +  RETURNING id`;
    +const borrarMuffin = `DELETE FROM public.productos
    +  WHERE id = $1 AND nombre = $2 AND tipo = $3 AND activo = $4 AND precio_base = $5
    +  RETURNING id`;
    +
    +async function ejecutarHttpReservado(signal: AbortSignal): Promise<void> {
    +  const escuchar = Server.prototype.listen;
    +  const abiertos = new Set<Server>();
    +  const errores: unknown[] = [];
    +  let iniciados = 0;
    +  // Supertest 7.3.2 pide loopback y un puerto efímero. En este proceso solo se
    +  // permite ese bind y se exige evidencia de cierre de cada servidor abierto.
    +  Server.prototype.listen = function (this: Server, ...argumentos: unknown[]) {
    +    signal.throwIfAborted();
    +    if (argumentos.length !== 2 || argumentos[0] !== 0 || argumentos[1] !== '127.0.0.1') {
    +      throw new Error('El listener HTTP de pedidos requiere loopback privado.');
    +    }
    +    abiertos.add(this);
    +    this.once('close', () => abiertos.delete(this));
    +    this.once('error', error => { errores.push(error); });
    +    this.once('listening', () => {
    +      const direccion = this.address();
    +      if (!direccion || typeof direccion === 'string' || direccion.address !== '127.0.0.1' || direccion.port <= 0) {
    +        errores.push(new Error('No se acreditó la dirección del listener de pedidos.'));
    +        this.close();
    +      }
    +      iniciados++;
    +    });
    +    return escuchar.call(this, 0, '127.0.0.1');
    +  };
    +  try {
    +    await ejecutarCasosPedidos(signal);
    +    if (!iniciados || abiertos.size) errores.push(new Error('No se confirmó el ciclo de escucha HTTP de pedidos.'));
    +  } catch (error) {
    +    errores.push(error);
    +  } finally {
    +    Server.prototype.listen = escuchar;
    +    await Promise.all([...abiertos].map(servidor => new Promise<void>(resolver => {
    +      servidor.close(error => { if (error) errores.push(error); resolver(); });
    +      servidor.closeAllConnections();
    +    })));
    +  }
    +  if (errores.length) throw new AggregateError(errores, 'Falló la escucha privada o el cierre de pedidos.');
    +}
    +
    +export async function ejecutarParticipantePedidos(
       entrada: EntradaParticipante,
    @@ -21,24 +100,62 @@
       instalacion: Omit<InstalacionProveedorReservado, 'proposito'>,
    -) {
    -  return arrancarPedidosReservados(entrada, canal, instalacion, async () => {
    +  autorizarEscucha: () => Promise<boolean>,
    +): Promise<void> {
    +  if (!coincideSeleccionPiloto(seleccionPedidosDocker, entrada.solicitud.seleccion, entrada.solicitud.capacidades)) {
    +    throw new Error('Selección operativa de pedidos no autorizada.');
    +  }
    +  const signal = AbortSignal.any([canal.desconexion, instalacion.puertos.sesion.perdida]);
    +  const salida = await arrancarPedidosReservados(entrada, canal, instalacion, async () => {
    +    const reserva = obtenerReservaPedidos();
    +    const preparacion = crearPoolReservado({ ...instalacion, proposito: 'preparacion' });
         const errores: unknown[] = [];
    -    const pendientes = new Set(esperados);
    -    // Comparte el proceso que instaló el proveedor. El grupo histórico se
    -    // omite al registrar la suite, antes de que Node pueda ejecutar sus hooks.
    -    const signal = AbortSignal.any([canal.desconexion, instalacion.puertos.sesion.perdida]);
    -    const eventos = run({ files: [archivo], isolation: 'none', concurrency: 1, signal });
    -    eventos.on('test:fail', ({ details }) => { errores.push(details.error); });
    -    eventos.on('test:pass', ({ details, name, nesting, skip, todo }) => {
    -      if (details.type === 'suite') return;
    -      const esperado = esperados.find(({ nombre, nivel }) => name === nombre && nesting === nivel);
    -      if (!esperado || skip || todo || !pendientes.delete(esperado)) {
    -        errores.push(new Error('Se observó un caso no autorizado o incompleto en la selección de pedidos.'));
    +    let id: number | undefined;
    +    let poolPeticion: Awaited<typeof import('../../src/db')>['pool'] | undefined;
    +    try {
    +      const alta = await preparacion.query<{ id: number }>(insertarMuffin, [...muffin]);
    +      if (alta.rowCount !== 1 || alta.rows.length !== 1 || !Number.isSafeInteger(alta.rows[0].id) || alta.rows[0].id <= 0) {
    +        throw new Error('No se acreditó la preparación individual del Muffin de chocolate.');
    +      }
    +      id = alta.rows[0].id;
    +      await reserva.verificar();
    +      if (!await autorizarEscucha()) throw new Error('No se autorizó la escucha privada de pedidos.');
    +      signal.throwIfAborted();
    +      poolPeticion = (await import('../../src/db')).pool;
    +      await ejecutarHttpReservado(signal);
    +    } catch (error) {
    +      errores.push(error);
    +    }
    +    try {
    +      if (id !== undefined) {
    +        await reserva.verificar();
    +        const baja = await reserva.limpieza.query<{ id: number }>(borrarMuffin, [id, ...muffin]);
    +        if (baja.rowCount !== 1 || baja.rows.length !== 1 || baja.rows[0].id !== id) {
    +          throw new Error('No se confirmó el retiro del producto propio de pedidos.');
    +        }
    +        await reserva.verificar();
           }
    -    });
    -    const fin = finished(eventos, { cleanup: true });
    -    eventos.resume();
    -    await fin;
    -    if (pendientes.size) errores.push(new Error('La selección reservada de pedidos no ejecutó todos sus casos.'));
    -    if (errores.length) throw new AggregateError(errores, 'Falló la selección reservada de pedidos.');
    +    } catch (error) {
    +      errores.push(error);
    +    }
    +    for (const pool of [poolPeticion, preparacion]) {
    +      try { await pool?.end(); } catch (error) { errores.push(error); }
    +    }
    +    if (errores.length) throw new AggregateError(errores, 'Falló la ejecución reservada o la limpieza de pedidos.');
       });
    +  if (salida.codigoSalida !== 0) throw new Error('No se acreditó el participante de pedidos.');
    +}
    +
    +export async function ejecutarParticipantePedidosPostgres(
    +  entrada: EntradaParticipante,
    +  canal: CanalParticipante,
    +  inventario: Readonly<InventarioDocker>,
    +  password: string,
    +  instalacion: Omit<InstalacionProveedorReservado, 'proposito' | 'adquirir' | 'contexto'> & {
    +    contexto: Omit<InstalacionProveedorReservado['contexto'], 'capacidades'>;
    +  },
    +  autorizarEscucha: () => Promise<boolean>,
    +): Promise<void> {
    +  await conTransportePostgresReservado(inventario, password, {
    +    ...instalacion,
    +    contexto: { ...instalacion.contexto, capacidades: ['preparacion', 'peticion', 'persistencia', 'limpieza'] },
    +  }, acreditada => ejecutarParticipantePedidos(entrada, canal, acreditada, autorizarEscucha));
     }

## Activity

    file changes: Completed · 2 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\docker\testing\piloto-control.Dockerfile
    @@ -9,2 +9,3 @@
     COPY tests/integration/catalogo-variedades.integration.test.ts ./tests/integration/catalogo-variedades.integration.test.ts
    +COPY tests/adopcion-reserva-pedidos.ts tests/helpers.ts tests/pedidos.test.ts ./tests/

    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\docker\testing\piloto-control.Dockerfile.dockerignore
    @@ -12,2 +12,3 @@
     !scripts/testing/inventario-docker.ts
    +!scripts/testing/participante-pedidos.ts
     !scripts/testing/preflight-piloto-docker.ts
    @@ -20,2 +21,3 @@
     !scripts/testing/transporte-postgres-sesion-control.ts
    +!scripts/testing/transporte-postgres-reservado.ts
     !src/app.ts
    @@ -88 +90,4 @@
     !tests/integration/catalogo-variedades.integration.test.ts
    +!tests/adopcion-reserva-pedidos.ts
    +!tests/helpers.ts
    +!tests/pedidos.test.ts

## Activity

    $ node node_modules/vitest/vitest.mjs run tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts tests/vitest/reserva-canal-control-piloto.vitest.test.ts tests/vitest/reserva-imagenes-piloto-docker.vitest.test.ts tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts tests/vitest/reserva-caso-piloto-catalogo.vitest.test.ts tests/vitest/reserva-transporte-postgres.vitest.test.ts tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4


     Test Files  7 passed (7)
          Tests  134 passed (134)
       Start at  21:36:50
       Duration  3.52s (tests 58%, import 21%, transform 18%, setup 3%, worker 1%)

    ✓ • 4.40s

## Activity

    $ npm.cmd run typecheck
    npm notice run cafeteria-origen@1.0.0 typecheck
    npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
    scripts/testing/participante-pedidos.ts(35,9): error TS2367: This comparison appears to be unintentional because the types '"suite" | undefined' and '"test"' have no overlap.
    scripts/testing/participante-pedidos.ts(80,35): error TS2345: Argument of type 'string' is not assignable to parameter of type '() => void'.
    ✗ (1) • 5.90s

## Reasoning

**Preparing native hook tests**

## Activity

    file changes: Completed · 2 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts
    @@ -34,3 +34,3 @@
         const esperado = esperados.find(({ nombre, nivel }) => name === nombre && nesting === nivel);
    -    if (details.type !== 'test' || !esperado || skip || todo || !pendientes.delete(esperado)) {
    +    if (details.type === 'suite' || !esperado || skip || todo || !pendientes.delete(esperado)) {
           errores.push(new Error('Se observó un caso no autorizado o incompleto en la selección de pedidos.'));
    @@ -58,2 +58,3 @@
       const escuchar = Server.prototype.listen;
    +  const escucharEnLoopback: (this: Server, puerto: number, host: string) => Server = escuchar;
       const abiertos = new Set<Server>();
    @@ -79,3 +80,3 @@
         });
    -    return escuchar.call(this, 0, '127.0.0.1');
    +    return escucharEnLoopback.call(this, 0, '127.0.0.1');
       };
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\transporte-postgres-reservado.ts
    @@ -77,7 +77,13 @@
       const { Pool: PoolPg } = await import('pg');
    -  const transporte = new PoolPg({
    -    host: direccion, port: 5432, database: contexto.destino.base, user: contexto.usuario,
    -    password, ssl: false, max: 2, connectionTimeoutMillis: 5000, query_timeout: 5000,
    -  });
    -  transporte.on('error', () => puertos.sesion.invalidar('actividad'));
    +  let transporte: InstanceType<typeof PoolPg> | undefined;
    +  function obtenerTransporte() {
    +    if (!transporte) {
    +      transporte = new PoolPg({
    +        host: direccion, port: 5432, database: contexto.destino.base, user: contexto.usuario,
    +        password, ssl: false, max: 2, connectionTimeoutMillis: 5000, query_timeout: 5000,
    +      });
    +      transporte.on('error', () => puertos.sesion.invalidar('actividad'));
    +    }
    +    return transporte;
    +  }
       const errores: unknown[] = [];
    @@ -87,3 +93,3 @@
           async adquirir() {
    -        const cliente = await transporte.connect();
    +        const cliente = await obtenerTransporte().connect();
             return {
    @@ -109,3 +115,3 @@
       } catch (error: unknown) { errores.push(error); }
    -  try { await transporte.end(); } catch (error: unknown) {
    +  try { await transporte?.end(); } catch (error: unknown) {
         errores.push(error);

## Reasoning

**Building Node regression fixture**

## Activity

    file changes: Completed · 2 changes
    Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts
    import assert from 'node:assert/strict';
    import { Module } from 'node:module';
    import { Server } from 'node:net';
    import { ejecutarCasosPedidos } from '../../../scripts/testing/participante-pedidos';

    const native = require('node:test') as typeof import('node:test');
    const historicos: string[] = [];
    const registrarAfter = native.after;
    Object.defineProperty(native, 'after', {
      value(hook: () => unknown) {
        registrarAfter(() => {
          historicos.push('after');
          return hook();
        });
      },
    });
    Server.prototype.listen = () => { throw new Error('La regresión de Node no permite sockets.'); };

    function sustituir(ruta: string, exports: object) {
      const archivo = require.resolve(ruta);
      const modulo = new Module(archivo);
      modulo.exports = exports;
      modulo.loaded = true;
      require.cache[archivo] = modulo;
    }

    const casos: string[] = [];
    const pedidos = [{ id: 1 }];
    const items = [{ id: 1, pedido_id: 1 }];
    async function query(sql: string, parametros: unknown[] = []) {
      if (sql.startsWith('SELECT id, precio_base')) return { rows: [{ id: 42, precio: '2500.00' }] };
      if (sql === 'SELECT * FROM pedidos ORDER BY id') return { rows: [...pedidos] };
      if (sql === 'SELECT * FROM pedido_items ORDER BY id') return { rows: [...items] };
      if (sql.startsWith('SELECT (SELECT count(*)')) {
        return { rows: [{ pedidos: String(pedidos.length), items: String(items.length) }] };
      }
      if (sql.endsWith('FOR UPDATE')) return { rows: pedidos.filter(p => p.id === parametros[0]) };
      if (sql === 'DELETE FROM pedidos WHERE id = $1') {
        assert.deepEqual(parametros, [2]);
        pedidos.pop();
        items.pop();
        return { rowCount: 1 };
      }
      assert.ok(['BEGIN', 'COMMIT'].includes(sql), sql);
      return {};
    }

    sustituir('../../../src/db', {
      query() { historicos.push('db.query'); assert.fail(); },
    });
    sustituir('../../adopcion-reserva-pedidos', {
      seleccionReservadaPedidos: () => true,
      obtenerReservaPedidos: () => ({
        async verificar() {},
        persistencia: { query },
        limpieza: { async connect() { return { query, release() {} }; } },
        retener(motivo: string) { assert.fail(motivo); },
      }),
    });
    sustituir('../../helpers', {
      prepararBase() { historicos.push('prepararBase'); assert.fail(); },
      productoPorNombre() { historicos.push('productoPorNombre'); assert.fail(); },
      agente: () => ({}),
      async postConToken(_agente: object, ruta: string, datos: {
        mesa?: string; cliente?: string; items: { productoId: number; cantidad: number }[];
      }) {
        assert.equal(ruta, '/api/pedidos');
        if (!datos.mesa) {
          casos.push('sin mesa');
          assert.deepEqual(datos.items, [{ productoId: 42, cantidad: 1 }]);
          return { status: 400, body: { error: 'La mesa no es válida.' } };
        }
        if (!datos.cliente) {
          casos.push('sin cliente');
          assert.deepEqual(datos.items, [{ productoId: 42, cantidad: 1 }]);
          return { status: 400, body: { error: 'El nombre del cliente no es válido.' } };
        }
        casos.push('CA-19');
        assert.match(datos.cliente, /^CA19-[a-f0-9]{20}$/);
        assert.equal(datos.mesa, '3');
        assert.deepEqual(datos.items, [{ productoId: 42, cantidad: 100 }]);
        pedidos.push({ id: 2 });
        items.push({ id: 2, pedido_id: 2 });
        return { status: 201, body: { id: 2, items: [{ cantidad: 100 }], total: 250000 } };
      },
    });

    void ejecutarCasosPedidos(new AbortController().signal).then(() => {
      assert.deepEqual(casos, ['CA-19', 'sin mesa', 'sin cliente']);
      assert.deepEqual(historicos, []);
      assert.deepEqual(pedidos, [{ id: 1 }]);
      assert.deepEqual(items, [{ id: 1, pedido_id: 1 }]);
    }).catch(error => {
      console.error(error);
      process.exitCode = 1;
    });
    Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-pedidos-node.vitest.test.ts
    import { execFile } from 'node:child_process';
    import { promisify } from 'node:util';
    import { it } from 'vitest';

    it('CA-19/CA-20: Node ejecuta los casos originales y omite los cinco históricos y sus hooks', async () => {
      await promisify(execFile)(process.execPath, ['--import', 'tsx', 'tests/vitest/fixtures/pedidos-runner.ts'], {
        timeout: 10_000,
      });
    });

## Activity

    $ node node_modules/vitest/vitest.mjs run tests/vitest/reserva-pedidos-node.vitest.test.ts

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts (1 test | 1 failed) 263ms
       × CA-19/CA-20: Node ejecuta los casos originales y omite los cinco históricos y sus hooks 262ms

    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

     FAIL  tests/vitest/reserva-pedidos-node.vitest.test.ts > CA-19/CA-20: Node ejecuta los casos originales y omite los cinco históricos y sus hooks
    Error: Command failed: C:\nvm4w\nodejs\node.exe --import tsx tests/vitest/fixtures/pedidos-runner.ts
    node:os:306
        throw new ERR_SYSTEM_ERROR(ctx);
              ^

    SystemError [ERR_SYSTEM_ERROR]: A system error occurred: uv_os_get_passwd returned ENOMEM (not enough memory)
        at Object.userInfo (node:os:306:11)
        at Object.<anonymous> (D:\Programas\Programas\Programacion VI\trabajo-practico-4\node_modules\tsx\dist\client-XItNFmsq.cjs:1:198)
        at Module._compile (node:internal/modules/cjs/loader:1781:14)
        at Object..js (node:internal/modules/cjs/loader:1913:10)
        at Module.load (node:internal/modules/cjs/loader:1505:32)
        at Function._load (node:internal/modules/cjs/loader:1309:12)
        at wrapModuleLoad (node:internal/modules/cjs/loader:254:19)
        at Module.require (node:internal/modules/cjs/loader:1527:12)
        at require (node:internal/modules/helpers:147:16)
        at Object.<anonymous> (D:\Programas\Programas\Programacion VI\trabajo-practico-4\node_modules\tsx\dist\register-B1c7OH6V.cjs:1:317) {
      code: 'ERR_SYSTEM_ERROR',
      info: {
        errno: -4057,
        code: 'ENOMEM',
        message: 'not enough memory',
        syscall: 'uv_os_get_passwd'
      },
      errno: [Getter/Setter],
      syscall: [Getter/Setter]
    }

    Node.js v22.23.3

     ❯ Object.<anonymous> node_modules/tsx/dist/client-XItNFmsq.cjs:1:198

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


     Test Files  1 failed (1)
          Tests  1 failed (1)
       Start at  21:38:00
       Duration  596ms (tests 77%, transform 10%, setup 6%, import 3%, worker 3%)

    ✗ (1) • 1.38s

## Activity

    $ npm.cmd run typecheck; git diff --check
    npm notice run cafeteria-origen@1.0.0 typecheck
    npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
    warning: in the working copy of 'scripts/testing/caso-piloto-catalogo.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/participante-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/transporte-postgres-reservado.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    ✓ • 10.96s

## Activity

    $ node -p "require('./package.json').type"; node -p "require.resolve('ts-node/register/transpile-only')"; node -e "console.log(require('node:os').userInfo().uid)"; rg -n 'Cannot|error TS' tsconfig.json
    undefined
    node:internal/modules/cjs/loader:1433
      throw err;
      ^

    Error: Cannot find module 'ts-node/register/transpile-only'
    Require stack:
    - D:\Programas\Programas\Programacion VI\trabajo-practico-4\[eval]
        at Function._resolveFilename (node:internal/modules/cjs/loader:1430:15)
        at Function.resolve (node:internal/modules/helpers:157:19)
        at [eval]:1:9
        at runScriptInThisContext (node:internal/vm:209:10)
        at node:internal/process/execution:446:12
        at [eval]-wrapper:6:24
        at runScriptInContext (node:internal/process/execution:444:60)
        at evalFunction (node:internal/process/execution:279:30)
        at evalTypeScript (node:internal/process/execution:291:3)
        at node:internal/main/eval_string:74:3 {
      code: 'MODULE_NOT_FOUND',
      requireStack: [
        'D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\[eval]'
      ]
    }

    Node.js v22.23.3
    node:os:306
        throw new ERR_SYSTEM_ERROR(ctx);
        ^

    SystemError [ERR_SYSTEM_ERROR]: A system error occurred: uv_os_get_passwd returned ENOMEM (not enough memory)
        at Object.userInfo (node:os:306:11)
        at [eval]:1:32
        at runScriptInThisContext (node:internal/vm:209:10)
        at node:internal/process/execution:446:12
        at [eval]-wrapper:6:24
        at runScriptInContext (node:internal/process/execution:444:60)
        at evalFunction (node:internal/process/execution:279:30)
        at evalTypeScript (node:internal/process/execution:291:3)
        at node:internal/main/eval_string:74:3 {
      code: 'ERR_SYSTEM_ERROR',
      info: {
        errno: -4057,
        code: 'ENOMEM',
        message: 'not enough memory',
        syscall: 'uv_os_get_passwd'
      },
      errno: [Getter/Setter],
      syscall: [Getter/Setter]
    }

    Node.js v22.23.3
    ✗ (1) • 172ms

## Activity

    $ node -e "const s=require('node:fs').readFileSync('node_modules/tsx/dist/client-XItNFmsq.cjs','utf8'); console.log(s.slice(0,650))"; rg -n 'const rutaSuite|plan.capacidades|configurado' scripts/testing/supervisor-piloto-docker.ts
    "use strict";var m=Object.defineProperty;var t=(e,n)=>m(e,"name",{value:n,configurable:!0});var h=require("node:net"),p=require("node:path"),a=require("node:os");const{geteuid:f}=process,P=f?f():a.userInfo().username,u=p.join(a.tmpdir(),`tsx-${P}`),v=process.platform==="win32",B=t(e=>{const n=p.join(u,`${e}.pipe`);return v?`\\\\?\\pipe\\${n}`:n},"getPipePath");let r=[];const l=t(()=>new Promise(e=>{const n=B(process.ppid),o=h.createConnection(n,()=>{e(t(g=>{const c=Buffer.from(JSON.stringify(g)),i=Buffer.alloc(4);i.writeInt32BE(c.length,0),o.write(Buffer.concat([i,c]))},"sendToParent"))});o.on("error",()=>{e()}),o.unref()}),"connectToServer")
    123:  const rutaSuite = seleccionAprobada.archivo;
    128:    !coincideSeleccionPiloto(seleccionAprobada, plan.seleccion, plan.capacidades)) {
    220:    capacidades: Object.freeze([...plan.capacidades]),
    222:  let configurado: Awaited<ReturnType<PuertosSupervisorPilotoDocker['participante']>>;
    226:    configurado = await puertos.participante(Object.freeze({ marca, sesion, solicitud: asignacion }));
    227:    proceso = Object.freeze({ ...configurado.proceso });
    242:    const canal = configurado.efectos.canal;
    248:        await configurado.efectos.instalarGuarda(participante);
    258:          await configurado.efectos.cargarSuite(seleccion);
    267:    const entrada = { entorno: configurado.entorno, solicitud: contexto.solicitud };
    ✓ • 159ms

## Activity

    file changes: Completed · 2 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts
    @@ -92,2 +92,3 @@
       assert.deepEqual(items, [{ id: 1, pedido_id: 1 }]);
    +  console.log('CA-19, CA-20: dos casos y dos subcasos; grupo histórico omitido');
     }).catch(error => {
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-pedidos-node.vitest.test.ts
    @@ -2,8 +2,30 @@
     import { promisify } from 'node:util';
    -import { it } from 'vitest';
    +import { expect, it } from 'vitest';

     it('CA-19/CA-20: Node ejecuta los casos originales y omite los cinco históricos y sus hooks', async () => {
    -  await promisify(execFile)(process.execPath, ['--import', 'tsx', 'tests/vitest/fixtures/pedidos-runner.ts'], {
    -    timeout: 10_000,
    -  });
    +  const { stdout } = await promisify(execFile)(process.execPath, ['--eval', `
    +    const { registerHooks } = require('node:module');
    +    const { readFileSync } = require('node:fs');
    +    const ts = require('typescript');
    +    registerHooks({
    +      resolve(specifier, context, next) {
    +        try { return next(specifier, context); }
    +        catch (error) {
    +          if (!['MODULE_NOT_FOUND', 'ERR_MODULE_NOT_FOUND'].includes(error.code) ||
    +              !/^\\.\\.?\\//.test(specifier)) throw error;
    +          return next(specifier + '.ts', context);
    +        }
    +      },
    +      load(url, context, next) {
    +        if (!url.endsWith('.ts')) return next(url, context);
    +        const source = readFileSync(new URL(url), 'utf8');
    +        const { outputText } = ts.transpileModule(source, {
    +          compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    +        });
    +        return { format: 'commonjs', source: outputText, shortCircuit: true };
    +      },
    +    });
    +    require('./tests/vitest/fixtures/pedidos-runner.ts');
    +  `], { timeout: 10_000 });
    +  expect(stdout.trim()).toBe('CA-19, CA-20: dos casos y dos subcasos; grupo histórico omitido');
     });

## Activity

    $ node node_modules/vitest/vitest.mjs run tests/vitest/reserva-pedidos-node.vitest.test.ts

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts (1 test | 1 failed) 3518ms
       × CA-19/CA-20: Node ejecuta los casos originales y omite los cinco históricos y sus hooks 3517ms

    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

     FAIL  tests/vitest/reserva-pedidos-node.vitest.test.ts > CA-19/CA-20: Node ejecuta los casos originales y omite los cinco históricos y sus hooks
    Error: Command failed: C:\nvm4w\nodejs\node.exe --eval
        const { registerHooks } = require('node:module');
        const { readFileSync } = require('node:fs');
        const ts = require('typescript');
        registerHooks({
          resolve(specifier, context, next) {
            try { return next(specifier, context); }
            catch (error) {
              if (!['MODULE_NOT_FOUND', 'ERR_MODULE_NOT_FOUND'].includes(error.code) ||
                  !/^\.\.?\//.test(specifier)) throw error;
              return next(specifier + '.ts', context);
            }
          },
          load(url, context, next) {
            if (!url.endsWith('.ts')) return next(url, context);
            const source = readFileSync(new URL(url), 'utf8');
            const { outputText } = ts.transpileModule(source, {
              compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
            });
            return { format: 'commonjs', source: outputText, shortCircuit: true };
          },
        });
        require('./tests/vitest/fixtures/pedidos-runner.ts');

    node:internal/modules/cjs/loader:1433
      throw err;
      ^

    Error: Cannot find module '../../../src/db'
    Require stack:
    - D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts
    - D:\Programas\Programas\Programacion VI\trabajo-practico-4\[eval]
        at Function._resolveFilename (node:internal/modules/cjs/loader:1430:15)
        at Function.resolve (node:internal/modules/helpers:157:19)
        at sustituir (D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts:23:29)
        at Object.<anonymous> (D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts:53:1)
        at Module._compile (node:internal/modules/cjs/loader:1781:14)
        at Object..js (node:internal/modules/cjs/loader:1913:10)
        at Module.load (node:internal/modules/cjs/loader:1505:32)
        at Function._load (node:internal/modules/cjs/loader:1309:12)
        at wrapModuleLoad (node:internal/modules/cjs/loader:254:19)
        at Module.require (node:internal/modules/cjs/loader:1527:12) {
      code: 'MODULE_NOT_FOUND',
      requireStack: [
        'D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\tests\\vitest\\fixtures\\pedidos-runner.ts',
        'D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\[eval]'
      ]
    }

    Node.js v22.23.3

     ❯ sustituir tests/vitest/fixtures/pedidos-runner.ts:23:29
     ❯ Object.<anonymous> tests/vitest/fixtures/pedidos-runner.ts:53:1

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


     Test Files  1 failed (1)
          Tests  1 failed (1)
       Start at  21:38:43
       Duration  3.77s (tests 98%, transform 1%, setup 1%)

    ✗ (1) • 4.33s

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts
    @@ -19,3 +19,3 @@
     function sustituir(ruta: string, exports: object) {
    -  const archivo = require.resolve(ruta);
    +  const archivo = require.resolve(ruta + '.ts');
       const modulo = new Module(archivo);

## Activity

    $ node node_modules/vitest/vitest.mjs run tests/vitest/reserva-pedidos-node.vitest.test.ts

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4

     ❯ tests/vitest/reserva-pedidos-node.vitest.test.ts (1 test | 1 failed) 817ms
       × CA-19/CA-20: Node ejecuta los casos originales y omite los cinco históricos y sus hooks 816ms

    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

     FAIL  tests/vitest/reserva-pedidos-node.vitest.test.ts > CA-19/CA-20: Node ejecuta los casos originales y omite los cinco históricos y sus hooks
    Error: Command failed: C:\nvm4w\nodejs\node.exe --eval
        const { registerHooks } = require('node:module');
        const { readFileSync } = require('node:fs');
        const ts = require('typescript');
        registerHooks({
          resolve(specifier, context, next) {
            try { return next(specifier, context); }
            catch (error) {
              if (!['MODULE_NOT_FOUND', 'ERR_MODULE_NOT_FOUND'].includes(error.code) ||
                  !/^\.\.?\//.test(specifier)) throw error;
              return next(specifier + '.ts', context);
            }
          },
          load(url, context, next) {
            if (!url.endsWith('.ts')) return next(url, context);
            const source = readFileSync(new URL(url), 'utf8');
            const { outputText } = ts.transpileModule(source, {
              compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
            });
            return { format: 'commonjs', source: outputText, shortCircuit: true };
          },
        });
        require('./tests/vitest/fixtures/pedidos-runner.ts');

    AggregateError: Falló la selección reservada de pedidos.
        at ejecutarCasosPedidos (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:83:15)
        at process.processTicksAndRejections (node:internal/process/task_queues:103:5) {
      [errors]: [
        Error: Cannot find module '../src/db'
        Require stack:
        - D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\pedidos.test.ts
            at Function._resolveFilename (node:internal/modules/cjs/loader:1430:15)
            at require (node:internal/modules/esm/translators:142:30)
            at Object.<anonymous> (D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\pedidos.test.ts:42:25)
            at loadCJSModule (node:internal/modules/esm/translators:195:3)
            at ModuleWrap.<anonymous> (node:internal/modules/esm/translators:235:7)
            at ModuleJob.run (node:internal/modules/esm/module_job:343:25)
            at process.processTicksAndRejections (node:internal/process/task_queues:103:5)
            at async onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:681:26)
            at async node:internal/test_runner/runner:768:15
            at async runFiles (node:internal/test_runner/runner:746:9) {
          code: 'MODULE_NOT_FOUND',
          requireStack: [Array]
        },
        Error: La selección reservada de pedidos quedó incompleta.
            at ejecutarCasosPedidos (D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts:80:22)
            at process.processTicksAndRejections (node:internal/process/task_queues:103:5)
      ]
    }

     ❯ ejecutarCasosPedidos scripts/testing/participante-pedidos.ts:83:15
     ❯ Object.<anonymous> tests/pedidos.test.ts:42:25
     ❯ ejecutarCasosPedidos scripts/testing/participante-pedidos.ts:80:22

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


     Test Files  1 failed (1)
          Tests  1 failed (1)
       Start at  21:38:53
       Duration  1.04s (tests 96%, setup 2%, transform 1%, worker 1%)

    ✗ (1) • 1.63s

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-pedidos-node.vitest.test.ts
    @@ -9,18 +9,11 @@
         const ts = require('typescript');
    +    require.extensions['.ts'] = (modulo, archivo) => {
    +      const { outputText } = ts.transpileModule(readFileSync(archivo, 'utf8'), {
    +        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    +      });
    +      modulo._compile(outputText, archivo);
    +    };
         registerHooks({
    -      resolve(specifier, context, next) {
    -        try { return next(specifier, context); }
    -        catch (error) {
    -          if (!['MODULE_NOT_FOUND', 'ERR_MODULE_NOT_FOUND'].includes(error.code) ||
    -              !/^\\.\\.?\\//.test(specifier)) throw error;
    -          return next(specifier + '.ts', context);
    -        }
    -      },
           load(url, context, next) {
    -        if (!url.endsWith('.ts')) return next(url, context);
    -        const source = readFileSync(new URL(url), 'utf8');
    -        const { outputText } = ts.transpileModule(source, {
    -          compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    -        });
    -        return { format: 'commonjs', source: outputText, shortCircuit: true };
    +        return url.endsWith('.ts') ? { format: 'commonjs', shortCircuit: true } : next(url, context);
           },

## Activity

    $ node node_modules/vitest/vitest.mjs run tests/vitest/reserva-pedidos-node.vitest.test.ts

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4


     Test Files  1 passed (1)
          Tests  1 passed (1)
       Start at  21:39:11
       Duration  1.17s (tests 92%, transform 4%, setup 2%, import 1%, worker 1%)

    ✓ • 1.77s

## Reasoning

**Adding isolated HTTP checks**

## Activity

    $ rg -n -i 'networkmode|sandbox|publicad|miembros|config\.hostname|health' scripts/testing/inspeccion-docker-host.ts scripts/testing/inventario-docker.ts scripts/testing/transporte-comandos-docker.ts; Get-Content scripts/testing/entrada-piloto-docker.ts | Select-Object -Skip 155 -First 61; git diff --stat
    scripts/testing/inventario-docker.ts:18:    readonly puertosPublicados?: readonly number[];
    scripts/testing/inventario-docker.ts:23:    readonly miembros: readonly string[];
    scripts/testing/inventario-docker.ts:80:    !idsSinAmbiguedad(red.miembros) || !red.miembros.includes(postgres.id)) return {};
    scripts/testing/inventario-docker.ts:92:  if (!Array.isArray(postgres.puertosPublicados) || ![...postgres.puertosPublicados].every(esPuerto) ||
    scripts/testing/inventario-docker.ts:104:    red: red.id, volumen: volumen.id, miembros: [...red.miembros], observadores,
    scripts/testing/inventario-docker.ts:107:    postgresPublicado: postgres.puertosPublicados.length !== 0,
    scripts/testing/transporte-comandos-docker.ts:26:const plantillaContenedor = '{"Id":{{json .Id}},"Proyecto":{{json (index .Config.Labels "com.docker.compose.project")}},"Running":{{json .State.Running}},"NetworkMode":{{json .HostConfig.NetworkMode}},"Networks":{{json .NetworkSettings.Networks}},"Ports":{{json .NetworkSettings.Ports}}}';
    scripts/testing/inspeccion-docker-host.ts:34:  readonly NetworkMode?: unknown;
    scripts/testing/inspeccion-docker-host.ts:57:  contenedor: `{"Id":{{json .Id}},"Proyecto":${plantillaProyectoContenedor},"Running":{{json .State.Running}},"NetworkMode":{{json .HostConfig.NetworkMode}},"Networks":{{json .NetworkSettings.Networks}},"Ports":{{json .NetworkSettings.Ports}}}`,
    scripts/testing/inspeccion-docker-host.ts:109:        perfil.ruta.puerto !== 5432 || perfil.miembros.length === 0 ||
    scripts/testing/inspeccion-docker-host.ts:110:        !perfil.miembros.includes(perfil.contenedor)) return {};
    scripts/testing/inspeccion-docker-host.ts:143:        red.Internal !== true || postgres.NetworkMode === 'host' || supervisor.NetworkMode === 'host' ||
    scripts/testing/inspeccion-docker-host.ts:146:    const miembros = Object.keys(red.Containers);
    scripts/testing/inspeccion-docker-host.ts:147:    const autorizados = new Set(perfil.miembros);
    scripts/testing/inspeccion-docker-host.ts:148:    if (miembros.length !== autorizados.size || miembros.some(miembro => !autorizados.has(miembro)) ||
    scripts/testing/inspeccion-docker-host.ts:149:        !miembros.includes(control) || !miembros.includes(perfil.contenedor)) return {};
    scripts/testing/inspeccion-docker-host.ts:183:        puertosPublicados: [], direccionPostgres: ipPostgres,
    scripts/testing/inspeccion-docker-host.ts:187:        privada: true, compartidaConDesarrollo: false, miembros,
                }
                throw fallo();
              },
            },
          };
        },
        recorrido({ marca, solicitud }) {
          if (!participante || participante.pid !== solicitud.proceso.pid || participante.inicio !== solicitud.proceso.inicio) throw fallo();
          return { marca, hijo: participante, descendientes: [], backends: [] };
        },
        drenaje({ solicitud, sesion }) {
          let evidencia: Promise<boolean> | undefined;
          function confirmar() {
            evidencia ??= pedir('drenar').then(resultado =>
              resultado.confirmado === true && objeto(resultado.proceso) &&
              resultado.proceso.pid === solicitud.proceso.pid && resultado.proceso.inicio === solicitud.proceso.inicio);
            return evidencia;
          }
          const cerrar = async () => await confirmar() ? 'confirmado' as const : 'incierto' as const;
          return {
            supervisorPerdido: perder.signal,
            reloj: {
              programar(plazo, vencer) {
                const reloj = setTimeout(vencer, plazo);
                return () => clearTimeout(reloj);
              },
            },
            bloquearTrabajo: cerrar,
            cerrarListeners: cerrar,
            cerrarPools: cerrar,
            cerrarConexiones: cerrar,
            async cerrarHijo() { return await confirmar() ? solicitud.proceso : undefined; },
            async cerrarArbol() {
              const confirmado = await confirmar();
              return {
                raiz: solicitud.proceso, cobertura: confirmado ? 'completa' : 'incompleta',
                cerrados: confirmado ? [solicitud.proceso] : [], pendientes: confirmado ? [] : [solicitud.proceso],
              };
            },
            async inspeccionarCatalogo() {
              return (await pedir('catalogo')).vacio === true
                ? { visibilidad: 'completa', actividad: 'ninguna', activos: [] }
                : { visibilidad: 'parcial', actividad: 'inesperada', activos: [] };
            },
            sesion: {
              bloqueoPerdido: sesion.perdida,
              async liberarBloqueo() { await sesion.liberarBloqueo(); return 'confirmado'; },
              async cerrar() { await sesion.cerrar(); return 'confirmado'; },
            },
          };
        },
        async abrirSonda({ inventario }) {
          const resultado = await pedir('sonda', { inventario });
          const { observada, catalogo } = resultado;
          if (!objeto(observada) || typeof observada.direccion !== 'string' ||
            typeof observada.puerto !== 'number' || typeof observada.base !== 'string' ||
            observada.soloLectura !== true || !objeto(catalogo) ||
            catalogo.esquemaVerificado !== true || catalogo.catalogoVacio !== true) throw fallo();
          const evidencia = { direccion: observada.direccion, puerto: observada.puerto, base: observada.base, soloLectura: true };
          return {
            async observarSesion() { return evidencia; },
    warning: in the working copy of 'scripts/testing/caso-piloto-catalogo.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/participante-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/transporte-postgres-reservado.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
     docker/testing/piloto-control.Dockerfile           |   1 +
     .../testing/piloto-control.Dockerfile.dockerignore |   5 +
     scripts/testing/caso-piloto-catalogo.ts            |  60 +-------
     scripts/testing/control-piloto-docker.ts           |  38 +++--
     scripts/testing/entrada-piloto-docker.ts           |  40 ++---
     scripts/testing/participante-pedidos.ts            | 166 ++++++++++++++++++---
     scripts/testing/supervisor-piloto-docker.ts        |  35 ++++-
     scripts/testing/transporte-postgres-reservado.ts   |  70 +++++++++
     tests/adopcion-reserva-pedidos.ts                  |  11 +-
     9 files changed, 311 insertions(+), 115 deletions(-)
    ✓ • 149ms

## Activity

    $ Get-Content openspec/changes/reserva-exclusiva-testing/specs/reserva-exclusiva-testing/spec.md -Encoding utf8 | Select-Object -Skip 20 -First 105; rg -n 'verificarPrivilegiosTesting|sinOtros' scripts/testing/sesion-control.ts; rg -n 'guard|publica|front' tests/vitest/reserva-canal-control-piloto.vitest.test.ts
    ### Requirement: Reserva por destino y acreditación anterior a la carga

    El runner SHALL prevalerse de una barrera persistente de admisión por destino canónico y del bloqueo de sesión PostgreSQL para coordinar con los participantes compatibles. La infraestructura MUST acreditar el contexto de cada participante por un canal activo controlado por el runner antes de cargar la aplicación, importar la suite o habilitar su preparación. Los procesos de aplicación MUST usar el destino y modo aprobados, sin recurrir a valores por defecto.

    #### Scenario: CA-3 Arranque sin reserva autorizada

    - **GIVEN** la entrada de un consumidor que exige reserva, sin canal autorizado o con una referencia copiada, señal de entorno o acreditación de otra ejecución
    - **WHEN** el bootstrap intenta acreditar al proceso
    - **THEN** informa el rechazo con salida de error antes de evaluar la suite o la aplicación, construir su pool, preparar datos o iniciar el listener.

    #### Scenario: CA-4 Admisión y reconocimiento de participantes legítimos

    - **GIVEN** un runner con evidencia admitida, marca persistente propia y bloqueo vigente, y un proceso supervisado designado para esa misma ejecución
    - **WHEN** el proceso se presenta por el canal asignado y registra sus recursos
    - **THEN** recibe una acreditación para su destino, modo y capacidades y puede cargar su ruta autorizada en ese orden
    - **AND** otro proceso, canal o capacidad queda denegado sin efecto, aun si conoce el identificador de ejecución.

    #### Scenario: CA-5 Rechazo de otra ejecución independiente

    - **GIVEN** dos invocaciones independientes que apuntan a la misma instancia y base autorizadas, incluso desde copias distintas o mediante alias
    - **WHEN** la segunda intenta admitir su recorrido mientras existe la marca de la primera o el bloqueo compartido ya está ocupado
    - **THEN** la segunda falla sin importar la suite, preparar datos, iniciar el servidor ni modificar la reserva ajena.

    #### Scenario: CA-6 Imports y preparación antes del primer efecto

    - **GIVEN** una suite cuyo grafo de imports estáticos alcanza la app y el pool y un hook que inicializa datos, o un servidor de pruebas con imports equivalentes
    - **WHEN** se observa el arranque por la entrada reservada con la acreditación pendiente, rechazada y aceptada
    - **THEN** la evaluación de módulos, la construcción del pool, la preparación y la escucha solo aparecen en la traza después de la acreditación y de instalar la guarda
    - **AND** una precarga no autorizada se rechaza en la entrada controlada antes de iniciar la suite.

    #### Scenario: CA-7 Modo y selección efectivos

    - **GIVEN** una selección aprobada para `test` y otra delegación histórica con su modo explícito separado
    - **WHEN** la entrada reservada recibe un entorno ausente, otro modo, una selección no autorizada o configuración heredada incompatible
    - **THEN** la entrada deniega el arranque afectado sin cambiar el modo, ampliar la selección, ejecutar hooks ni omitir casos para producir una salida exitosa
    - **AND** la configuración autorizada se conserva al crear sus procesos, sin propagarse al runner aislado ni a las delegaciones no incorporadas.

    ### Requirement: Control de conexiones y operaciones durante el recorrido

    La infraestructura SHALL comprobar la reserva en cada operación de una conexión potencialmente escritora. MUST verificar destino, identidad efectiva y de sesión y privilegios de `base-testing` en el mismo cliente que escribe, incluso tras un préstamo o reconexión. La preparación, las peticiones, la verificación de persistencia y la limpieza propia MUST permanecer dentro del recorrido acreditado.

    #### Scenario: CA-8 Destino, identidad o privilegios incompatibles

    - **GIVEN** un proceso admitido y una conexión candidata que tiene endpoint, base, usuario efectivo, usuario de sesión o privilegios incompatibles, o que no puede acreditar alguno
    - **WHEN** la aplicación, un fixture o la preparación intenta operar con ese cliente
    - **THEN** la guarda rechaza y cierra o descarta la conexión afectada sin despachar SQL de negocio en ella, conserva el diagnóstico y revoca la admisión afectada.

    #### Scenario: CA-9 Continuidad y capacidades del recorrido

    - **GIVEN** un runner activo con app o servidor propio y participantes, pools y clientes explícitamente admitidos
    - **WHEN** se preparan datos autorizados, se hacen peticiones, se verifica persistencia y se limpia con los clientes prestados o nuevos
    - **THEN** se observa la autorización vigente en cada camino de acceso y la verificación del cliente real antes de habilitar su tramo escritor
    - **AND** solicitar reset o seed desde una selección de limpieza individual o usar un cliente no registrado se rechaza antes de la operación, incluso con un token de reset válido.

    #### Scenario: CA-10 Pérdida observable antes de una escritura o limpieza

    - **GIVEN** una reserva activa y una señal de pérdida del canal, bloqueo, destino, privilegios o frontera operativa, o evidencia de actividad inesperada que el adaptador no puede acreditar
    - **WHEN** llega esa señal antes de despachar una nueva operación o un `COMMIT`
    - **THEN** la infraestructura invalida las acreditaciones afectadas y bloquea ese despacho y las limpiezas que necesiten la reserva, incluidas las originadas por una petición o un hook de cierre
    - **AND** permite notificar, contener y cerrar los recursos propios, registra el riesgo y preserva cualquier error anterior.

    #### Scenario: CA-11 Propiedad dudosa, fallo previo y resultado de escritura incierto

    - **GIVEN** un error del caso y un recurso cuya propiedad no está acreditada, o una escritura ya enviada cuyo resultado no se pudo conocer tras perder garantías
    - **WHEN** el recorrido intenta resolver la limpieza y termina
    - **THEN** conserva el recurso dudoso y evita reintentar a ciegas, informa residuos o incertidumbre junto al error original, con salida de error
    - **AND** si el estado del destino requiere recuperación, conserva la barrera persistente aunque PostgreSQL ya no mantenga el bloqueo de sesión
    - **AND** los diagnósticos de ejecución omiten secretos, SQL, trazas y datos de filas.

    ### Requirement: Cierre acreditado y liberación segura

    El runner SHALL supervisar la ejecución desde la primera admisión hasta el cierre de todos sus recursos. MUST bloquear nuevas admisiones si falla la comprobación de cierre, propiedad de la marca o recuperación segura.

    #### Scenario: CA-12 Liberación con confirmación positiva

    - **GIVEN** un recorrido finalizado con propiedad y resultado determinados y con servidor, procesos hijos, pools o clientes registrados
    - **WHEN** el supervisor drena el recorrido y recibe evidencia de cierre de los procesos y sus descendientes, listeners y conexiones, incluidos los backends identificados
    - **THEN** bloquea nuevo trabajo, libera su bloqueo, confirma el cierre de la sesión de control y retira su marca persistente en ese orden
    - **AND** recién entonces otra ejecución puede volver a iniciar la admisión.

    #### Scenario: CA-13 Descendiente o conexión sin cierre acreditado

    - **GIVEN** un intento de cierre cuyo hijo directo terminó, pero un descendiente, listener, pool, backend o sesión de control sigue pendiente o sin evidencia concluyente
    - **WHEN** vence el plazo de cierre, cae el supervisor o el bloqueo de sesión se pierde y se intenta una nueva invocación
    - **THEN** el destino sigue retenido y la nueva invocación se rechaza aunque el bloqueo esté disponible
    - **AND** solo la recuperación autorizada con evidencia de cierre y resolución de residuos o descarte del destino puede levantar la retención. El cierre del hijo, una instantánea vacía o el vencimiento de un plazo no la levantan por sí solos.

    ### Requirement: Verificación de infraestructura aislada

    Las suites aisladas de Vitest SHALL evaluar la infraestructura mediante dobles de sus límites operativos, sin credenciales, sin canal real de reserva y sin acceso a PostgreSQL. MUST conservar el patrón y el orden de guardas de `testing-infrastructure`.

    #### Scenario: CA-14 Vitest sin acceso a PostgreSQL

    - **GIVEN** Vitest con el guard anterior al setup de estado, puertos de control simulados y detectores de acceso por `Pool`, `Client` y apertura de red
    - **WHEN** se evalúan admisión, importación, operación, pérdida y cierre con dobles
    - **THEN** toda conexión observada pertenece a un doble sin red, los detectores registran cero accesos reales y ninguna suite invoca el runner operativo, Docker, PostgreSQL ni un bloqueo real.
    3:import { verificarPrivilegiosTesting, type EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    41:  sinOtrosBackends?(): Promise<boolean>;
    194:    async sinOtrosBackends() {
    222:        await verificarPrivilegiosTesting({
    ✗ (1) • 109ms

## Reasoning

**Adding host authority checks**

## Assistant

El commit RED `da48820` registró dos fallos de selección. La regresión con Node 22 ya pasa sobre `tests/pedidos.test.ts`: ejecuta CA-19 y CA-20 con ambos subcasos, omite el grupo histórico y conserva las filas previas simuladas.

## Activity

    file changes: Completed · 2 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\docs\base-testing.md
    @@ -202 +202,18 @@
     autorizada.
    +
    +### Piloto reservado de pedidos en Ubuntu WSL 2
    +
    +Usá el mismo registro privado del piloto y una constancia de custodia específica
    +para CA-19 y CA-20. La constancia conserva los campos y permisos anteriores,
    +incluye la referencia a la aprobación de A y C y lleva `"seleccion": "CA-19,CA-20"`.
    +
    +```bash
    +node --import tsx scripts/testing/entrada-piloto-docker.ts "$HOME/.config/origen/piloto-autoridad-pedidos.json" "$HOME/.local/state/origen/piloto-reservas" --pedidos-ca19-ca20
    +```
    +
    +El participante inserta el Muffin de chocolate activo mediante la conexión de
    +preparación reservada y retira esa fila por ID y atributos al finalizar. Los
    +helpers REST usan listeners efímeros en `127.0.0.1` dentro del contenedor privado.
    +La confirmación de cierre cubre listeners, pools, procesos y backends de
    +PostgreSQL. Ante incertidumbre, se aplica el procedimiento de recuperación del
    +piloto. La validación operativa de pedidos sigue pendiente.
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\entrada-piloto-docker.ts
    @@ -44,2 +44,3 @@
       let participante: IdentidadProceso | undefined;
    +  let marcaPedidos: MarcaPersistente | undefined;
       const terminado = new Promise<boolean>(resolver => {
    @@ -66,4 +67,7 @@
           if (perder.signal.aborted || finalizando) throw fallo();
    -      if (comprobarAutoridad && tipo !== 'cerrar' && tipo !== 'salir') {
    -        try { await comprobarAutoridad(); } catch { perder.abort(); proceso.stdin.destroy(); throw fallo(); }
    +      if (tipo !== 'cerrar' && tipo !== 'salir') {
    +        try {
    +          await comprobarAutoridad?.();
    +          if (marcaPedidos && await comprobarMarca?.(marcaPedidos) !== true) throw fallo();
    +        } catch { perder.abort(); proceso.stdin.destroy(); throw fallo(); }
           }
    @@ -124,2 +128,6 @@
           if (comprobarMarca && !await comprobarMarca(marca)) throw fallo();
    +      if (solicitud.seleccion[0] === resolverSeleccionPiloto(opcionPedidosDocker).archivo) {
    +        if (!comprobarMarca || !comprobarAutoridad) throw fallo();
    +        marcaPedidos = marca;
    +      }
           const respuesta = await pedir('lanzar', { plan: solicitud, marca });
    @@ -152,3 +160,5 @@
                     if (estado.exitoso === true) return;
    -                throw new Error('Falló la selección autorizada en el participante.');
    +                throw new Error(marcaPedidos
    +                  ? 'Falló la selección CA-19 y CA-20 en el participante.'
    +                  : 'Falló el caso CA-1 de catálogo en el participante.');
                   }
    @@ -392,3 +402,3 @@
           (opcion === opcionPedidosDocker && aprobado.seleccion !== 'CA-19,CA-20') ||
    -      (opcion === undefined && aprobado.seleccion === 'CA-19,CA-20') ||
    +      (opcion === undefined && aprobado.seleccion !== undefined) ||
           !Array.isArray(aprobado.custodios) || aprobado.custodios.length === 0 ||

## Activity

    $ node -e "const s=process.binding('natives')['internal/test_runner/test']; console.log(s.split('\n').map((line,i,all)=>/namePatterns|filteredByName|fullName/.test(line)?i+1+' '+line:'').filter(Boolean).join('\n'))"; rg -n 'Piloto reservado de' docs/base-testing.md
    281   get fullName() {
    490   get fullName() {
    525     this.filteredByName = false;
    558         this.filteredByName = this.willBeFilteredByName();
    559         if (!this.filteredByName) {
    560           for (let t = this.parent; t !== null && t.filteredByName; t = t.parent) {
    561             t.filteredByName = false;
    693     if (this.filteredByName) {
    1464   let fullName = test.name;
    1467     fullName = `${t.name} > ${fullName}`;
    1470   return fullName;
    176:### Piloto reservado de catálogo en Ubuntu WSL 2
    204:### Piloto reservado de pedidos en Ubuntu WSL 2
    ✓ • 91ms

## Activity

    $ node -e "const a=process.binding('natives')['internal/test_runner/test'].split('\n');console.log(a.slice(530,605).join('\n'));console.log(a.slice(682,712).join('\n'))"
          this.config = this.harness.config;
          this.concurrency = 1;
          this.nesting = 0;
          this.only = this.config.only;
          this.reporter = new TestsStream();
          this.runOnlySubtests = this.only;
          this.childNumber = 0;
          this.timeout = kDefaultTimeout;
          this.entryFile = entryFile;
        } else {
          const nesting = parent.parent === null ? parent.nesting :
            parent.nesting + 1;
          const { config, isFilteringByName, isFilteringByOnly } = parent.root.harness;

          this.root = parent.root;
          this.harness = null;
          this.config = config;
          this.concurrency = parent.concurrency;
          this.nesting = nesting;
          this.only = only;
          this.reporter = parent.reporter;
          this.runOnlySubtests = false;
          this.childNumber = parent.subtests.length + 1;
          this.timeout = parent.timeout;
          this.entryFile = parent.entryFile;

          if (isFilteringByName) {
            this.filteredByName = this.willBeFilteredByName();
            if (!this.filteredByName) {
              for (let t = this.parent; t !== null && t.filteredByName; t = t.parent) {
                t.filteredByName = false;
              }
            }
          }

          if (isFilteringByOnly) {
            if (this.only) {
              // If filtering impacts the tests within a suite, then the suite only
              // runs those tests. If filtering does not impact the tests within a
              // suite, then all tests are run.
              this.parent.runOnlySubtests = true;

              if (this.parent === this.root || this.parent.startTime === null) {
                for (let t = this.parent; t !== null && !t.hasOnlyTests; t = t.parent) {
                  t.hasOnlyTests = true;
                }
              }
            } else if (this.only === false) {
              fn = noop;
            }
          } else if (only || this.parent.runOnlySubtests) {
            const warning =
              "'only' and 'runOnly' require the --test-only command-line option.";
            this.diagnostic(warning);
          }
        }

        switch (typeof concurrency) {
          case 'number':
            validateUint32(concurrency, 'options.concurrency', true);
            this.concurrency = concurrency;
            break;

          case 'boolean':
            if (concurrency) {
              this.concurrency = parent === null ?
                MathMax(availableParallelism() - 1, 1) : Infinity;
            } else {
              this.concurrency = 1;
            }
            break;

          default:
            if (concurrency != null)
              throw new ERR_INVALID_ARG_TYPE('options.concurrency', ['boolean', 'number'], concurrency);
          }
        }
      }

      applyFilters() {
        if (this.error) {
          // Never filter out errors.
          return;
        }

        if (this.filteredByName) {
          this.filtered = true;
          return;
        }

        if (this.root.harness.isFilteringByOnly && !this.only && !this.hasOnlyTests) {
          if (this.parent.runOnlySubtests ||
              this.parent.hasOnlyTests ||
              this.only === false) {
            this.filtered = true;
          }
        }
      }

      willBeFilteredByName() {
        const { testNamePatterns, testSkipPatterns } = this.config;

        if (testNamePatterns && !testMatchesPattern(this, testNamePatterns)) {
          return true;
        }
    ✓ • 48ms

## Activity

    $ node -e "const a=process.binding('natives')['internal/test_runner/test'].split('\n');for (const [i,x] of a.entries()) if(x.includes('function testMatchesPattern'))console.log(a.slice(i,i+33).join('\n'))"
    function testMatchesPattern(test, patterns) {
      const matchesByNameOrParent = ArrayPrototypeSome(patterns, (re) =>
        RegExpPrototypeExec(re, test.name) !== null,
      ) || (test.parent && testMatchesPattern(test.parent, patterns));
      if (matchesByNameOrParent) return true;

      const testNameWithAncestors = StringPrototypeTrim(test.getTestNameWithAncestors());

      return ArrayPrototypeSome(patterns, (re) =>
        RegExpPrototypeExec(re, testNameWithAncestors) !== null,
      );
    }

    class TestPlan {
      #waitIndefinitely = false;
      #planPromise = null;
      #timeoutId = null;

      constructor(count, options = kEmptyObject) {
        validateUint32(count, 'count');
        validateObject(options, 'options');
        this.expected = count;
        this.actual = 0;

        const { wait } = options;
        if (typeof wait === 'boolean') {
          this.wait = wait;
          this.#waitIndefinitely = wait;
        } else if (typeof wait === 'number') {
          validateNumber(wait, 'options.wait', 0, TIMEOUT_MAX);
          this.wait = wait;
        } else if (wait !== undefined) {
          throw new ERR_INVALID_ARG_TYPE('options.wait', ['boolean', 'number'], wait);
    ✓ • 68ms

## Reasoning

**Verifying native regression**

**Designing isolated guard tests**

## Reasoning

**Preparing cleanup test fixture**

## Activity

    file changes: Completed · 2 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\entrada-piloto-docker.ts
    @@ -19,3 +19,3 @@
     import {
    -  ejecutarPilotoDocker, seleccionPilotoDocker, resolverSeleccionPiloto, opcionPedidosDocker,
    +  ejecutarPilotoDocker, seleccionPilotoDocker, seleccionPedidosDocker, resolverSeleccionPiloto, opcionPedidosDocker,
       capacidadesSeleccionPiloto, coincideSeleccionPiloto,
    @@ -128,5 +128,7 @@
           if (comprobarMarca && !await comprobarMarca(marca)) throw fallo();
    -      if (solicitud.seleccion[0] === resolverSeleccionPiloto(opcionPedidosDocker).archivo) {
    +      if (coincideSeleccionPiloto(seleccionPedidosDocker, solicitud.seleccion, solicitud.capacidades)) {
             if (!comprobarMarca || !comprobarAutoridad) throw fallo();
             marcaPedidos = marca;
    +      } else if (!coincideSeleccionPiloto(seleccionPilotoDocker, solicitud.seleccion, solicitud.capacidades)) {
    +        throw fallo();
           }
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\fixtures\pedidos-runner.ts
    @@ -2,3 +2,3 @@
     import { Module } from 'node:module';
    -import { Server } from 'node:net';
    +import { Server, Socket } from 'node:net';
     import { ejecutarCasosPedidos } from '../../../scripts/testing/participante-pedidos';
    @@ -17,2 +17,3 @@
     Server.prototype.listen = () => { throw new Error('La regresión de Node no permite sockets.'); };
    +Socket.prototype.connect = () => { throw new Error('La regresión de Node no permite conectarse.'); };


## Activity

    $ Get-Content tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts | Select-Object -Skip 424 -First 44; Get-Content tests/vitest/reserva-canal-control-piloto.vitest.test.ts -TotalCount 165; git status --short --untracked-files=all | Select-String -Pattern '^( M|A |\?\? tests)'
                  eventos.push('autorizar:' + proposito);
                  return perdida.signal.aborted ? 'denegado' : 'vigente';
                },
                invalidar() { perdida.abort('actividad'); },
              },
              retenerBarrera(motivo) { eventos.push('retener:' + motivo); },
              diagnosticar() {},
            },
            async adquirir() {
              if (conexion) fueraDeContrato('Se adquirieron clientes superpuestos');
              conexion = true;
              const cliente = ++siguienteCliente;
              return {
                async identificar() { return { destino, ruta }; },
                async consultarCatalogo(sql, valores) {
                  const respuesta = await query(sql, [...(valores ?? [])], cliente);
                  return { rows: respuesta.rows as import('../../src/testing/aislamiento').EstadoPrivilegiosTesting[] };
                },
                async query<Fila extends import('pg').QueryResultRow>(sql: string, valores: readonly unknown[]) {
                  const respuesta = await query(sql, [...valores], cliente);
                  return { ...respuesta, rows: respuesta.rows as Fila[], command: '', oid: 0, fields: [] };
                },
                liberar() { conexion = false; },
              };
            },
          }, async () => {
            const pool = fijarProveedorReservado();
            if (!pool) fueraDeContrato('El bootstrap no instalÃ³ el proveedor reservado');
            modulos.set('../src/db', { pool, query: pool.query.bind(pool) });
            enviarPeticion = () => pool.query('peticiÃ³n REST simulada');
            registrar(nombre => modulos.get(nombre) ?? fueraDeContrato('ImportaciÃ³n no permitida: ' + nombre), Object.create(null));
            informe = await correr();
          });
          if (informe) return informe;
          if (salida.codigoSalida !== 1) fueraDeContrato('El bootstrap no produjo un recorrido');
          errores.push(new Error('No se pudo acreditar la reserva exclusiva.'));
          return informar();
        },
        cargarValidadores(
          cargarAislamiento: (require: (modulo: string) => object, exports: object) => void,
          cargarArranque: (require: (modulo: string) => object, exports: object) => void,
        ) {
          const aislamiento = Object.create(null);
          cargarAislamiento(nombre => modulosDeValidacion.get(nombre) ??
    import { EventEmitter } from 'node:events';
    import { PassThrough } from 'node:stream';
    import { beforeEach, expect, it, vi } from 'vitest';
    import { servirControlPiloto } from '../../scripts/testing/control-piloto-docker';
    import { conectarCanalControlPiloto } from '../../scripts/testing/entrada-piloto-docker';

    const dobles = vi.hoisted(() => ({
      sonda: vi.fn(), sesion: vi.fn(), fork: vi.fn(), proc: vi.fn(), procesos: vi.fn(), detenerEsbuild: vi.fn(),
    }));
    vi.mock('esbuild', () => ({ stop: dobles.detenerEsbuild }));
    vi.mock('node:child_process', async importar => ({
      ...await importar<typeof import('node:child_process')>(), fork: dobles.fork,
    }));
    vi.mock('node:fs/promises', async importar => ({
      ...await importar<typeof import('node:fs/promises')>(), readFile: dobles.proc, readdir: dobles.procesos,
    }));
    vi.mock('node:process', () => ({ platform: 'linux' }));
    vi.mock('../../scripts/testing/sonda-postgres-preflight', () => ({
      abrirSondaPostgresPreflight: dobles.sonda, crearPuertosPgSondaPreflight: () => ({}),
    }));
    vi.mock('../../scripts/testing/sesion-control', () => ({ conectarSesionControl: dobles.sesion }));
    vi.mock('../../scripts/testing/transporte-postgres-sesion-control', () => ({ crearPuertosPostgresSesionControl: () => ({}) }));

    const destino = { instancia: 'instancia', base: 'origen_test' };
    const ruta = { host: 'db-test', puerto: 5432 };
    const inventario = { destino, ruta, direccionPostgres: '172.28.0.2' };
    const perfil = {
      tipo: 'docker', destino, ruta, daemon: 'daemon', proyecto: 'piloto', contenedor: 'db',
      red: 'red', volumen: 'datos', miembros: ['db', 'control'], observadores: [],
    } as const;
    const entorno = {
      NODE_ENV: 'test', DB_USER: 'origen_test_app', DB_PASSWORD: 'credencial-ficticia',
      DB_NAME: 'origen_test', DB_HOST: 'db-test', DB_PORT: '5432',
    };

    function preparar() {
      const stdin = new PassThrough();
      const stdout = new PassThrough();
      const proceso = Object.assign(new EventEmitter(), { stdin, stdout, stderr: new PassThrough() });
      const servidor = servirControlPiloto(stdin, stdout, entorno);
      void servidor.then(() => {
        stdout.end();
        proceso.emit('close', 0, null);
      }, () => {
        stdout.end();
        proceso.emit('close', 1, null);
      });
      return { proceso, servidor };
    }

    beforeEach(() => { vi.resetAllMocks(); });

    it('CA-8/CA-12: comunica evidencia de sonda cerrada y opera una sola sesiÃ³n y bloqueo por el canal', async () => {
      const c = preparar();
      const sonda = {
        observarSesion: vi.fn(async () => ({ direccion: inventario.direccionPostgres, puerto: 5432, base: destino.base, soloLectura: true })),
        leerCatalogo: vi.fn(async () => ({ esquemaVerificado: true, catalogoVacio: true })),
        cerrar: vi.fn(async () => 'confirmado'),
      };
      const sesion = {
        perdida: new AbortController().signal, validarDestino: vi.fn(async () => true),
        identidadBackend: () => ({ pid: 42, inicio: '2026-01-01T00:00:00Z' }),
        intentarBloqueo: vi.fn(async () => true), verificarBloqueo: vi.fn(async () => undefined),
        liberarBloqueo: vi.fn(async () => undefined), cerrar: vi.fn(async () => undefined),
      };
      dobles.sonda.mockResolvedValueOnce(sonda);
      dobles.sesion.mockResolvedValueOnce(sesion);
      const canal = await conectarCanalControlPiloto(c.proceso);
      const remota = await canal.abrirSonda({ inventario, destino, ruta, direccionPostgres: inventario.direccionPostgres, soloLectura: true });
      expect(sonda.cerrar).toHaveBeenCalledOnce();
      await expect(remota.cerrar()).resolves.toBe('confirmado');
      const control = await canal.conectarControl(perfil, inventario);
      await expect(control.intentarBloqueo([0x454245, 1])).resolves.toBe(true);
      await control.verificarBloqueo();
      await control.liberarBloqueo();
      await control.cerrar();
      expect(dobles.sesion).toHaveBeenCalledOnce();
      expect(sesion.cerrar).toHaveBeenCalledOnce();
      expect(sesion.intentarBloqueo).toHaveBeenCalledExactlyOnceWith([0x454245, 1]);
    });

    it('CA-8/CA-11: rechaza una orden ajena al protocolo antes de abrir conexiones', async () => {
      const c = preparar();
      c.proceso.stdin.write('{"id":1,"tipo":"inicio"}\n{"id":2,"tipo":"query"}\n');
      await expect(c.servidor).rejects.toThrow(/canal del control/);
      expect(dobles.sonda).not.toHaveBeenCalled();
      expect(dobles.sesion).not.toHaveBeenCalled();
    });

    it.each([
      { escenario: 'el auxiliar se cierra', estado: 'sale', confirmado: true },
      { escenario: 'persiste un PID activo', estado: 'S', confirmado: false },
      { escenario: 'solo queda un zombie', estado: 'Z', confirmado: true },
      { escenario: 'el estado es desconocido', estado: '?', confirmado: false },
      { escenario: 'no se puede leer el estado', estado: 'error', confirmado: false },
      { escenario: 'el PID no coincide', estado: 'incompatible', confirmado: false },
      { escenario: 'queda un zombie y otro proceso activo', estado: 'mixto', confirmado: false },
    ])('CA-4/CA-13: verifica el drenaje si $escenario', async ({ confirmado, estado }) => {
      const c = preparar();
      const hijo = Object.assign(new EventEmitter(), {
        pid: 777, connected: true, exitCode: null, signalCode: null,
        send: vi.fn((mensaje: { tipo?: string; autorizado?: boolean }, callback: (error: Error | null) => void) => {
          callback(null);
          if (mensaje.tipo === 'ejecutar') queueMicrotask(() => hijo.emit('message', { id: 1, proposito: 'acreditar' }));
          if (mensaje.autorizado === true) queueMicrotask(() => {
            hijo.connected = false;
            hijo.emit('disconnect');
            hijo.emit('close', 0, null);
          });
        }),
      });
      dobles.fork.mockReturnValue(hijo);
      dobles.proc.mockImplementation(async (ruta: string) => {
        if (ruta === '/proc/777/stat') {
          return `777 (node) S ${'0 '.repeat(18)}9876 0`;
        }
        if (ruta === '/proc/888/stat') {
          if (estado === 'error') throw new Error('Lectura no confirmada');
          const pid = estado === 'incompatible' ? 999 : 888;
          const actual = estado === 'mixto' ? 'Z' :
            estado === 'sale' || estado === 'incompatible' ? 'S' : estado;
          return `${pid} (esbuild) ${actual} ${'0 '.repeat(18)}9877 0`;
        }
        if (ruta === '/proc/889/stat' && estado === 'mixto') {
          return `889 (node) S ${'0 '.repeat(18)}9878 0`;
        }
        throw new Error('PID desconocido');
      });
      dobles.procesos.mockResolvedValue([
        String(process.pid), '888', 'sys',
        ...(estado === 'mixto' ? ['889'] : []),
      ]);
      dobles.detenerEsbuild.mockImplementation(async () => {
        if (estado === 'sale') dobles.procesos
          .mockResolvedValueOnce([String(process.pid), '888', 'sys'])
          .mockResolvedValue([String(process.pid), 'sys']);
      });
      const destinoPiloto = { ...inventario, proyecto: 'ejecucion' };
      dobles.sonda.mockResolvedValue({
        observarSesion: async () => ({ direccion: inventario.direccionPostgres, puerto: 5432, base: destino.base, soloLectura: true }),
        leerCatalogo: async () => ({ esquemaVerificado: true, catalogoVacio: true }),
        cerrar: async () => 'confirmado',
      });
      let bloqueo = false;
      dobles.sesion.mockResolvedValue({
        perdida: new AbortController().signal, validarDestino: async () => true,
        identidadBackend: () => ({ pid: 42, inicio: 'inicio' }),
        async intentarBloqueo() { bloqueo = true; return true; },
        async verificarBloqueo() { if (!bloqueo) throw new Error('Sin bloqueo'); },
        async liberarBloqueo() { bloqueo = false; },
        sinOtrosBackends: async () => true, cerrar: async () => undefined,
      });
      const canal = await conectarCanalControlPiloto(c.proceso);
      try {
        await canal.abrirSonda({ inventario: destinoPiloto, destino, ruta, direccionPostgres: inventario.direccionPostgres, soloLectura: true });
        const sesion = await canal.conectarControl(perfil, destinoPiloto);
        expect(dobles.fork).not.toHaveBeenCalled();
        await sesion.intentarBloqueo([0x454245, 1]);
        const marca = { destino, ejecucion: 'ejecucion', revision: 'revision' };
        const plan = { ejecucion: marca.ejecucion, destino, modo: 'test', capacidades: ['leer'],
          seleccion: ['tests/integration/catalogo-variedades.integration.test.ts'] } as const;
        const asignado = await canal.participante({ marca, sesion, solicitud: plan });
        expect(asignado.proceso).toEqual({ pid: 777, inicio: '9876' });
        await asignado.efectos.cargarSuite(plan.seleccion);
        const recorrido = canal.drenaje({ marca, sesion, solicitud: { ...plan, proceso: asignado.proceso } });

     M docker/testing/piloto-control.Dockerfile
     M docker/testing/piloto-control.Dockerfile.dockerignore
     M docs/base-testing.md
     M scripts/testing/caso-piloto-catalogo.ts
     M scripts/testing/control-piloto-docker.ts
     M scripts/testing/entrada-piloto-docker.ts
     M scripts/testing/participante-pedidos.ts
     M scripts/testing/supervisor-piloto-docker.ts
     M scripts/testing/transporte-postgres-reservado.ts
     M tests/adopcion-reserva-pedidos.ts
    ?? tests/vitest/fixtures/pedidos-runner.ts
    ?? tests/vitest/reserva-pedidos-node.vitest.test.ts


    ✓ • 185ms

## Activity

    file changes: Completed · 1 changes
    Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\reserva-preparacion-pedidos.vitest.test.ts
    import { expect, it, vi } from 'vitest';
    import { acreditarParticipante, type SolicitudParticipante } from '../../scripts/testing/bootstrap-reserva';
    import { ejecutarParticipantePedidos } from '../../scripts/testing/participante-pedidos';
    import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';

    const puertosPrueba = vi.hoisted(() => ({ crear: vi.fn(), instalar: vi.fn() }));
    vi.mock('../../src/testing/proveedor-conexiones-reservadas', () => ({
      crearPoolReservado: puertosPrueba.crear,
      instalarProveedorReservado: puertosPrueba.instalar,
    }));

    function preparar() {
      const control = new AbortController();
      const solicitud = {
        ejecucion: 'pedidos-reservados', modo: 'test', proceso: { pid: 19, inicio: '20' },
        destino: { instancia: 'piloto', base: 'origen_test' },
        seleccion: ['tests/pedidos.test.ts'], capacidades: ['leer', 'preparar', 'escuchar'],
      } as const satisfies SolicitudParticipante;
      const entrada = { solicitud, entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' } };
      const canal = {
        etiqueta: 'canal-propio',
        desconexion: control.signal,
        async solicitar(presentada: SolicitudParticipante) {
          return acreditarParticipante({
            marcaPropia: true, bloqueoVigente: true, asignado: { ...solicitud, canal },
          }, canal, presentada, { estado: () => 'activo', registrar() {} });
        },
      };
      const instalacion: Omit<InstalacionProveedorReservado, 'proposito'> = {
        contexto: {
          ejecucion: solicitud.ejecucion, participante: '19', destino: solicitud.destino,
          ruta: { host: 'db-test', puerto: 5432 }, usuario: 'origen_test_app',
          capacidades: ['peticion', 'preparacion', 'persistencia', 'limpieza'],
        },
        acreditarParticipante: async () => !control.signal.aborted,
        puertos: {
          sesion: { perdida: control.signal, invalidar: () => control.abort(), comprobar: async () => 'vigente' },
          diagnosticar() {}, retenerBarrera() { control.abort(); },
        },
        async adquirir() { throw new Error('La regresión no abre conexiones.'); },
      };
      const alta = vi.fn(async () => ({ rowCount: 1, rows: [{ id: 42 }] }));
      const baja = vi.fn(async () => ({ rowCount: 1, rows: [{ id: 42 }] }));
      const end = vi.fn(async () => undefined);
      puertosPrueba.crear.mockImplementation(({ proposito }) => ({
        query: proposito === 'preparacion' ? alta : baja, end,
      }));
      return { entrada, canal, instalacion, control, alta, baja, end };
    }

    it('CA-AD-2: prepara solo el Muffin y retira la fila acreditada si no se autoriza escuchar', async () => {
      const f = preparar();
      const autorizarEscucha = vi.fn(async () => false);
      await expect(ejecutarParticipantePedidos(f.entrada, f.canal, f.instalacion, autorizarEscucha))
        .rejects.toThrow(/ejecución reservada/);
      expect(f.alta).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^INSERT INTO public\.productos/),
        ['Muffin de chocolate', 'pasteleria', true, 2500]);
      expect(f.alta).toHaveBeenCalledBefore(autorizarEscucha);
      expect(f.baja).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('WHERE id = $1 AND nombre = $2'),
        [42, 'Muffin de chocolate', 'pasteleria', true, 2500]);
      expect(f.end).toHaveBeenCalledTimes(3);
    });

    it('CA-AD-3: si se pierde la reserva tras preparar, bloquea la escucha y el borrado', async () => {
      const f = preparar();
      f.alta.mockImplementationOnce(async () => {
        f.control.abort();
        return { rowCount: 1, rows: [{ id: 42 }] };
      });
      const autorizarEscucha = vi.fn();
      await expect(ejecutarParticipantePedidos(f.entrada, f.canal, f.instalacion, autorizarEscucha)).rejects.toThrow();
      expect(autorizarEscucha).not.toHaveBeenCalled();
      expect(f.baja).not.toHaveBeenCalled();
      expect(f.end).toHaveBeenCalledTimes(3);
    });

## Activity

    $ node node_modules/vitest/vitest.mjs run tests/vitest/reserva-preparacion-pedidos.vitest.test.ts tests/vitest/reserva-pedidos-node.vitest.test.ts tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts tests/vitest/reserva-canal-control-piloto.vitest.test.ts tests/vitest/reserva-imagenes-piloto-docker.vitest.test.ts tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts tests/vitest/reserva-caso-piloto-catalogo.vitest.test.ts tests/vitest/reserva-transporte-postgres.vitest.test.ts tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4


     Test Files  10 passed (10)
          Tests  142 passed (142)
       Start at  21:41:30
       Duration  3.52s (tests 63%, import 20%, transform 10%, setup 6%, worker 1%)

    ✓ • 4.26s

## Activity

    $ npm.cmd run typecheck
    npm notice run cafeteria-origen@1.0.0 typecheck
    npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
    ✓ • 12.11s

## Activity

    $ Get-Content src/inicializar.ts | Select-Object -Last 25; git diff --check; git log -3 --oneline; git diff --numstat
           ON CONFLICT (username) DO NOTHING`,
          [usuario.username, passwordHash, usuario.rol, usuario.nombre]
        );
      }

      // --- CatÃ¡logo -------------------------------------------------------------
      for (const producto of CATALOGO) {
        await db.query(
          `INSERT INTO productos
             (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (nombre) DO NOTHING`,
          [
            producto.nombre,
            producto.tipo,
            producto.variedad,
            producto.tamano,
            producto.gramos,
            producto.precio_base,
            producto.precio_por_gramo,
            producto.descripcion,
          ]
        );
      }
    }
    warning: in the working copy of 'scripts/testing/caso-piloto-catalogo.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/participante-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/transporte-postgres-reservado.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    da48820 test: cubrir selección operativa de pedidos (rojo)
    9d0a605 docs: registrar evidencias TDD de adopcion reservada de pedidos
    a0a733a feat: conectar transporte y participante reservado de pedidos (verde)
    warning: in the working copy of 'scripts/testing/caso-piloto-catalogo.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/participante-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/transporte-postgres-reservado.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    1    0    docker/testing/piloto-control.Dockerfile
    5    0    docker/testing/piloto-control.Dockerfile.dockerignore
    17    0    docs/base-testing.md
    5    55    scripts/testing/caso-piloto-catalogo.ts
    25    13    scripts/testing/control-piloto-docker.ts
    37    19    scripts/testing/entrada-piloto-docker.ts
    142    24    scripts/testing/participante-pedidos.ts
    32    3    scripts/testing/supervisor-piloto-docker.ts
    70    0    scripts/testing/transporte-postgres-reservado.ts
    8    3    tests/adopcion-reserva-pedidos.ts
    ✓ • 203ms

## Reasoning

**Confirming modified file count**

## Reasoning

**Reviewing control verification**

## Activity

    file changes: Completed · 2 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\participante-pedidos.ts
    @@ -4,3 +4,3 @@
     import { Server } from 'node:http';
    -import { crearPoolReservado, type InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    +import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
     import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
    @@ -109,3 +109,4 @@
         const reserva = obtenerReservaPedidos();
    -    const preparacion = crearPoolReservado({ ...instalacion, proposito: 'preparacion' });
    +    const { preparacion } = reserva;
    +    if (!preparacion) throw new Error('Falta la conexión de preparación autorizada.');
         const errores: unknown[] = [];
    @@ -139,5 +140,3 @@
         }
    -    for (const pool of [poolPeticion, preparacion]) {
    -      try { await pool?.end(); } catch (error) { errores.push(error); }
    -    }
    +    try { await poolPeticion?.end(); } catch (error) { errores.push(error); }
         if (errores.length) throw new AggregateError(errores, 'Falló la ejecución reservada o la limpieza de pedidos.');
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\adopcion-reserva-pedidos.ts
    @@ -7,2 +7,3 @@
       verificar(): Promise<void>;
    +  preparacion?: ReturnType<typeof crearPoolReservado>;
       persistencia: ReturnType<typeof crearPoolReservado>;
    @@ -72,2 +73,3 @@
             verificar,
    +        preparacion: operativo ? crearPoolReservado({ ...base, proposito: 'preparacion' }) : undefined,
             persistencia: crearPoolReservado({ ...base, proposito: 'persistencia' }),
    @@ -86,4 +88,4 @@
         actual = undefined;
    -    for (const pool of [recorrido.persistencia, recorrido.limpieza]) {
    -      try { await pool.end(); }
    +    for (const pool of [recorrido.preparacion, recorrido.persistencia, recorrido.limpieza]) {
    +      try { await pool?.end(); }
           catch (error) {

## Activity

    $ git diff --check 9d0a605; git status --short --untracked-files=no
    warning: in the working copy of 'scripts/testing/caso-piloto-catalogo.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/participante-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/transporte-postgres-reservado.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
     M docker/testing/piloto-control.Dockerfile
     M docker/testing/piloto-control.Dockerfile.dockerignore
     M docs/base-testing.md
     M scripts/testing/caso-piloto-catalogo.ts
     M scripts/testing/control-piloto-docker.ts
     M scripts/testing/entrada-piloto-docker.ts
     M scripts/testing/participante-pedidos.ts
     M scripts/testing/supervisor-piloto-docker.ts
     M scripts/testing/transporte-postgres-reservado.ts
     M tests/adopcion-reserva-pedidos.ts
    ✓ • 179ms

## Activity

    $ node node_modules/vitest/vitest.mjs run tests/vitest/reserva-preparacion-pedidos.vitest.test.ts tests/vitest/reserva-pedidos-node.vitest.test.ts tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts tests/vitest/reserva-canal-control-piloto.vitest.test.ts tests/vitest/reserva-imagenes-piloto-docker.vitest.test.ts tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts tests/vitest/reserva-caso-piloto-catalogo.vitest.test.ts tests/vitest/reserva-transporte-postgres.vitest.test.ts tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4


     Test Files  10 passed (10)
          Tests  142 passed (142)
       Start at  21:42:25
       Duration  3.37s (tests 65%, import 23%, transform 8%, setup 3%, worker 1%)

    ✓ • 4.15s

## Activity

    $ npm.cmd run typecheck
    npm notice run cafeteria-origen@1.0.0 typecheck
    npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
    ✓ • 12.07s

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\scripts\testing\control-piloto-docker.ts
    @@ -9,3 +9,5 @@
     import { acreditarParticipante, type IdentidadProceso, type SolicitudParticipante } from './bootstrap-reserva';
    -import { coincideSeleccionPiloto, seleccionPedidosDocker, seleccionPilotoDocker } from './supervisor-piloto-docker';
    +import {
    +  capacidadesSeleccionPiloto, coincideSeleccionPiloto, seleccionPedidosDocker, seleccionPilotoDocker,
    +} from './supervisor-piloto-docker';
     import { conectarSesionControl, type SesionControlVerificable } from './sesion-control';
    @@ -211,6 +213,6 @@
                 mensaje.plan.destino.instancia !== inventarioAcreditado.destino.instancia ||
    -            mensaje.plan.destino.base !== inventarioAcreditado.destino.base ||
    -            !Array.isArray(mensaje.plan.seleccion) || !Array.isArray(mensaje.plan.capacidades)) throw fallo();
    +            mensaje.plan.destino.base !== inventarioAcreditado.destino.base) throw fallo();
             const pedidos = coincideSeleccionPiloto(seleccionPedidosDocker, mensaje.plan.seleccion, mensaje.plan.capacidades);
             if (!pedidos && !coincideSeleccionPiloto(seleccionPilotoDocker, mensaje.plan.seleccion, mensaje.plan.capacidades)) throw fallo();
    +        const seleccion = pedidos ? seleccionPedidosDocker : seleccionPilotoDocker;
             await sesion.verificarBloqueo();
    @@ -243,3 +245,3 @@
               ejecucion: mensaje.plan.ejecucion, destino: inventarioAcreditado.destino, modo: 'test',
    -          proceso: identidad, seleccion: [...mensaje.plan.seleccion], capacidades: [...mensaje.plan.capacidades],
    +          proceso: identidad, seleccion: [seleccion.archivo], capacidades: capacidadesSeleccionPiloto(seleccion),
             };

## Activity

    $ git diff --check 9d0a605; git diff --name-only --cached
    warning: in the working copy of 'scripts/testing/caso-piloto-catalogo.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/participante-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/transporte-postgres-reservado.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    ✓ • 161ms

## Activity

    $ node node_modules/vitest/vitest.mjs run tests/vitest/reserva-canal-control-piloto.vitest.test.ts tests/vitest/reserva-supervisor-piloto-docker.vitest.test.ts

     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4


     Test Files  2 passed (2)
          Tests  25 passed (25)
       Start at  21:42:56
       Duration  3.07s (tests 90%, transform 5%, import 2%, setup 2%, worker 1%)

    ✓ • 3.80s

## Activity

    $ npm.cmd run typecheck
    npm notice run cafeteria-origen@1.0.0 typecheck
    npm notice run tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json
    ✓ • 11.18s

## Activity

    $ git add -- docker/testing/piloto-control.Dockerfile docker/testing/piloto-control.Dockerfile.dockerignore docs/base-testing.md scripts/testing/caso-piloto-catalogo.ts scripts/testing/control-piloto-docker.ts scripts/testing/entrada-piloto-docker.ts scripts/testing/participante-pedidos.ts scripts/testing/supervisor-piloto-docker.ts scripts/testing/transporte-postgres-reservado.ts tests/adopcion-reserva-pedidos.ts tests/vitest/fixtures/pedidos-runner.ts tests/vitest/reserva-pedidos-node.vitest.test.ts tests/vitest/reserva-preparacion-pedidos.vitest.test.ts
        if ($LASTEXITCODE -eq 0) { git diff --cached --check }
        if ($LASTEXITCODE -eq 0) { git commit -m 'feat: habilitar piloto reservado de CA-19 y CA-20 (verde)' -m 'GREEN: 142 regresiones aisladas, selección real con Node 22, typecheck y diff check. Validación operativa WSL 2 pendiente.' }
    warning: in the working copy of 'scripts/testing/caso-piloto-catalogo.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/participante-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'scripts/testing/transporte-postgres-reservado.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/adopcion-reserva-pedidos.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/vitest/fixtures/pedidos-runner.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/vitest/reserva-pedidos-node.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/vitest/reserva-preparacion-pedidos.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
    [feat/correccion-limpieza-pedidos-test-impl 624ad21] feat: habilitar piloto reservado de CA-19 y CA-20 (verde)
     13 files changed, 544 insertions(+), 119 deletions(-)
     create mode 100644 tests/vitest/fixtures/pedidos-runner.ts
     create mode 100644 tests/vitest/reserva-pedidos-node.vitest.test.ts
     create mode 100644 tests/vitest/reserva-preparacion-pedidos.vitest.test.ts
    ✓ • 628ms

## Activity

    $ git diff --check 9d0a605 HEAD; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; git status --short --untracked-files=no; git diff --name-only 9d0a605 HEAD
    docker/testing/piloto-control.Dockerfile
    docker/testing/piloto-control.Dockerfile.dockerignore
    docs/base-testing.md
    scripts/testing/caso-piloto-catalogo.ts
    scripts/testing/control-piloto-docker.ts
    scripts/testing/entrada-piloto-docker.ts
    scripts/testing/participante-pedidos.ts
    scripts/testing/supervisor-piloto-docker.ts
    scripts/testing/transporte-postgres-reservado.ts
    tests/adopcion-reserva-pedidos.ts
    tests/vitest/fixtures/pedidos-runner.ts
    tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts
    tests/vitest/reserva-pedidos-node.vitest.test.ts
    tests/vitest/reserva-preparacion-pedidos.vitest.test.ts
    ✓ • 99ms

## Assistant

La conexión operativa de CA-19 y CA-20 quedó en `624ad21`. Reutiliza el supervisor, el controlador y el transporte del piloto. La selección de pedidos exige una constancia propia y conserva el recorrido de catálogo.

- **RED `da48820`.** Dos fallos reproducidos antes de implementar la selección.
- **GREEN `624ad21`.** Pasaron 142 regresiones aisladas, `typecheck` y `git diff --check`. Node 22 ejecutó CA-19 y ambos subcasos de CA-20 sobre la suite original con E/S simulada. Omitió los cinco casos históricos y sus hooks, y conservó las filas ajenas simuladas.

La preparación inserta únicamente el Muffin de chocolate activo, de tipo `pasteleria` y precio 2500. Usa la conexión reservada de preparación y retira la fila por ID y atributos acreditados. El participante restringe Supertest a puertos efímeros en `127.0.0.1` dentro del contenedor y exige evidencia de cierre. Si se pierde la acreditación, el recorrido falla y el supervisor conserva la barrera.

**Comando autorizado en WSL 2**

```bash
node --import tsx scripts/testing/entrada-piloto-docker.ts \
  "$HOME/.config/origen/piloto-autoridad-pedidos.json" \
  "$HOME/.local/state/origen/piloto-reservas" \
  --pedidos-ca19-ca20
```

La constancia debe incluir `"seleccion": "CA-19,CA-20"` y la referencia a la aprobación de A y C, con los permisos de custodia del piloto. El comando quedó documentado en [base-testing.md](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/docs/base-testing.md:204>).

**Archivos modificados.** `scripts/testing/` (`entrada-piloto-docker.ts`, `control-piloto-docker.ts`, `supervisor-piloto-docker.ts`, `participante-pedidos.ts`, `caso-piloto-catalogo.ts`, `transporte-postgres-reservado.ts`), `tests/adopcion-reserva-pedidos.ts`, las regresiones de entrada, preparación y Node con su fixture, los dos archivos de imagen de control y `docs/base-testing.md`.

**Pendiente operativo.** Validar en el perfil autorizado de WSL 2 la custodia efectiva y el ciclo completo, incluido el cierre de listeners, pools, procesos y conexiones PostgreSQL. En esta computadora solo se ejecutaron verificaciones aisladas.
