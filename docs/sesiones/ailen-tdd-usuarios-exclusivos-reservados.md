# Codex conversation

## User

Trabajamos como integrante E de Cafetería Origen.

Rama actual: feat/infra-reserva-compartida-impl.

Objetivo prioritario: implementar la compatibilidad de
conUsuarioExclusivo con las conexiones reservadas, para
reutilizar posteriormente el contrato en los consumidores
de migración funcional TP4 y seguridad del integrante C.

ALCANCE APROBADO

Revisa AGENTS.md y las especificaciones vigentes:
- adopcion-reserva-migracion-funcional-tp4.
- fixtures-usuario-uuid-externo.
- reserva-exclusiva-testing.
- base-testing.

La adopción funcional fue aprobada mediante PR #197.

Fabricio confirmó expresamente el acuerdo técnico de las
tareas 1.2 y 1.4 respecto de sus consumidores:

- Mantener conUsuarioExclusivo(rol, caso, opciones?).
- Preservar el soporte de { uuid }.
- Mantener propiedad, aislamiento y limpieza.
- Utilizar la acreditación efectiva del proveedor reservado.
- No fabricar metadatos ni eliminar guardas históricas.
- Alta mediante propósito autorizado de preparación.
- Baja mediante propósito autorizado de limpieza.
- Retener la barrera cuando exista incertidumbre.
- C adaptará sus propios hooks, agentes y CSRF.

Esta conformidad no amplía las selecciones autorizadas
ni permite ejecutar suites reales de seguridad.

PRIMERA ETAPA: EXCLUSIVAMENTE USUARIOS

Limita esta sesión RED a la parte de usuarios exclusivos
de las tareas 3.1 y 3.2 y del criterio CA-AM-3.

Revisa:
- tests/usuario-exclusivo.ts.
- src/db.ts.
- src/testing/operaciones-reserva.ts.
- src/testing/proveedor-conexiones-reservadas.ts.
- tests/vitest/usuario-exclusivo.vitest.test.ts.
- tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts.
- Regresiones pertinentes del proveedor y las guardas.

Identifica el mecanismo mínimo para reutilizar las
conexiones efectivamente acreditadas sin depender de
pool.options ni de atributos de cliente inexistentes
en la fachada reservada.

Preserva el comportamiento histórico y su interfaz.

No introduzcas un fallback histórico cuando exista una
reserva inválida, revocada o incompatible.

REGRESIONES RED

Agrega únicamente las regresiones necesarias para cubrir:

1. Compatibilidad del auxiliar real con el proveedor
   reservado real, utilizando puertos de E/S simulados.

2. Conservación del UUID externo exacto y de la propiedad
   por ID, username y hash.

3. Uso de conexiones y propósitos acreditados durante
   preparación y limpieza.

4. Rechazo previo a escrituras ante acreditación inválida,
   destino incompatible o capacidad insuficiente.

5. Pérdida de vigencia entre alta y limpieza, impidiendo
   escrituras posteriores no autorizadas.

6. Propiedad dudosa o escritura incierta, preservando
   las filas afectadas y reteniendo la barrera cuando
   corresponda.

7. Conservación del error original y del error de limpieza.

Reutiliza las pruebas existentes para evitar duplicaciones.
Si alguna garantía ya está suficientemente acreditada
por el mecanismo real existente, no dupliques su cobertura.

No traslades automáticamente la recuperación histórica
de altas sin respuesta al modo reservado cuando ello
contradiga las garantías de la reserva.

No utilices dobles que confirmen siempre la acreditación.
Simula únicamente los puertos externos necesarios.

Obtén RED auténtico por comportamiento observado, no por
imports inexistentes, errores de compilación, aserciones
artificiales ni fallos deliberadamente introducidos.

Si necesitas modificar un contrato no contemplado en
la especificación aprobada, detén esa parte y explica
la decisión pendiente.

RESTRICCIONES

- No implementar GREEN todavía.
- No modificar las suites de Fabricio.
- No implementar sesiones ni transporte HTTP todavía.
- No ampliar admisión de selecciones.
- No modificar runners, package.json ni descubrimiento.
- No modificar SDL, resolvers ni comportamiento productivo.
- No repetir la implementación de CA-19 y CA-20.
- No recuperar ni modificar el stash de migración funcional.
- No ejecutar PostgreSQL, Docker, red ni aplicación real.
- No ejecutar baterías generales.
- No utilizar reset, seed ni inicializaciones globales.
- No imprimir .env, credenciales ni secretos.
- No hacer commits ni marcar tareas OpenSpec.

VALIDACIÓN

Comprueba previamente que las regresiones focalizadas
pueden ejecutarse sin efectos externos.

Ejecuta únicamente las regresiones nuevas y las
regresiones históricas directamente afectadas.

Mantén el aislamiento de variables de entorno,
envFile: false y los mecanismos de bloqueo de red.

Informa:
- Archivos creados o modificados.
- Mecanismos existentes reutilizados.
- Correspondencia con los criterios aprobados.
- Comandos ejecutados y códigos de salida.
- Cantidad exacta de pruebas aprobadas y fallidas.
- Motivo auténtico de cada grupo de fallos RED.
- Propuesta mínima de GREEN.
- Decisiones o dependencias todavía pendientes.

Detente después de obtener y documentar RED para
permitir la revisión humana antes del commit.

## Assistant

Voy a usar las habilidades `openspec` y `openspec-apply-change` para revisar el alcance aprobado y limitar los cambios a las regresiones RED de usuarios exclusivos. Antes de ejecutar pruebas, voy a verificar el aislamiento del entorno.

## Activity

    $ Get-Content -LiteralPath '.agents/skills/openspec/SKILL.md','.agents/skills/openspec-apply-change/SKILL.md'
    ---
    name: openspec
    description: The starting point for anything OpenSpec. Use for any edit to openspec/config.yaml, even a single rule. Use when the user asks for OpenSpec work without naming a skill, is unsure how to do something in OpenSpec, asks where a change stands or what to do next, or asks for several OpenSpec steps at once. Also use when the user says "openspec" and no more specific OpenSpec skill fits.
    allowed-tools: Bash(openspec:*)
    license: MIT
    compatibility: Requires openspec CLI.
    metadata:
      author: openspec
      version: "1.0"
      references: "0d38a532e6f8"
    ---
    
    OpenSpec helps people and coding agents agree on what software should do, and keeps that agreement true as the code changes. Each change is planned as an update to the specs, reviewed before code is written, and merged into them once it is built.
    
    Use the reference or workflow skill that matches the request.
    
    **How OpenSpec fits together**
    
    - `openspec/specs/` says how the system behaves today.
    - `openspec/changes/<name>/` holds one planned change: its proposal, spec updates, design and tasks.
    - A change usually goes: explore (optional), propose, apply, verify (optional), archive. Archiving updates the specs and moves the change to `openspec/changes/archive/`.
    
    **Project check:** General help, setup, and troubleshooting (`references/answers.md`) do not require a project root. For project-specific requests, check the root before answering, deciding whether OpenSpec applies, or choosing a workflow: run `openspec list --json` (with `--store <id>` when a store is selected). Read the JSON even if the command exits non-zero.
    
    If an OpenSpec JSON error has `recovery: agent`, follow its `fix`, tell the user what you did, and retry the failed command. If recovery fails or requires permissions you don't have, stop and report the error. If `recovery: user`, stop and show the user the error and its fix.
    
    If `root` is an object, continue. If `"root": null`, check the status before assuming the project is uninitialized. Commands such as `openspec new change` can create a root as a side effect.
    
    If `"root": null` and a `status` error message starts with `Declared in` or `Invalid store declaration in` and names this project's `openspec/config.yaml` (or `config.yml`), the project uses OpenSpec but its declared store cannot be resolved. Stop and show the user that error's `message` and `fix`. Do not follow the branches below.
    
    Otherwise, with no root, what happens next depends on how this workflow was reached:
    
    - **Auto-selected**: you chose this workflow yourself, without the user naming OpenSpec, naming this skill, or invoking this skill by name. Stop using OpenSpec and answer the request normally, as you would with no OpenSpec installed. Do not ask them to set anything up and do not mention OpenSpec setup.
    - **Explicit OpenSpec request**: the user named OpenSpec, named this skill, or invoked this skill by name. Stop and ask how to proceed: set this project up (`openspec init`), target a store they already have (`--store <id>`), or continue without OpenSpec for this request. Wait for their answer.
    
    In both branches, never create the root as a side effect: do not run `openspec init` until the user asks for it, do not hand-create `openspec/` files, and do not let a command create it.
    
    **Read the matching reference**
    
    - Status or next steps â†’ `references/where-things-stand.md`
    - Writing or editing project guidance in `openspec/config.yaml` or `config.yml` â†’ `references/project-config.md`
    - General help, setup, lifecycle actions or troubleshooting â†’ `references/answers.md`
    
    **Pick the skill**
    
    When the user asks for work, find the row that matches, then use that skill and follow its steps.
    
    | The user wants to | Use |
    |---|---|
    | think an idea or problem through before deciding what to build | `openspec-explore` |
    | describe what to build and get the whole plan: proposal, specs, design, tasks | `openspec-propose` |
    | start a change and write its plan one artifact at a time | `openspec-new-change` |
    | write the next artifact of a change | `openspec-continue-change` |
    | write every remaining artifact of a change at once | `openspec-ff-change` |
    | revise the plan of an existing change | `openspec-update-change` |
    | implement the tasks of a change | `openspec-apply-change` |
    | check the code against a change before archiving it | `openspec-verify-change` |
    | update the main specs from a change and keep the change open | `openspec-sync-specs` |
    | finish a change and archive it | `openspec-archive-change` |
    | archive several finished changes at once | `openspec-bulk-archive-change` |
    | take a guided first run through OpenSpec | `openspec-onboard` |
    
    - If the request could mean more than one row, ask which, naming the choices.
    - If the required skill is unavailable, stop at that step and tell the user which skill to add using `openspec config profile`, then `openspec update`. Do not substitute another workflow unless the user explicitly requests an alternative.
    
    **Several steps at once**
    
    For requests with several steps, such as "implement this change, then archive it", run them in order, one skill at a time. Follow each skill's instructions and finish it before starting the next. Stop if a skill needs user input or is unavailable, and explain what remains. If you know a later skill is unavailable, mention it before starting.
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
    ✓ • 108ms

## Activity

    $ git status --short --branch
        rg --files -g AGENTS.md -g decisiones.md -g '*vitest*' -g '*reserva*' -g '*usuario-exclusivo*' -g '*base-testing*' -g '!package-lock.json'
    ## feat/infra-reserva-compartida-impl...origin/dev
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
    vitest.config.ts
    tsconfig.vitest.json
    tests\vitest\usuario-exclusivo.vitest.test.ts
    tests\vitest\usuario-exclusivo-uuid-externo.vitest.test.ts
    tests\vitest\transporte-postgres-sesion-control.vitest.test.ts
    tests\vitest\transporte-documentos-frontend.vitest.test.ts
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
    tests\vitest\reserva-preparacion-pedidos.vitest.test.ts
    tests\vitest\reserva-preflight-piloto-docker.vitest.test.ts
    tests\vitest\reserva-pg-guard.vitest.test.ts
    tests\vitest\reserva-perfil-piloto-docker.vitest.test.ts
    tests\vitest\reserva-pedidos-node.vitest.test.ts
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
    tests\vitest\graphql-codegen.vitest.test.ts
    tests\vitest\frontend-sesion.dom.vitest.test.ts
    tests\vitest\frontend-sesion-roles.dom.vitest.test.ts
    tests\vitest\frontend-sesion-reporte-variedad.dom.vitest.test.ts
    tests\vitest\frontend-sesion-regresiones.dom.vitest.test.ts
    tests\vitest\frontend-sesion-inicio.dom.vitest.test.ts
    tests\vitest\frontend-sesion-concurrencia.dom.vitest.test.ts
    tests\vitest\frontend-sesion-cierre.dom.vitest.test.ts
    tests\vitest\frontend-sesion-borrador-reverificacion.dom.vitest.test.ts
    tests\vitest\frontend-sesion-borrador-reintento.dom.vitest.test.ts
    tests\vitest\frontend-resenas-formulario.dom.vitest.test.ts
    tests\vitest\frontend-resenas-consulta.dom.vitest.test.ts
    tests\vitest\frontend-catalogo-recuperacion.dom.vitest.test.ts
    tests\vitest\frontend-catalogo-presentacion.dom.vitest.test.ts
    tests\vitest\frontend-catalogo-interacciones.dom.vitest.test.ts
    tests\vitest\frontend-catalogo-consulta.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-validacion.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-seguimiento.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-regresiones.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-regresiones-adicionales.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-persistencia.dom.vitest.test.ts
    tests\vitest\frontend-carrito-pedidos-confirmacion.dom.vitest.test.ts
    tests\vitest\frontend-barra-inicializacion.dom.vitest.test.ts
    tests\vitest\frontend-barra-consulta.dom.vitest.test.ts
    tests\vitest\frontend-admin-usuarios.dom.vitest.test.ts
    tests\vitest\frontend-admin-resenas.dom.vitest.test.ts
    tests\vitest\frontend-admin-reportes.dom.vitest.test.ts
    tests\vitest\frontend-admin-recuperacion.dom.vitest.test.ts
    tests\vitest\frontend-admin-productos.dom.vitest.test.ts
    tests\vitest\frontend-admin-pedidos.dom.vitest.test.ts
    tests\vitest\frontend-admin-imagenes.dom.vitest.test.ts
    tests\vitest\frontend-admin-herramientas.dom.vitest.test.ts
    tests\vitest\frontend-admin-cuenta.dom.vitest.test.ts
    tests\vitest\frontend-admin-concurrencia.dom.vitest.test.ts
    tests\vitest\frontend-admin-acceso.dom.vitest.test.ts
    tests\vitest\fixtures\base-testing-npm.mjs
    tests\vitest\documentos-pedidos-frontend.vitest.test.ts
    tests\vitest\dataloader-pedidos.vitest.test.ts
    tests\vitest\dataloader-pedidos-invalidacion.vitest.test.ts
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts
    tests\vitest\cliente-graphql.vitest.test.ts
    tests\vitest\cliente-graphql-imagenes.vitest.test.ts
    tests\vitest\cliente-graphql-errores.vitest.test.ts
    tests\vitest\cliente-graphql-comunicacion.vitest.test.ts
    tests\vitest\cliente-graphql-admin.vitest.test.ts
    tests\vitest\catalogo-variedades.vitest.test.ts
    tests\vitest\ca-9-typed-mocks.vitest.test.ts
    tests\vitest\ca-6-8-runner-aggregation.vitest.test.ts
    tests\vitest\ca-5-single-run.vitest.test.ts
    tests\vitest\ca-4-dom-environment.dom.vitest.test.ts
    tests\vitest\ca-3-node-environment.vitest.test.ts
    tests\vitest\ca-2-node-runner.vitest.test.ts
    tests\vitest\ca-10-state-restoration.vitest.test.ts
    tests\vitest\ca-1-discovery.vitest.test.ts
    tests\vitest\base-testing-reset-seed.vitest.test.ts
    tests\vitest\base-testing-privileges.vitest.test.ts
    tests\vitest\base-testing-limpieza.vitest.test.ts
    tests\vitest\base-testing-isolation.vitest.test.ts
    tests\vitest\base-testing-entornos.vitest.test.ts
    tests\vitest\base-testing-empaquetado.vitest.test.ts
    tests\vitest\base-testing-compose.vitest.test.ts
    tests\vitest\adopcion-reserva-reversion-pedidos.vitest.test.ts
    tests\usuario-exclusivo.ts
    tests\integration\base-testing-reset-seed.integration.test.ts
    tests\integration\base-testing-privileges.integration.test.ts
    tests\adopcion-reserva-pedidos.ts
    scripts\vitest-state-setup.ts
    scripts\vitest-pg-guard.ts
    scripts\e2e\reserva.ts
    src\testing\reserva-exclusiva.ts
    src\testing\proveedor-conexiones-reservadas.ts
    src\testing\operaciones-reserva.ts
    scripts\testing\bootstrap-reserva.ts
    scripts\testing\cierre-reserva.ts
    scripts\testing\transporte-postgres-reservado.ts
    scripts\testing\reserva-exclusiva.ts
    openspec\changes\base-testing.zip
    docker-compose.reserva-piloto.yml
    decisiones.md
    AGENTS.md
    docs\sesiones\base-testing-ca5-temporary-rojo.md
    docs\sesiones\ailen-tdd-seguridad-base-testing.md
    docs\sesiones\ailen-tdd-base-testing-revision-aislamiento.md
    docs\sesiones\ailen-tdd-base-testing-reset-seed-verde.md
    docs\sesiones\ailen-tdd-base-testing-reset-seed-rojo.md
    docs\sesiones\ailen-tdd-base-testing-integracion-verde.md
    docs\sesiones\ailen-tdd-base-testing-integracion-rojo.md
    docs\sesiones\ailen-tdd-base-testing-empaquetado-rojo.md
    docs\sesiones\ailen-tdd-base-testing-aislamiento-verde.md
    docs\sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md
    docs\sesiones\ailen-spec-reserva-exclusiva-testing.md
    docs\sesiones\ailen-spec-reserva-exclusiva-testing-abreviada.md
    docs\sesiones\ailen-spec-base-testing.md
    docs\base-testing.md
    ✓ • 136ms

## Activity

    $ Get-Command openspec -ErrorAction SilentlyContinue
        Get-Content -Encoding utf8 -LiteralPath vitest.config.ts,scripts/vitest-state-setup.ts,scripts/vitest-pg-guard.ts
        Test-Path node_modules/vitest/vitest.mjs
    
    CommandType     Name                                               Version    Source
    -----------     ----                                               -------    ------
    ExternalScript  openspec.ps1                                                  C:\nvm4w\nodejs\openspec.ps1
    import { defineConfig } from 'vitest/config';
    import { resolve } from 'node:path';
    
    export default defineConfig({
      test: {
        include: ['tests/vitest/**/*.vitest.test.{ts,js}'],
        environment: 'node',
        setupFiles: [
          resolve(__dirname, 'scripts/vitest-pg-guard.ts'),
          resolve(__dirname, 'scripts/vitest-state-setup.ts'),
        ],
        sequence: { setupFiles: 'list' },
      },
    });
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
            new Error(`Falló la restauración de ${operation}.`, {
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
        attempt('enumeración de localStorage', () => {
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
          attempt(`restauración de localStorage[${key}]`, () => {
            storage.setItem(key, value);
          });
        }
      }
    
      let fakeTimers = false;
      attempt('comprobación de timers falsos', () => {
        fakeTimers = vi.isFakeTimers();
      });
      if (fakeTimers) {
        attempt('vi.clearAllTimers', () => vi.clearAllTimers());
        attempt('vi.useRealTimers', () => vi.useRealTimers());
      }
    
      snapshot = undefined;
      if (errors.length > 0) {
        throw new AggregateError(errors, 'No se pudo restaurar completamente el estado del test.');
      }
    });
    
    function restoreDescriptor(property: 'fetch' | 'consultar', descriptor: PropertySnapshot): void {
      if (descriptor === undefined) {
        if (!Reflect.deleteProperty(globalThis, property)) {
          throw new Error(`No se pudo eliminar globalThis.${property}.`);
        }
        return;
      }
      Object.defineProperty(globalThis, property, descriptor);
    }
    import { EventEmitter } from 'node:events';
    import { vi } from 'vitest';
    
    function isQueryStream(value: unknown): boolean {
      return (
        typeof value === 'object' &&
        value !== null &&
        'submit' in value &&
        typeof value.submit === 'function'
      );
    }
    
    function findCallback(arguments_: readonly unknown[]): unknown {
      return arguments_.find((argument) => typeof argument === 'function');
    }
    
    vi.doMock('pg', async (importOriginal) => {
      type Pg = typeof import('pg');
      const { default: porDefecto, ...nombradas } = await importOriginal<Pg & { readonly default?: Pg }>();
      const postgresAccessBlocked = new Error(
        'CA-8: las consultas a PostgreSQL están deshabilitadas en las suites Vitest.'
      );
    
      class GuardedConnection extends EventEmitter {
        protected queryCallback(arguments_: readonly unknown[]): unknown {
          return findCallback(arguments_);
        }
    
        query(...arguments_: unknown[]): Promise<never> | void {
          const callback = this.queryCallback(arguments_);
          if (typeof callback === 'function') {
            Reflect.apply(callback, undefined, [postgresAccessBlocked, undefined]);
            return;
          }
          if (arguments_.length === 1 && isQueryStream(arguments_[0])) {
            throw postgresAccessBlocked;
          }
          return Promise.reject(postgresAccessBlocked);
        }
    
        end(callback?: () => void): Promise<void> | void {
          if (callback) {
            callback();
            return;
          }
          return Promise.resolve();
        }
      }
    
      class GuardedPool extends GuardedConnection {
        connect(...arguments_: unknown[]): Promise<never> | void {
          const callback = findCallback(arguments_);
          if (typeof callback === 'function') {
            Reflect.apply(callback, undefined, [postgresAccessBlocked, undefined, () => undefined]);
            return;
          }
          return Promise.reject(postgresAccessBlocked);
        }
      }
    
      class GuardedClient extends GuardedConnection {
        protected override queryCallback(arguments_: readonly unknown[]): unknown {
          const callback = super.queryCallback(arguments_);
          if (callback !== undefined) return callback;
          const config = arguments_[0];
          if (typeof config === 'object' && config !== null && !isQueryStream(config) && 'callback' in config) {
            return config.callback;
          }
          return undefined;
        }
    
        connect(callback?: (error: Error) => void): Promise<never> | void {
          if (typeof callback === 'function') {
            callback(postgresAccessBlocked);
            return;
          }
          return Promise.reject(postgresAccessBlocked);
        }
      }
    
      const protegidas = { Pool: GuardedPool, Client: GuardedClient };
      return { ...nombradas, ...protegidas, default: { ...nombradas, ...porDefecto, ...protegidas } };
    });
    True
    
    
    ✓ • 238ms

## Activity

    $ Get-Content -Encoding utf8 -LiteralPath tests/usuario-exclusivo.ts,src/db.ts,src/testing/operaciones-reserva.ts
    import { randomBytes } from 'node:crypto';
    import bcrypt from 'bcryptjs';
    import type { PoolClient, PoolConfig } from 'pg';
    import { pool } from '../src/db';
    import { validarEntornoTesting } from '../src/testing/arranque';
    import { verificarPrivilegiosTesting } from '../src/testing/aislamiento';
    import type { Rol } from '../src/tipos';
    
    type Identidad = { id: number; username: string };
    type UsuarioExclusivo = Readonly<Identidad & { password: string }>;
    
    async function conConexionVerificada(operacion: (cliente: PoolClient) => Promise<void>) {
      const { host, database, usuario } = validarEntornoTesting(process.env);
      const port = Number(process.env.DB_PORT);
      function comprobarDestino(destino: Pick<PoolConfig, 'host' | 'port' | 'database' | 'user'>) {
        if (destino.host !== host || destino.port !== port ||
            destino.database !== database || destino.user !== usuario) {
          throw new Error('Destino de pruebas no autorizado.');
        }
      }
    
      comprobarDestino(pool.options);
      const cliente = await pool.connect();
      let descartar = true;
      try {
        comprobarDestino(cliente);
        await verificarPrivilegiosTesting(cliente, database, usuario);
        await operacion(cliente);
        descartar = false;
      } finally {
        cliente.release(descartar);
      }
    }
    
    // Los errores de PostgreSQL pueden incluir la fila completa en detail.
    function errorDeFixture(error: unknown, etapa: string): unknown {
      return error instanceof Error && ('code' in error || 'detail' in error)
        ? new Error(`Falló la operación de ${etapa} del usuario de prueba.`)
        : error;
    }
    
    /** El caso debe retirar sus sesiones y demás dependencias antes de devolver el control. */
    export async function conUsuarioExclusivo(
      rol: Rol,
      caso: (usuario: UsuarioExclusivo) => Promise<void>,
      opciones?: Readonly<{ uuid: string }>
    ): Promise<void> {
      let username: string;
    
      if (opciones === undefined) {
        username = 'fx_' + randomBytes(14).toString('hex');
      } else {
        const formatoUuid =
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    
        if (
          typeof opciones !== 'object' ||
          opciones === null ||
          Array.isArray(opciones) ||
          typeof opciones.uuid !== 'string' ||
          opciones.uuid.length !== 36 ||
          !formatoUuid.test(opciones.uuid)
        ) {
          throw new Error('UUID externo de prueba inválido.');
        }
    
        username = 'fx_' + opciones.uuid;
      }
    
      if (username.length > 39) {
        throw new Error('Longitud de la marca de prueba inválida.');
      }
      const password = randomBytes(24).toString('base64url');
      const hash = await bcrypt.hash(password, 12);
      const errores: unknown[] = [];
      let id: number | undefined;
      let altaIntentada = false;
    
      async function crear(cliente: PoolClient) {
        const previa = await cliente.query('SELECT id FROM usuarios WHERE username = $1', [username]);
        if (previa.rows.length) throw new Error('Nombre de prueba ocupado.');
    
        altaIntentada = true;
        const alta = await cliente.query<{ id: number }>(
          `INSERT INTO usuarios (username, password, rol, nombre)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [username, hash, rol, 'Usuario de prueba']
        );
        if (alta.rows.length !== 1 || !Number.isSafeInteger(alta.rows[0].id)) {
          throw new Error('Alta sin identificador inequívoco.');
        }
        id = alta.rows[0].id;
      }
    
      async function limpiar(cliente: PoolClient) {
        // Si se perdió la respuesta, el hash con sal propia distingue el alta de una
        // inserción concurrente. Nunca se recupera por nombre solamente.
        const { rows } = await cliente.query<Identidad>(
          'SELECT id, username FROM usuarios WHERE username = $1 AND password = $2',
          [username, hash]
        );
        const propia = rows[0];
        if (rows.length !== 1 || !Number.isSafeInteger(propia.id) ||
            propia.username !== username || (id !== undefined && propia.id !== id)) {
          throw new Error('No se pudo confirmar la propiedad del usuario de prueba.');
        }
        const baja = await cliente.query(
          'DELETE FROM usuarios WHERE id = $1 AND username = $2 AND password = $3',
          [propia.id, username, hash]
        );
        const residuos = await cliente.query(
          'SELECT id FROM usuarios WHERE id = $1 OR username = $2', [propia.id, username]
        );
        if (baja.rowCount !== 1 || residuos.rows.length) {
          throw new Error('No se confirmó la eliminación del usuario de prueba.');
        }
      }
    
      try {
        try {
          await conConexionVerificada(crear);
        } catch (error) {
          // Una violación de unicidad confirma que el INSERT no creó una fila.
          if (error instanceof Error && 'code' in error && error.code === '23505') {
            altaIntentada = false;
          }
          errores.push(errorDeFixture(error, 'alta'));
        }
        if (id !== undefined && !errores.length) await caso({ id, username, password });
      } catch (error) {
        errores.push(error);
      } finally {
        if (altaIntentada) {
          try {
            await conConexionVerificada(limpiar);
          } catch (error) {
            errores.push(errorDeFixture(error, 'limpieza'));
          }
        }
      }
      if (errores.length === 1) throw errores[0];
      if (errores.length) throw new AggregateError(errores, 'Fallaron el caso y su limpieza.');
    }
    import { Pool, type QueryResult, type QueryResultRow } from 'pg';
    import config from './config';
    import { fijarProveedorReservado } from './testing/proveedor-conexiones-reservadas';
    
    export const pool = fijarProveedorReservado() ?? new Pool({
      host: config.db.host,
      port: config.db.port,
      database: config.db.database,
      user: config.db.user,
      password: config.db.password,
      max: 10,
      idleTimeoutMillis: 30000,
    });
    
    pool.on('error', (err) => {
      if (config.nodeEnv === 'test') console.error('[db] Error en el pool de pruebas.');
      else console.error('[db] error inesperado en el pool:', err.message);
    });
    
    /**
     * Ejecuta una consulta y devuelve el resultado de `pg`.
     * @param text   Consulta SQL (preferiblemente parametrizada: $1, $2, ...)
     * @param params Valores de los parámetros
     *
     * El tipo `T` describe la forma de cada fila: `db.query<Producto>(...)`.
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    export async function query<T extends QueryResultRow = any>(
      text: string,
      params: unknown[] = []
    ): Promise<QueryResult<T>> {
      return pool.query<T>(text, params);
    }
    import { verificarPrivilegiosTesting, type ClienteTesting } from './aislamiento';
    import type { DestinoCanonico, RutaTesting } from './reserva-exclusiva';
    import { identificadorExplicito } from './reserva-exclusiva';
    
    export type PropositoOperacion = 'preparacion' | 'peticion' | 'persistencia' | 'limpieza' | 'commit' | 'reset' | 'seed';
    export type MotivoPerdida = 'canal' | 'bloqueo' | 'destino' | 'privilegios' | 'frontera' | 'actividad';
    
    export interface OperacionReservada {
      readonly proposito: PropositoOperacion;
      readonly sql: string;
      readonly parametros: readonly unknown[];
      readonly tokenReset?: string;
    }
    
    export interface EvidenciaConexion {
      readonly destino: DestinoCanonico;
      readonly ruta: RutaTesting;
    }
    
    export type RechazoSqlConfirmado = {
      readonly estado: 'rechazo-sql-confirmado';
      readonly transaccion: 'abortada';
      readonly error: unknown;
    };
    
    // El catálogo y el despacho pertenecen al mismo cliente efectivo.
    export interface ConexionReservada extends Pick<ClienteTesting, 'query'> {
      identificar(): Promise<EvidenciaConexion | undefined>;
      // Resolver significa que el cliente recibió una confirmación concluyente.
      enviar(operacion: OperacionReservada): Promise<void | RechazoSqlConfirmado>;
      devolver(descartar: boolean): Promise<void>;
    }
    
    export interface FuenteConexionReservada {
      readonly via: 'pool-directo' | 'prestamo' | 'directa';
      adquirir(): Promise<ConexionReservada>;
    }
    
    export interface ContextoOperaciones {
      readonly ejecucion: string;
      readonly participante: string;
      readonly destino: DestinoCanonico;
      readonly ruta: RutaTesting;
      readonly usuario: string;
      readonly capacidades: readonly PropositoOperacion[];
    }
    
    export interface SesionOperaciones {
      readonly perdida: AbortSignal;
      comprobar(solicitud: {
        readonly contexto: ContextoOperaciones;
        readonly cliente: ConexionReservada;
        readonly proposito: PropositoOperacion;
      }): Promise<'vigente' | 'no-registrado' | 'denegado'>;
      invalidar(motivo: MotivoPerdida | 'conexion-incompatible'): void;
    }
    
    export interface IdentidadRecurso {
      readonly id: string;
      readonly propietario: string;
    }
    
    export interface LimpiezaReservada {
      readonly esperado: IdentidadRecurso;
      // Un adaptador operativo debe hacer esta lectura por acceso acreditado de la guarda,
      // usando un cliente registrado. Este puerto no habilita conexiones por fuera de ella.
      identificar(): Promise<readonly IdentidadRecurso[]>;
      readonly operacion: OperacionReservada & { readonly proposito: 'limpieza' };
      readonly fuente: FuenteConexionReservada;
    }
    
    type MotivoRetencion = 'escritura-incierta' | 'propiedad-dudosa' | 'limpieza-pendiente' | 'cierre';
    type CausaCaso = 'caso' | 'reserva-perdida' | 'conexion-incompatible' | MotivoRetencion;
    type Causa = { readonly etapa: CausaCaso; readonly error?: unknown };
    
    export interface InformeCasoReservado {
      readonly codigoSalida: 0 | 1;
      // Uso interno. El puerto de diagnóstico solo recibe códigos.
      readonly causas: readonly { readonly etapa: CausaCaso; readonly error?: unknown }[];
    }
    
    export interface PuertosOperaciones {
      readonly sesion: SesionOperaciones;
      retenerBarrera(motivo: MotivoRetencion): void;
      diagnosticar(etapa: CausaCaso): void;
    }
    
    export type ResultadoOperacion =
      | { readonly estado: 'confirmada' }
      | RechazoSqlConfirmado
      | { readonly estado: 'rechazada'; readonly motivo: 'conexion' | 'capacidad' | 'no-registrado' | 'reserva' }
      | { readonly estado: 'incierta' };
    
    export interface GuardaOperacionesReservadas {
      ejecutar(operacion: OperacionReservada, fuente: FuenteConexionReservada): Promise<ResultadoOperacion>;
      terminarCaso(caso: {
        readonly errorOriginal?: unknown;
        readonly limpieza?: LimpiezaReservada;
      }): Promise<InformeCasoReservado>;
    }
    
    function coincideConexion(contexto: ContextoOperaciones, evidencia: EvidenciaConexion | undefined): boolean {
      const { destino, ruta } = contexto;
      return identificadorExplicito(destino.instancia) && identificadorExplicito(destino.base) &&
        identificadorExplicito(ruta.host) && typeof ruta.puerto === 'number' &&
        Number.isInteger(ruta.puerto) && ruta.puerto > 0 && ruta.puerto <= 65535 &&
        evidencia?.destino?.instancia === destino.instancia && evidencia.destino.base === destino.base &&
        evidencia.ruta?.host === ruta.host && evidencia.ruta.puerto === ruta.puerto;
    }
    
    function motivoObservable(razon: unknown): MotivoPerdida {
      switch (razon) {
        case 'canal': case 'bloqueo': case 'destino': case 'privilegios': case 'frontera': case 'actividad':
          return razon;
        default:
          return 'actividad';
      }
    }
    
    type ResultadoEnvio = { readonly confirmado: true; readonly rechazo?: RechazoSqlConfirmado } |
      { readonly confirmado: false; readonly error?: unknown };
    
    async function esperarEnvio(
      cliente: ConexionReservada, operacion: OperacionReservada, perdida: AbortSignal,
    ): Promise<ResultadoEnvio> {
      let turno: NodeJS.Immediate | undefined;
      let sinRespuesta: () => void = () => undefined;
      const desconexion = new Promise<ResultadoEnvio>(resolve => {
        // Conserva un error del transporte que llega junto con la señal. Si el transporte
        // sigue pendiente, la pérdida basta para dejar de esperar una confirmación.
        sinRespuesta = () => { turno = setImmediate(() => resolve({ confirmado: false })); };
      });
      perdida.addEventListener('abort', sinRespuesta, { once: true });
      try {
        const envio = cliente.enviar(operacion).then<ResultadoEnvio, ResultadoEnvio>(
          rechazo => ({ confirmado: true, rechazo: rechazo || undefined }), error => ({ confirmado: false, error }),
        );
        return await Promise.race([envio, desconexion]);
      } catch (error) {
        return { confirmado: false, error };
      } finally {
        perdida.removeEventListener('abort', sinRespuesta);
        if (turno !== undefined) clearImmediate(turno);
      }
    }
    
    export function crearGuardaOperaciones(
      acreditado: ContextoOperaciones,
      puertos: PuertosOperaciones,
    ): GuardaOperacionesReservadas {
      const contexto: ContextoOperaciones = Object.freeze({
        ...acreditado,
        destino: Object.freeze({ ...acreditado.destino }),
        ruta: Object.freeze({ ...acreditado.ruta }),
        capacidades: Object.freeze([...acreditado.capacidades]),
      });
      const { sesion } = puertos;
      const { perdida } = sesion;
      const rechazoReserva = { estado: 'rechazada', motivo: 'reserva' } as const;
      const fallosReserva: Causa[] = [];
      const fallosEscritura: Causa[] = [];
      const fallosCierre: Causa[] = [];
      let invalidada = false;
      let perdidaObservada = false;
      let barreraRetenida = false;
      const pendientesDeReversion = new WeakSet<ConexionReservada>();
    
      function invalidar(motivo: MotivoPerdida | 'conexion-incompatible'): void {
        if (invalidada) return;
        invalidada = true;
        try {
          sesion.invalidar(motivo);
        } catch (error) {
          fallosReserva.push({ etapa: 'reserva-perdida', error });
        }
      }
    
      function vigente(envioIncierto = false): boolean {
        if (perdida.aborted && !perdidaObservada) {
          perdidaObservada = true;
          if (!envioIncierto) fallosReserva.push({ etapa: 'reserva-perdida' });
          invalidar(motivoObservable(perdida.reason));
        }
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
          // El diagnóstico no altera la decisión ni reemplaza las causas originales.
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
            // En una transacción abortada el catálogo no admite consultas. La
            // excepción se limita a revertir el mismo cliente ya verificado.
            if (!reversion) {
              const evidencia = await cliente.identificar();
              if (!vigente()) return rechazoReserva;
              if (!coincideConexion(contexto, evidencia)) return conexionIncompatible();
              await verificarPrivilegiosTesting({
                query: (sql, parametros) => cliente.query(sql, parametros),
                release() { throw new Error('La devolución corresponde a la guarda de reserva.'); },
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
            if (autorizacion !== 'vigente') throw new Error('Resultado de autorización indeterminado.');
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
        try {
          observados = await plan.identificar();
        } catch (error) {
          vigente();
          fallosEscritura.push({ etapa: 'propiedad-dudosa', error });
          retener('propiedad-dudosa');
          return;
        }
        if (!vigente()) {
          retener('limpieza-pendiente');
          return;
        }
        if (!Array.isArray(observados) || observados.length !== 1 || !identificadorExplicito(plan.esperado.id) ||
            plan.esperado.propietario !== contexto.ejecucion ||
            observados[0]?.id !== plan.esperado.id || observados[0]?.propietario !== plan.esperado.propietario) {
          fallosEscritura.push({ etapa: 'propiedad-dudosa' });
          retener('propiedad-dudosa');
          return;
        }
    
        const resultado = await ejecutar(plan.operacion, plan.fuente);
        if (resultado.estado === 'rechazada') {
          if (resultado.motivo !== 'reserva') fallosEscritura.push({ etapa: 'limpieza-pendiente' });
          retener('limpieza-pendiente');
        }
      }
    
      return {
        ejecutar,
        async terminarCaso({ errorOriginal, limpieza }) {
          vigente();
          if (limpieza) await resolverLimpieza(limpieza);
          vigente();
          const causas: Causa[] = errorOriginal === undefined ? [] : [{ etapa: 'caso', error: errorOriginal }];
          causas.push(...fallosReserva, ...fallosEscritura, ...fallosCierre);
          for (const { etapa } of causas) {
            if (etapa !== 'conexion-incompatible') diagnosticar(etapa);
          }
          return { codigoSalida: causas.length === 0 ? 0 : 1, causas };
        },
      };
    }
    ✓ • 236ms

## Activity

    $ Get-Content -Encoding utf8 -LiteralPath AGENTS.md,decisiones.md
        rg --files openspec | rg 'adopcion-reserva-migracion-funcional-tp4|fixtures-usuario-uuid-externo|reserva-exclusiva-testing|base-testing'
    # AGENTS.md
    
    ## Proyecto
    API GraphQL de Cafetería Origen (TP final de Programación IV). Reemplaza la API REST del TP4 y mantiene sus correcciones de seguridad. El front (`public/`) tiene que seguir funcionando igual.
    
    ## Antes de empezar
    - Leer `decisiones.md`. Las decisiones ahí son obligatorias. Si una tarea las contradice, no implementar: avisar y pedir confirmación.
    - El esquema `src/graphql/schema.graphql` es la fuente de verdad. No cambiarlo sin una spec aprobada.
    
    ## Stack
    - Node 22, TypeScript con `"strict": true`.
    - Apollo Server 4 (`@apollo/server`) montado sobre Express con `expressMiddleware`, y `graphql` 16.
    - Zod para validar la entrada dentro de los resolvers de mutación.
    - DataLoader para evitar N+1. Los loaders se crean por request.
    - GraphQL Code Generator: los tipos salen del esquema.
    
    ## Comandos
    - `docker compose exec app npm test`: funcionales. Tienen que quedar en verde.
    - `docker compose exec app npm run test:seguridad`: batería de seguridad.
    - `docker compose exec app npm run check:security`: checklist. Tiene que terminar en ✔.
    
    ## Flujo obligatorio (SDD → TDD)
    1. La especificación está en `openspec/changes/<cambio>/`, con criterios CA-N en formato GIVEN / WHEN / THEN. No implementar sin spec aprobada.
    2. Cada criterio es un test. El nombre del test cita el criterio, por ejemplo `CA-3: rechaza cantidad 0 con BAD_USER_INPUT`.
    3. Commits en este orden: `spec: <funcionalidad>`, `test: <funcionalidad> (rojo)`, `feat: <funcionalidad> (verde)`, y `refactor:` si hace falta.
    
    ## Reglas de código
    - Sin `any`, tampoco en los resolvers.
    - Resolvers delgados: validan, controlan el rol y llaman a `services/`. La lógica de negocio no va en los resolvers.
    - Todo error esperado lleva `extensions.code`: `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS`, `INTERNAL_SERVER_ERROR`. Un error esperado nunca es `INTERNAL_SERVER_ERROR`. Mensajes en castellano.
    - SQL siempre parametrizado. Nunca concatenar valores del usuario.
    - El control de rol va en cada resolver sensible, no solo en la query raíz ni en el front.
    - Nunca mostrar stack traces ni SQL al cliente.
    
    ## Reglas para el agente
    - Nunca modificar un test para que pase. Si un test está mal, corregir primero la spec, en un commit propio.
    - No agregar dependencias fuera del stack sin preguntar.
    - No escribir contraseñas, claves ni URLs de base de datos en el código. Usar variables de entorno.
    - Correr `npm test` antes de dar una tarea por terminada.
    - Si una tarea toca validación, permisos o errores, indicarlo en el resumen para revisión.
    
    ## Alcance
    - No agregar funcionalidades fuera de la consigna y de `decisiones.md`.
    # Decisiones de diseño: API GraphQL de Cafetería Origen
    
    | # | Tema | Decisión | Motivo |
    |---|---|---|---|
    | 1 | `Producto.stock` | Se quita del esquema y de los inputs. | El TP4 no tiene la columna ni el dato. |
    | 2 | `Pedido.cliente` | Se mantiene. `pedido(id)` lo devuelve solo a BARISTA, MOZO y ADMIN. | Columna `pedidos.cliente`. Corresponde a la falla 30. Es opcional según la decisión 23. |
    | 3 | `Usuario.nombre` | Se agrega como `String` nullable. | Columna `usuarios.nombre`, de tipo `TEXT`. |
    | 4 | Reportes | `facturacion` devuelve `Facturacion`. `reportePorOrigen` devuelve una fila por producto (variedad, producto, unidades y facturado), igual que el REST. `masVendido` devuelve `ProductoMasVendido` o null. `ticketPromedio` devuelve un entero. | Respuestas actuales de `reportes.service.ts`. |
    | 5 | `rol` fuera de `ActualizarUsuarioInput` | El rol solo se cambia con `cambiarRol`. | Es la única vía de escalada de privilegios (falla 19). |
    | 6 | `yo` sin sesión | Devuelve `null`. | Lo pide la consigna. El REST responde 401. |
    | 7 | `cambiarRol` y `actualizarUsuario` | Conviven. El resolver de `actualizarUsuario` descarta el campo `rol`. | La consigna nombra `cambiarRol`. |
    | 8 | `probarConexion` | Devuelve `ResultadoPing` (`comando`, `salida`, `error`) en lugar de `Boolean!`. | Permite que el panel siga mostrando la salida. Es un desvío de la consigna pero esta justificado. |
    | 9 | Límite de colecciones | `limit` con valor por defecto 50 y máximo 100 en `productos`, `pedidos`, `resenas` y `Mesa.pedidos`. | Falla 28. |
    | 10 | Filtro por fecha en reportes | `desde` y `hasta` filtran por `pedidos.creado_en`. | La columna existe (`TIMESTAMPTZ`). |
    | 11 | Valores de `TipoProducto` | `EXPRESO` se mapea a `espresso`, `FILTRADO` a `filtrado` y `PASTELERIA` a `pasteleria`. | Valores guardados en `01-esquema.sql` y `catalogo.ts`. |
    | 12 | Mesas | No hay tabla de mesas. `Mesa` tiene `numero: Int!` y `pedidos`, sin `id`. `mesaId` se guarda como texto. | `pedidos.mesa` es de tipo `TEXT`. |
    | 13 | Control de rol en reportes | Todos los reportes exigen rol ADMIN. | La ruta no tiene middleware. Es una corrección nueva. |
    | 14 | Estados de pedido | Se mapean en el resolver: PENDIENTE a `abierto`, EN_PREPARACION a `preparando`, LISTO a `listo`, ENTREGADO a `entregado` y CANCELADO a `cancelado`. Las transiciones válidas se controlan en el service. Se agrega "cancelado" al front. | La base y el front usan minúsculas en español. |
    | 15 | Precios en los inputs de producto | Se agregan `precioBase`, `precioPorGramo`, `descripcion` y `activo` a `NuevoProductoInput` y `ActualizarProductoInput`. | El panel los envía. |
    | 16 | Login inválido | Código `UNAUTHENTICATED` y mensaje genérico, igual para usuario inexistente y contraseña incorrecta. | Falla 17. |
    | 17 | Obtención del token CSRF mediante GraphQL | `Query.csrfToken: String` devuelve el token CSRF existente de la sesión identificada por la petición o `null` cuando no existe una sesión válida. La consulta no genera ni renueva tokens. `GET /api/auth/csrf-token` se conserva únicamente durante la transición y se retira al completar la migración de sus consumidores. Las operaciones REST que permanezcan autorizadas conservan sus controles de origen, sesión, rol y validación CSRF según corresponda. La subida mediante `POST /api/admin/imagenes` exige sesión ADMIN y el token correspondiente en `X-CSRF-Token`. GraphQL mantiene la protección `csrfPrevention` de Apollo. | Cumplir la migración de operaciones REST a GraphQL preservando las correcciones de seguridad del TP4 y la protección de la subida de imágenes. |
    | 18 | Mesas válidas | Número entero entre 1 y 20, como constante. Si está fuera de rango, `BAD_USER_INPUT`. | No hay tabla de mesas. |
    | 19 | Filtro `precioMax` | Se calcula como `COALESCE(gramos,0) * precio_por_gramo + precio_base`. | Es la fórmula de `calcularPrecio` en `catalogo.ts`. |
    | 20 | `Variedad.descripcion` | Se toma de `NOTAS_ORIGEN` en `catalogo.ts`. | Constante en el código. |
    | 21 | Autor de las reseñas | Sale de la sesión: el nombre del usuario, o su username si no tiene nombre. | La consigna exige sesión. El REST lo toma del body. |
    | 22 | Cantidad por ítem | Entero entre 1 y 20. | Lo pide la consigna. El service actual permite hasta 100 y debe cambiar. |
    | 23 | Mesa y cliente opcionales en `crearPedido` | `mesaId` y `cliente` son opcionales. Sin mesa, el pedido es para retirar. | Lo pide la consigna y su ejemplo. El service actual exige ambos, así que requiere cambios. |
    | 24 | Texto de reseña | Entre 1 y 500 caracteres. | Lo pide la consigna. El service actual acepta hasta 1000. |
    | 25 | `Producto.descripcion` | Se agrega como `String`. | La columna existe y el panel la usa. |
    | 26 | Cambio del propio rol | Nadie puede cambiarse su propio rol. El control va en el resolver de `cambiarRol` y, mientras exista el REST, en `PUT /api/admin/usuarios/:id`, que responde 403 si el cuerpo trae `rol` y el id es el de la sesión, con cualquier valor de `rol` y aunque vengan otros campos. | Lo pide la consigna. Si el control estuviera solo en GraphQL, el REST permitiría saltearlo (falla 19). |
    | 27 | Filtros de fecha en todos los reportes | `desde` y hasta en `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio`. | Extensión para que todos los reportes sean consistentes. No la pide la consigna. |
    | 28 | Control de rol en `Mesa.pedidos` | Solo BARISTA, MOZO y ADMIN. Sin sesión, `UNAUTHENTICATED`. Otro rol, `FORBIDDEN`. | Mismo criterio que la query `pedidos`. Evita que `pedido(id)` abra otras mesas por un camino anidado (falla 30). |
    | 29 | Cambio de contraseña propia | `cambiarMiContrasena` lo puede usar cualquier rol con sesión, y cada uno cambia solo la suya. | Diferencia con el REST, donde estaba dentro del router de admin. Se anota en el README. |
    | 30 | Mensajes de error | Mensajes fijos en castellano por código, sin datos de la entrada. | Evita reflejar contenido del cliente (VUL-06) y describir el esquema. |
    | 31 | `formatError` | El `formatError` de `seguridad.ts` convierte `GRAPHQL_VALIDATION_FAILED` en `BAD_USER_INPUT`, y todo error sin código esperado en `INTERNAL_SERVER_ERROR`, sin stack trace ni SQL. | `GRAPHQL_VALIDATION_FAILED` no está en la lista de códigos de AGENTS.md, y su mensaje nombra campos del esquema. Cubre `rol` escrito en la query de `actualizarUsuario`. |
    | 32 | Regeneración de la sesión en el login | Si `login` llega con una cookie `sid` de una sesión anterior, esa sesión se borra del servidor antes de crear la nueva. La cookie vieja deja de servir. | Evita la fijación de sesión. Hoy `crearSesion` genera un id nuevo pero no borra la sesión anterior. Lo pide la corrección descrita en `src/middleware/sesion.ts`. |
    | 33 | Mensaje del login inválido | `login` con usuario inexistente, contraseña incorrecta o payload de inyección SQL responde `UNAUTHENTICATED` con "Necesitás iniciar sesión." en los tres casos. El texto lo fija `formatError` (dec. 30), no el resolver. El sitio, el panel y la barra inician sesión con el `login` de GraphQL (`sesion.js`), y el panel muestra "No pudimos iniciar sesión: Necesitás iniciar sesión.". `POST /api/auth/login` se mantiene solo mientras algún cliente lo use y se retira con la migración. Mientras exista, responde 401 con "Usuario o contraseña incorrectos." en los mismos tres casos. | Cumple la dec. 16: cada camino responde con el mismo código y el mismo mensaje en todos los casos, sin enumeración de usuarios (falla 17). Usar un mensaje distinto para el login contradiría la dec. 30. |
    | 34 | `BAD_REQUEST` de Apollo | `formatError` convierte `BAD_REQUEST` en `BAD_USER_INPUT` con "Los datos enviados no son válidos.", igual que `GRAPHQL_VALIDATION_FAILED`. Cubre el rechazo de `csrfPrevention` (falla 8) y las mutaciones enviadas por GET. El código HTTP (400 o 405) no cambia. Se implementa en el change `servidor-graphql`. | `BAD_REQUEST` no está en la lista de códigos de AGENTS.md y es un error esperado, así que no puede quedar como `INTERNAL_SERVER_ERROR` (dec. 31). Su mensaje en inglés describe cómo saltear la protección. Verificado con un experimento con `@apollo/server` 4.13.0 en Node 26: el rechazo por CSRF responde `BAD_REQUEST` y pasa por `formatError`. Hay que volver a probarlo en Node 22 al implementar `servidor-graphql`. |
    | 35 | Entrada vacía en el límite de intentos de login | Un `login` de GraphQL con `usuario` o `contrasena` vacíos (`BAD_USER_INPUT`) suma un intento fallido al contador compartido con el REST, igual que un login inválido. | En el REST, `express-rate-limit` cuenta como fallida toda respuesta con estado 400 o mayor, incluida la entrada vacía (400). Así los dos logins cuentan igual y la entrada vacía no se puede usar para tantear el endpoint sin sumar intentos. |
    | 36 | Máximo de alias por operación | 5 alias por operación, con una regla de validación general en servidor-graphql. Una operación que lo supere se rechaza antes de ejecutarse con GRAPHQL_VALIDATION_FAILED (dec. 31 → BAD_USER_INPUT). | Con el contador por intento, 5 alias agotan el límite de intentos, y ninguna operación puede saltearlo (falla 26). Número no fijado por la consigna; tomado por el área B sin confirmación del grupo. Cambiarlo es una constante. |
    | 37 | Versión de `@apollo/server` | Se mantiene `@apollo/server` 4.13.0 (en fin de vida desde el 26/01/2026). Los avisos de `npm audit` se documentan como riesgo aceptado en el `design.md` de `servidor-graphql`. | Trabajo académico que corre en Docker local, sin exposición pública. Migrar a 5.x requiere cambiar la integración con Express (`@as-integrations/express4`) y revisar los tests y la verificación de CSRF (dec. 34), con 8 días de margen. `mergeDeep` de `@graphql-tools/utils` (GHSA-7mx3-vvmw-hjmv) se ejecuta solo al construir el servidor, con los resolvers propios, no con datos del cliente. `uuid` queda como dependencia sin uso de la parte afectada: Apollo solo usa `v4()` sin buffer, y el aviso GHSA-w5hq-g745-h8pq afecta a `v3()`, `v5()` y `v6()` con buffer. |
    | 38 | Introspección | Activa en desarrollo y apagada en producción, con `introspection: config.nodeEnv !== 'production'` explícito en `src/graphql/servidor.ts`. `config.nodeEnv` sale de `NODE_ENV`. En producción, `NODE_ENV` tiene que estar en `production`; sin esa variable la introspección queda activa. | Permite explorar el esquema en desarrollo, por ejemplo con Postman o curl. En producción expondría el mapa completo de la API (falla 25). |
    | 39 | `login` con alias en una operación (CA-10 de `sesion`) | `login` sigue siendo `Usuario!`. En una operación con varios `login` inválidos con alias, se ejecuta solo el primero: su error corta los siguientes y `data` queda en `null`. Ese `login` suma un intento fallido. El bloqueo a los 5 intentos fallidos se mantiene. Se corrige CA-10 de la spec de `sesion` en ese sentido. | Así lo ejecuta graphql-js con un campo de mutación no nulo (comprobado con graphql 16). Es lo más estricto: una operación nunca suma más de un intento fallido, y no hace falta cambiar el esquema, que es la fuente de verdad (falla 26). |
    | 40 | Cookie mal codificada en el login (dec. 32) | `crearSesion` borra la sesión anterior dentro de un `try/catch` que ignora solo `URIError`, el error de `leerCookies` ante una cookie mal codificada (por ejemplo `x=%`). Cualquier otro error se vuelve a lanzar. Quedan dos huecos: si la petición trae una cookie mal codificada junto con `sid`, en cualquier orden, la sesión anterior no se borra y sigue activa hasta que vence (30 minutos); y con una cookie así, toda ruta que lea la sesión responde 500: `GET /api/auth/yo`, `GET /api/auth/csrf-token`, GraphQL (`src/graphql/contexto.ts`) y las rutas REST que la leen a través de `src/middleware/auth.ts` o `src/middleware/csrf.ts`. La corrección de `leerCookies` queda pendiente, a definir por el grupo. | Sin el `try/catch`, la dec. 32 haría que el login por REST pasara de 200 a 500 con una cookie mal codificada, que puede ser ajena a la app. Los dos huecos salen de `leerCookies`, que es anterior a este change: corregirla cambia la lectura de cookies de toda la API y necesita su propio criterio en la spec y su test. |
    | 41 | Borrado de reseñas por REST | `DELETE /api/comentarios/:id` exige sesión y rol ADMIN: 401 sin sesión y 403 con otro rol. Leer y publicar por `/api/comentarios` no cambian hasta que el sitio use GraphQL; ahí se retira la ruta. | Por GraphQL solo ADMIN puede borrar, pero el REST dejaba borrar sin sesión (falla 18). Ni el sitio ni el panel usan el DELETE. Publicar queda abierto porque el formulario actual lo necesita: se acepta ese riesgo hasta la migración. |
    | 42 | Conteo y guardado del texto de reseña (dec. 24) | En `crearResena`, el texto tiene que tener al menos un carácter que no sea espacio y como máximo 500 en total, contando todo lo enviado, también los espacios de los extremos. Se cuenta en puntos de código Unicode y se guarda tal cual, sin recortar. El carácter nulo (U+0000) se rechaza. En todos los casos, `BAD_USER_INPUT`. Rige para GraphQL. | La dec. 24 no dice cómo contar ni qué guardar. Contar todo evita que el relleno con espacios saltee el límite (VUL-11) y coincide con `frontend-resenas`, que valida el valor completo. PostgreSQL no puede guardar el carácter nulo: sin este control, un dato del cliente terminaría en `INTERNAL_SERVER_ERROR`. |
    | 43 | Lista blanca de `probarConexion` | Solo se permite `proveedor.origen.com` y `127.0.0.1`, con comparación exacta. Otro valor: `BAD_USER_INPUT`, sin ejecutar nada. El ping tiene un tiempo máximo de 10 segundos; si lo supera, se corta y el motivo va en `error` de `ResultadoPing`. Rige para GraphQL. | La consigna pide lista blanca (falla 20), y el REST solo valida el formato. `proveedor.origen.com` es el ejemplo del panel; `127.0.0.1` permite probar sin salir a la red. `db` y `app` quedan afuera porque exponen la red interna. |
    | 44 | Sesiones al cambiar un rol | Un `cambiarRol` aceptado cierra todas las sesiones del usuario afectado, también si el rol pedido es el que ya tenía. Mientras exista el REST, `PUT /api/admin/usuarios/:id` cierra todas las sesiones del usuario afectado si se acepta y el rol guardado cambia de verdad; si el rol pedido es el actual, ese campo no cierra sesiones. Un rechazo no cierra ninguna. | El rol se lee de la sesión. Sin esto, quien pierde ADMIN lo conserva hasta que la sesión vence, a los 30 minutos (fallas 18 y 19). En el REST no se cierran con el mismo rol para no sacar a nadie cuando el panel manda un rol que ya estaba guardado, por ejemplo con la tabla desactualizada. |
    | 45 | Hash de la contraseña en el REST | `GET /api/admin/usuarios`, `PUT /api/admin/usuarios/:id` y `POST /api/admin/cambiar-contrasena` dejan de devolver `password`. Las rutas se mantienen. | El hash no tiene que salir del servidor (falla 11). El panel no usa ese campo. |
    | 46 | Período y cancelados en `reportePorOrigen` | `desde` y `hasta` son fechas `AAAA-MM-DD`, en hora de Argentina y con los dos días incluidos. Los pedidos cancelados suman. | La dec. 10 no fija el formato ni la zona, y la base guarda en UTC. Sumar los cancelados mantiene los números del REST. |
    | 47 | Cookies mal codificadas | `leerCookies` ignora solo la cookie que no se puede decodificar (`URIError`) y sigue leyendo las demás; cualquier otro error se vuelve a lanzar. Una `sid` mal codificada equivale a no tener sesión. Se quita el `try/catch` de `crearSesion`. Rige para GraphQL y REST. | Cierra los dos huecos de la dec. 40. Una cookie ajena a la app no tiene que impedir iniciar o cerrar sesión, ni dejar activa la sesión anterior (dec. 32). |
    | 48 | Falla 21: diagnóstico | Se mantiene `/api/_diagnostico` sin cambios (no se toca `debug.routes.ts`). Lo cubren dos tests de `tests/seguridad.test.ts`. Sin sesión, el endpoint no expone ningún secreto (`el endpoint de diagnóstico NO expone secretos`). Con sesión ADMIN responde 200 con una lista cerrada de campos (`mensaje`, `version` y `sistema`, con las claves `node`, `plataforma`, `arquitectura`, `memoria`, `uptime` y `pid`) y sin el nombre ni el valor de las variables de `.env.example` (`el diagnóstico NO expone secretos a un ADMIN`). Se mantiene mientras exista el REST; al retirarlo se quita, salvo que el grupo decida otra cosa. | Opción A: el TP4 ya lo protegía con el control de rol y no hace falta reescribir la ruta. El hueco que tenía esta decisión (faltaba probar qué ve un ADMIN) se cerró con el test de `6f80cec`. La lista cerrada hace fallar el test si la respuesta suma un campo, como un `env`. |
    | 49 | Límites de profundidad y costo | Profundidad máxima 6 por operación, con `BAD_USER_INPUT`. Costo máximo 1000, con `TOO_MANY_REQUESTS` (HTTP 429) y el mensaje fijo "La consulta supera el costo permitido.", que se suma a los de la dec. 30. Cada campo cuesta 1, y una lista con `limit` cuesta 1 + `limit` × el costo de sus campos (50 si se omite). La introspección no cuenta para ninguno de los dos. Se implementa en el change `limites-consulta`, sin dependencias nuevas. | Fallas 27 y 28. La consigna fija 6 para la profundidad y no fija un número para el costo. Con 100 se rechazaban la barra y tres listados del panel; con 1000 pasan (la barra cuesta 802) y se rechaza un listado de pedidos dentro de otro con los `limit` por defecto (2601). "Demasiados intentos. Probá más tarde." sería engañoso, porque reintentar la misma consulta no sirve. |
    | 50 | Orden de los pedidos en `Query.pedidos` | Solo `Query.pedidos` admite el argumento opcional `orden` del enum `OrdenPedido` (`ASC` o `DESC`). Si se omite o se envía `null`, se usa `DESC`. Se filtra, se ordena por ID numérico y luego se aplica `limit`. La dirección en SQL se elige entre dos valores fijos permitidos (`ASC` y `DESC`), sin interpolar directamente entradas del usuario. `Mesa.pedidos` conserva sus argumentos y el orden descendente. La barra usa `ASC` y `limit: 50` en los alias para `PENDIENTE` y `EN_PREPARACION`. Al alcanzar 50 en una columna, avisa que podría haber más pedidos en ese estado. El objetivo de hasta cuatro consultas SQL del grafo por operación `ConsultarBarra` queda pendiente de medición con DataLoader. | El valor predeterminado conserva el comportamiento del panel y de las consultas existentes. Ordenar antes de limitar permite a la barra priorizar los pedidos de menor ID que quedarían fuera al seleccionar los 50 más recientes de cada estado, sin agregar paginación ni cambiar los límites de las dec. 9 y 49. |
    | 51 | Versión mínima de Node | Elevar `engines.node` de `^22.12.0` a `^22.22.2`. Se mantiene Node 22 y la imagen `node:22-alpine`. Se comprobará el runtime efectivo en Docker. | Las dependencias transitivas de GraphQL Code Generator requieren versiones superiores a Node 22.12. Además, npm 12.2.0 requiere Node 22.22.2 dentro de la rama 22. Cambio autorizado por el equipo. |
    | 52 | Seguridad de las dependencias de GraphQL Code Generator | Mantener Codegen CLI 7.4.6, TypeScript 6.1.2 y TypeScript Resolvers 6.1.1. Evaluar un override específico de `minimatch` 11.0.15 para `graphql-config` 5.1.8. Su aceptación queda condicionada a la compatibilidad funcional y la auditoría posterior. | La instalación inicial introdujo los avisos GHSA-g3hv-75wg-m249 y GHSA-c859-jr93-m5j4. Se evita ejecutar npm audit fix --force y modificar dependencias fuera del alcance aprobado. Propuesta autorizada por el equipo. |
    | 53 | Reglas comunes de los reportes | Rigen para `facturacion`, `cantidadVendidaPorTipo`, `masVendido` y `ticketPromedio`. `desde` y `hasta` siguen la dec. 46: fechas `AAAA-MM-DD`, en hora de Argentina y con los dos días incluidos. Los pedidos cancelados suman. Los importes se redondean al entero más cercano, y `ticketPromedio` es 0 si no hay pedidos. Si `masVendido` tiene un empate, devuelve el producto de menor id. `cantidadVendidaPorTipo` no incluye los tipos sin ventas y ordena por unidades, de mayor a menor; si empatan, por tipo. | La dec. 27 agrega los filtros, pero no fija estas reglas, y la dec. 46 rige solo para `reportePorOrigen`. Así los cinco reportes cuentan los mismos pedidos y coinciden con el REST. Sin el desempate, el más vendido podía cambiar entre consultas iguales. |
    | 54 | Contraseñas y edición de usuarios | Rigen para `cambiarMiContrasena` y `actualizarUsuario` y, mientras exista el REST, para `POST /api/admin/cambiar-contrasena` y `PUT /api/admin/usuarios/:id`, porque van en el service. Una contraseña nueva tiene de 8 a 72 bytes en UTF-8, al menos una letra y un dígito, y no puede ser igual al usuario, sin distinguir mayúsculas, ni a la contraseña actual, que se compara con el hash guardado. Si no cumple: `BAD_USER_INPUT` con el mensaje fijo de la dec. 30. Cambiar la propia contraseña cierra todas las sesiones del usuario, incluida la actual: la respuesta llega igual y la siguiente petición ya no tiene sesión. `actualizarUsuario` cierra las sesiones del usuario afectado si cambia `usuario`, `nombre` o la contraseña, y se permite sobre el propio ADMIN con la misma regla. `input` vacío, `usuario` vacío o `null` y `usuario` repetido: `BAD_USER_INPUT`. Un `nombre` vacío o `null` se guarda como `null`. `cambiarMiContrasena` no pide la contraseña actual. | bcrypt usa solo los primeros 72 bytes: contar caracteres dejaría pasar contraseñas que se recortan sin aviso. La sesión guarda una copia del usuario y del nombre, igual que del rol (dec. 44), y una contraseña cambiada tiene que dejar afuera a quien conocía la anterior. Pedir la contraseña actual exige cambiar el esquema y queda pendiente de una spec aprobada. |
    | 55 | Datos de producto | Rigen para `crearProducto` y `actualizarProducto` y, mientras exista el REST, para `POST` y `PUT /api/admin/productos`, porque van en el service. El `nombre` se recorta con los espacios de los extremos antes de validar y se guarda recortado. No puede quedar vacío ni ser igual al de otro producto sin distinguir mayúsculas (`lower(nombre) = lower($1)`, sin contar el propio producto al actualizar). `precioBase` es un entero de 1 a 99.999.999 y `precioPorGramo`, un entero de 0 a 99.999.999. `gramosCafe` es un entero de 0 a 2.147.483.647 o `null`. `variedad` es `Brasil`, `Colombia`, `Etiopía` o `null`. En el REST, `tipo` es `espresso`, `filtrado` o `pasteleria`. Un nombre repetido responde 409 en el REST y `BAD_USER_INPUT` por GraphQL. Cualquier otro rechazo responde 400 en el REST y `BAD_USER_INPUT` por GraphQL. Ningún rechazo cambia datos. La baja sigue siendo lógica (`activo = false`). | Las columnas de precio son `NUMERIC(10, 2)` y `gramos` es `INTEGER`, y el esquema los expone como `Int`. Un decimal, un valor fuera de rango, o un tipo o una variedad desconocidos terminaría en `INTERNAL_SERVER_ERROR`. La pastelería usa `precioPorGramo` 0. Recortar y comparar sin distinguir mayúsculas evita nombres que solo difieren en espacios o mayúsculas. El 409 conserva la respuesta que el REST ya daba para un nombre repetido. |
    | 56 | Base aislada, reset y seed para testing | Se utilizará una base PostgreSQL exclusiva de testing, con un usuario dedicado sin privilegios sobre las bases de desarrollo y producción. Las mutaciones `resetear` y `sembrar` se definirán en una extensión del SDL disponible exclusivamente con `NODE_ENV=test`, sin modificar el esquema de producción. Antes de ejecutar operaciones de escritura de reset o seed se comprobarán explícitamente la configuración y la identidad efectiva de la base y del usuario conectado. El reset limpiará los datos y las sesiones de prueba; el seed cargará datos reproducibles. El entorno de testing no deberá exponerse públicamente. Se mantendrá el aislamiento de Vitest y la compatibilidad con PostgreSQL local y Docker. | La consigna exige reset y seed antes de cada recorrido E2E y que las mutaciones no existan en producción. El aislamiento evita modificar accidentalmente datos reales y permite ejecutar pruebas reproducibles sin depender de la base de desarrollo. |
    
    ## Notas para el README (Lo voy a agregar al readme cuando lo dejemos mas preparado)
    
    - La consigna menciona el stock del panel, pero el TP4 no tiene esa columna. Se decidió no agregarla.
    - `probarConexion` devuelve `ResultadoPing` en lugar de `Boolean!`, para que el panel siga mostrando la salida del comando.
    - El panel de administración conserva sus funciones. Las operaciones que no están en la consigna exigen rol ADMIN.
    - `reportes` no tenía control de rol en el TP4. Ahora lo tiene: es una corrección nueva.
    - Las colecciones tienen `limit` con máximo 100 (falla 28).
    - Los estados de pedido se traducen entre la base (en minúsculas y español) y el enum de GraphQL.
    openspec\changes\reserva-exclusiva-testing\tasks.md
    openspec\changes\reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md
    openspec\changes\reserva-exclusiva-testing\proposal.md
    openspec\changes\reserva-exclusiva-testing\design.md
    openspec\changes\base-testing\tasks.md
    openspec\changes\base-testing\specs\base-testing\spec.md
    openspec\changes\base-testing\proposal.md
    openspec\changes\base-testing\design.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\tasks.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\proposal.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\design.md
    openspec\changes\fixtures-usuario-uuid-externo\tasks.md
    openspec\changes\fixtures-usuario-uuid-externo\design.md
    openspec\changes\fixtures-usuario-uuid-externo\proposal.md
    openspec\changes\fixtures-usuario-uuid-externo\specs\testing-infrastructure\spec.md
    ✓ • 305ms

## Activity

    $ Get-Content -Encoding utf8 tests/usuario-exclusivo.ts,src/db.ts
    import { randomBytes } from 'node:crypto';
    import bcrypt from 'bcryptjs';
    import type { PoolClient, PoolConfig } from 'pg';
    import { pool } from '../src/db';
    import { validarEntornoTesting } from '../src/testing/arranque';
    import { verificarPrivilegiosTesting } from '../src/testing/aislamiento';
    import type { Rol } from '../src/tipos';
    
    type Identidad = { id: number; username: string };
    type UsuarioExclusivo = Readonly<Identidad & { password: string }>;
    
    async function conConexionVerificada(operacion: (cliente: PoolClient) => Promise<void>) {
      const { host, database, usuario } = validarEntornoTesting(process.env);
      const port = Number(process.env.DB_PORT);
      function comprobarDestino(destino: Pick<PoolConfig, 'host' | 'port' | 'database' | 'user'>) {
        if (destino.host !== host || destino.port !== port ||
            destino.database !== database || destino.user !== usuario) {
          throw new Error('Destino de pruebas no autorizado.');
        }
      }
    
      comprobarDestino(pool.options);
      const cliente = await pool.connect();
      let descartar = true;
      try {
        comprobarDestino(cliente);
        await verificarPrivilegiosTesting(cliente, database, usuario);
        await operacion(cliente);
        descartar = false;
      } finally {
        cliente.release(descartar);
      }
    }
    
    // Los errores de PostgreSQL pueden incluir la fila completa en detail.
    function errorDeFixture(error: unknown, etapa: string): unknown {
      return error instanceof Error && ('code' in error || 'detail' in error)
        ? new Error(`Falló la operación de ${etapa} del usuario de prueba.`)
        : error;
    }
    
    /** El caso debe retirar sus sesiones y demás dependencias antes de devolver el control. */
    export async function conUsuarioExclusivo(
      rol: Rol,
      caso: (usuario: UsuarioExclusivo) => Promise<void>,
      opciones?: Readonly<{ uuid: string }>
    ): Promise<void> {
      let username: string;
    
      if (opciones === undefined) {
        username = 'fx_' + randomBytes(14).toString('hex');
      } else {
        const formatoUuid =
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    
        if (
          typeof opciones !== 'object' ||
          opciones === null ||
          Array.isArray(opciones) ||
          typeof opciones.uuid !== 'string' ||
          opciones.uuid.length !== 36 ||
          !formatoUuid.test(opciones.uuid)
        ) {
          throw new Error('UUID externo de prueba inválido.');
        }
    
        username = 'fx_' + opciones.uuid;
      }
    
      if (username.length > 39) {
        throw new Error('Longitud de la marca de prueba inválida.');
      }
      const password = randomBytes(24).toString('base64url');
      const hash = await bcrypt.hash(password, 12);
      const errores: unknown[] = [];
      let id: number | undefined;
      let altaIntentada = false;
    
      async function crear(cliente: PoolClient) {
        const previa = await cliente.query('SELECT id FROM usuarios WHERE username = $1', [username]);
        if (previa.rows.length) throw new Error('Nombre de prueba ocupado.');
    
        altaIntentada = true;
        const alta = await cliente.query<{ id: number }>(
          `INSERT INTO usuarios (username, password, rol, nombre)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [username, hash, rol, 'Usuario de prueba']
        );
        if (alta.rows.length !== 1 || !Number.isSafeInteger(alta.rows[0].id)) {
          throw new Error('Alta sin identificador inequívoco.');
        }
        id = alta.rows[0].id;
      }
    
      async function limpiar(cliente: PoolClient) {
        // Si se perdió la respuesta, el hash con sal propia distingue el alta de una
        // inserción concurrente. Nunca se recupera por nombre solamente.
        const { rows } = await cliente.query<Identidad>(
          'SELECT id, username FROM usuarios WHERE username = $1 AND password = $2',
          [username, hash]
        );
        const propia = rows[0];
        if (rows.length !== 1 || !Number.isSafeInteger(propia.id) ||
            propia.username !== username || (id !== undefined && propia.id !== id)) {
          throw new Error('No se pudo confirmar la propiedad del usuario de prueba.');
        }
        const baja = await cliente.query(
          'DELETE FROM usuarios WHERE id = $1 AND username = $2 AND password = $3',
          [propia.id, username, hash]
        );
        const residuos = await cliente.query(
          'SELECT id FROM usuarios WHERE id = $1 OR username = $2', [propia.id, username]
        );
        if (baja.rowCount !== 1 || residuos.rows.length) {
          throw new Error('No se confirmó la eliminación del usuario de prueba.');
        }
      }
    
      try {
        try {
          await conConexionVerificada(crear);
        } catch (error) {
          // Una violación de unicidad confirma que el INSERT no creó una fila.
          if (error instanceof Error && 'code' in error && error.code === '23505') {
            altaIntentada = false;
          }
          errores.push(errorDeFixture(error, 'alta'));
        }
        if (id !== undefined && !errores.length) await caso({ id, username, password });
      } catch (error) {
        errores.push(error);
      } finally {
        if (altaIntentada) {
          try {
            await conConexionVerificada(limpiar);
          } catch (error) {
            errores.push(errorDeFixture(error, 'limpieza'));
          }
        }
      }
      if (errores.length === 1) throw errores[0];
      if (errores.length) throw new AggregateError(errores, 'Fallaron el caso y su limpieza.');
    }
    import { Pool, type QueryResult, type QueryResultRow } from 'pg';
    import config from './config';
    import { fijarProveedorReservado } from './testing/proveedor-conexiones-reservadas';
    
    export const pool = fijarProveedorReservado() ?? new Pool({
      host: config.db.host,
      port: config.db.port,
      database: config.db.database,
      user: config.db.user,
      password: config.db.password,
      max: 10,
      idleTimeoutMillis: 30000,
    });
    
    pool.on('error', (err) => {
      if (config.nodeEnv === 'test') console.error('[db] Error en el pool de pruebas.');
      else console.error('[db] error inesperado en el pool:', err.message);
    });
    
    /**
     * Ejecuta una consulta y devuelve el resultado de `pg`.
     * @param text   Consulta SQL (preferiblemente parametrizada: $1, $2, ...)
     * @param params Valores de los parámetros
     *
     * El tipo `T` describe la forma de cada fila: `db.query<Producto>(...)`.
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    export async function query<T extends QueryResultRow = any>(
      text: string,
      params: unknown[] = []
    ): Promise<QueryResult<T>> {
      return pool.query<T>(text, params);
    }
    ✓ • 311ms

## Activity

    $ Get-Content -Encoding utf8 tests/vitest/reserva-proveedor-db.vitest.test.ts
    import { EventEmitter } from 'node:events';
    import { expect, expectTypeOf, it, vi } from 'vitest';
    import type { PoolConfig, QueryResult, QueryResultRow } from 'pg';
    import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    import type { ContextoOperaciones } from '../../src/testing/operaciones-reserva';
    import type { ClienteProveedorReservado, InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    
    type Fila = { etiqueta: string; cantidad: number };
    
    const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
    const ruta = { host: '127.0.0.1', puerto: 15432 };
    const usuario = 'origen_test_app';
    const contexto: ContextoOperaciones = {
      ejecucion: 'ejecucion-simulada', participante: 'proceso-simulado', destino, ruta, usuario, capacidades: ['peticion'],
    };
    const catalogo: EstadoPrivilegiosTesting = {
      database: destino.base, username: usuario, session_username: usuario, superuser: false,
      createdb: false, createrole: false, replication: false, bypassrls: false,
      heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
    };
    const consulta = '/* consulta simulada */ WITH fila AS (SELECT $1 AS etiqueta, $2 AS cantidad) SELECT * FROM fila';
    const parametros = [{ etiqueta: 'dato simulado' }, 7];
    const comandoCommit = '/* confirma la transacción simulada */\nCOMMIT';
    
    function resultado(etiqueta: string): QueryResult<Fila> {
      return {
        rows: [{ etiqueta, cantidad: 7 }], rowCount: 1, command: 'SELECT', oid: 0,
        fields: [
          { name: 'etiqueta', tableID: 0, columnID: 0, dataTypeID: 25, dataTypeSize: -1, dataTypeModifier: -1, format: 'text' },
          { name: 'cantidad', tableID: 0, columnID: 0, dataTypeID: 23, dataTypeSize: 4, dataTypeModifier: -1, format: 'text' },
        ],
      };
    }
    
    async function preparar(opciones: {
      modo?: 'development' | 'test';
      reservado?: boolean;
      acreditado?: boolean;
      capacidades?: ContextoOperaciones['capacidades'];
      catalogo?: EstadoPrivilegiosTesting;
    } = {}) {
      vi.resetModules();
      const modo = opciones.modo ?? 'test';
      const habitual: string[] = [];
      const eventos: string[] = [];
      const configuraciones: PoolConfig[] = [];
      const envios: { id: string; sql: string; parametros: readonly unknown[] }[] = [];
      const liberaciones: { id: string; descartar: boolean }[] = [];
      const respuestaHabitual = resultado('habitual');
      const respuestaReservada = resultado('reservada');
      const perdida = new AbortController();
      const contextoEfectivo = { ...contexto, capacidades: opciones.capacidades ?? contexto.capacidades };
      let serial = 0;
      let clienteDeCatalogo: string | undefined;
      let autorizado: string | undefined;
      let perderEnComprobacion = false;
    
      class PoolHabitualSimulado extends EventEmitter {
        constructor(configuracion: PoolConfig) {
          super();
          configuraciones.push(configuracion);
          habitual.push('construir');
        }
    
        async query(sql: string, valores: readonly unknown[] = []) {
          habitual.push('consultar');
          envios.push({ id: 'habitual', sql, parametros: valores });
          return respuestaHabitual;
        }
    
        async connect() {
          habitual.push('prestar');
          return {
            query: (sql: string, valores?: readonly unknown[]) => this.query(sql, valores),
            release: () => { habitual.push('devolver'); },
          };
        }
    
        async end() { habitual.push('cerrar'); }
      }
    
      vi.doMock('pg', () => ({ Pool: PoolHabitualSimulado, default: { Pool: PoolHabitualSimulado } }));
      vi.doMock('../../src/config', () => ({ default: {
        nodeEnv: modo,
        db: { host: ruta.host, port: ruta.puerto, database: destino.base, user: usuario },
      } }));
    
      const clientes: ClienteProveedorReservado[] = [];
      const proveedor: InstalacionProveedorReservado = {
        contexto: contextoEfectivo,
        proposito: 'peticion',
        async acreditarParticipante(solicitado) {
          eventos.push('acreditar');
          expect(solicitado).toEqual(contextoEfectivo);
          return opciones.acreditado ?? true;
        },
        puertos: {
          sesion: {
            perdida: perdida.signal,
            async comprobar(solicitud) {
              expect(solicitud.contexto).toEqual(contextoEfectivo);
              expect(solicitud.proposito).toBe('peticion');
              expect(clienteDeCatalogo).toBeDefined();
              eventos.push(`autorizar:${clienteDeCatalogo}`);
              autorizado = clienteDeCatalogo;
              clienteDeCatalogo = undefined;
              if (perderEnComprobacion) perdida.abort('canal');
              return 'vigente';
            },
            invalidar(motivo) { eventos.push(`invalidar:${motivo}`); },
          },
          retenerBarrera(motivo) { eventos.push(`retener:${motivo}`); },
          diagnosticar(codigo) { eventos.push(`diagnosticar:${codigo}`); },
        },
        async adquirir() {
          const id = `cliente-${++serial}`;
          eventos.push(`adquirir:${id}`);
          const cliente: ClienteProveedorReservado = {
            async identificar() { eventos.push(`identificar:${id}`); return { destino, ruta }; },
            async consultarCatalogo(sql) {
              expect(sql).toContain('pg_catalog.pg_roles');
              expect(sql).toContain('session_user');
              eventos.push(`catalogo:${id}`);
              clienteDeCatalogo = id;
              return { rows: [opciones.catalogo ?? catalogo] };
            },
            async query<R extends QueryResultRow>(sql: string, valores: readonly unknown[]) {
              envios.push({ id, sql, parametros: valores });
              expect(perdida.signal.aborted).toBe(false);
              expect(autorizado).toBe(id);
              autorizado = undefined;
              eventos.push(`enviar:${id}`);
              // El doble solo devuelve Fila para las consultas de esta prueba.
              return respuestaReservada as unknown as QueryResult<R>;
            },
            liberar(descartar) {
              eventos.push(`liberar:${id}`);
              liberaciones.push({ id, descartar });
            },
          };
          clientes.push(cliente);
          return cliente;
        },
      };
    
      if (opciones.reservado !== false) {
        const { instalarProveedorReservado } = await import('../../src/testing/proveedor-conexiones-reservadas');
        instalarProveedorReservado(proveedor);
      }
      const db = await import('../../src/db');
      return {
        db, habitual, configuraciones, eventos, envios, liberaciones, clientes, respuestaHabitual, respuestaReservada,
        perder: () => perdida.abort('canal'), perderAlAutorizar: () => { perderEnComprobacion = true; },
      };
    }
    
    function comprobarOrden(eventos: readonly string[], pasos: readonly string[]) {
      let posicion = -1;
      for (const paso of pasos) {
        const siguiente = eventos.indexOf(paso, posicion + 1);
        expect(siguiente, `Falta ${paso} después de los pasos previos`).toBeGreaterThan(posicion);
        posicion = siguiente;
      }
    }
    
    it.each(['development', 'test'] as const)('CA-9: sin proveedor conserva el pool habitual en modo %s', async modo => {
      // Una señal de entorno no convierte la entrada histórica en un recorrido reservado.
      vi.stubEnv('NODE_ENV', modo);
      vi.stubEnv('TEST_RESERVA', '1');
      const caso = await preparar({ modo, reservado: false });
      expect(await caso.db.query<Fila>(consulta, parametros)).toBe(caso.respuestaHabitual);
      const prestado = await caso.db.pool.connect();
      expect(await prestado.query<Fila>(consulta, parametros)).toBe(caso.respuestaHabitual);
      prestado.release();
      expect(caso.habitual).toEqual(['construir', 'consultar', 'prestar', 'consultar', 'devolver']);
      expect(caso.configuraciones).toEqual([expect.objectContaining({
        host: ruta.host, port: ruta.puerto, database: destino.base, user: usuario, max: 10, idleTimeoutMillis: 30000,
      })]);
      expect(caso.eventos).toEqual([]);
    });
    
    it('CA-6/CA-9: instalar antes de evaluar db.ts evita construir el pool habitual', async () => {
      const caso = await preparar();
      expect(caso.configuraciones).toEqual([]);
      expect(caso.habitual).toEqual([]);
      expect(caso.envios).toEqual([]);
    });
    
    it.each(['db.query', 'pool.query'] as const)('CA-9: %s devuelve el resultado tipado y conserva los parámetros en el cliente validado', async entrada => {
      const caso = await preparar();
      const obtenido = entrada === 'db.query'
        ? await caso.db.query<Fila>(consulta, parametros)
        : await caso.db.pool.query<Fila>(consulta, parametros);
    
      expectTypeOf(obtenido).toEqualTypeOf<QueryResult<Fila>>();
      expect(obtenido).toBe(caso.respuestaReservada);
      expect(caso.envios).toEqual([{ id: 'cliente-1', sql: consulta, parametros }]);
      expect(caso.envios[0].parametros[0]).toBe(parametros[0]);
      comprobarOrden(caso.eventos, [
        'acreditar', 'adquirir:cliente-1', 'identificar:cliente-1', 'catalogo:cliente-1',
        'autorizar:cliente-1', 'enviar:cliente-1', 'liberar:cliente-1',
      ]);
      expect(caso.liberaciones).toEqual([{ id: 'cliente-1', descartar: false }]);
      expect(caso.habitual).toEqual([]);
    });
    
    it('CA-9: el préstamo conserva un cliente efectivo y revalida BEGIN, la operación y COMMIT', async () => {
      const caso = await preparar();
      const prestado = await caso.db.pool.connect();
      await prestado.query('BEGIN');
      const obtenido = await prestado.query<Fila>(consulta, parametros);
      await prestado.query(comandoCommit);
      expectTypeOf(obtenido).toEqualTypeOf<QueryResult<Fila>>();
      expect(obtenido).toBe(caso.respuestaReservada);
      expect(caso.clientes).toHaveLength(1);
      expect(prestado).not.toBe(caso.clientes[0]);
      expect(prestado.query).not.toBe(caso.clientes[0].query);
      expect(prestado).not.toHaveProperty('cliente');
      expect(prestado).not.toHaveProperty('connection');
      expect(caso.envios).toEqual([
        { id: 'cliente-1', sql: 'BEGIN', parametros: [] },
        { id: 'cliente-1', sql: consulta, parametros },
        { id: 'cliente-1', sql: comandoCommit, parametros: [] },
      ]);
      const comprobaciones = ['identificar:cliente-1', 'catalogo:cliente-1', 'autorizar:cliente-1', 'enviar:cliente-1'];
      expect(caso.eventos.filter(evento => comprobaciones.includes(evento))).toEqual([
        ...comprobaciones, ...comprobaciones, ...comprobaciones,
      ]);
      expect(caso.liberaciones).toEqual([]);
      prestado.release();
      expect(caso.liberaciones).toEqual([{ id: 'cliente-1', descartar: false }]);
      expect(caso.habitual).toEqual([]);
    });
    
    it('CA-10: la invalidación corta las consultas y préstamos nuevos sin volver al pool habitual', async () => {
      const caso = await preparar();
      await caso.db.query(consulta, parametros);
      caso.perder();
      await expect(caso.db.query(consulta, parametros)).rejects.toThrow();
      await expect(caso.db.pool.query(consulta, parametros)).rejects.toThrow();
      await expect(caso.db.pool.connect()).rejects.toThrow();
      expect(caso.clientes).toHaveLength(1);
      expect(caso.envios).toEqual([{ id: 'cliente-1', sql: consulta, parametros }]);
      expect(caso.habitual).toEqual([]);
    });
    
    it('CA-10: la pérdida durante la autorización de COMMIT bloquea el envío y descarta el préstamo una sola vez', async () => {
      const caso = await preparar();
      const prestado = await caso.db.pool.connect();
      await prestado.query('BEGIN');
      caso.perderAlAutorizar();
      try {
        await expect(prestado.query(comandoCommit)).rejects.toThrow();
        await expect(prestado.query(consulta, parametros)).rejects.toThrow();
      } finally {
        prestado.release();
      }
      expect(caso.eventos.filter(evento => evento === 'autorizar:cliente-1')).toHaveLength(2);
      expect(caso.eventos).toContain('invalidar:canal');
      expect(caso.envios).toEqual([{ id: 'cliente-1', sql: 'BEGIN', parametros: [] }]);
      expect(caso.liberaciones).toEqual([{ id: 'cliente-1', descartar: true }]);
      expect(caso.habitual).toEqual([]);
    });
    
    it('CA-8: descarta un cliente efectivo cuya identidad de sesión no coincide y no usa el pool habitual', async () => {
      const caso = await preparar({ catalogo: { ...catalogo, session_username: 'otro-rol' } });
      await expect(caso.db.query(consulta, parametros)).rejects.toThrow();
      expect(caso.eventos).toContain('catalogo:cliente-1');
      expect(caso.eventos).toContain('invalidar:conexion-incompatible');
      expect(caso.envios).toEqual([]);
      expect(caso.liberaciones).toEqual([{ id: 'cliente-1', descartar: true }]);
      expect(caso.habitual).toEqual([]);
    });
    
    it('CA-3/CA-9: un proveedor reservado sin acreditación rechaza consultas y préstamos pese al entorno test', async () => {
      vi.stubEnv('NODE_ENV', 'test');
      vi.stubEnv('TEST_RESERVA', '1');
      const caso = await preparar({ acreditado: false });
      await expect(caso.db.query(consulta, parametros)).rejects.toThrow();
      await expect(caso.db.pool.connect()).rejects.toThrow();
      expect(caso.eventos).toContain('acreditar');
      expect(caso.clientes).toEqual([]);
      expect(caso.envios).toEqual([]);
      expect(caso.habitual).toEqual([]);
    });
    
    it('CA-9: deniega un propósito sin capacidad aunque el SQL parezca una lectura', async () => {
      const caso = await preparar({ capacidades: ['persistencia'] });
      await expect(caso.db.query('SELECT 1')).rejects.toThrow();
      expect(caso.envios).toEqual([]);
      expect(caso.habitual).toEqual([]);
    });
    ✓ • 339ms

## Activity

    $ rg --files openspec | rg 'adopcion-reserva-migracion-funcional-tp4|fixtures-usuario-uuid-externo|reserva-exclusiva-testing|base-testing'
        rg -n 'envFile|bloque.*red' tests/vitest/reserva* scripts -g '*.ts' -g '*.mjs'
    openspec\changes\reserva-exclusiva-testing\tasks.md
    openspec\changes\reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md
    openspec\changes\reserva-exclusiva-testing\proposal.md
    openspec\changes\reserva-exclusiva-testing\design.md
    openspec\changes\base-testing\tasks.md
    openspec\changes\fixtures-usuario-uuid-externo\tasks.md
    openspec\changes\base-testing\specs\base-testing\spec.md
    openspec\changes\base-testing\proposal.md
    openspec\changes\base-testing\design.md
    openspec\changes\fixtures-usuario-uuid-externo\design.md
    openspec\changes\fixtures-usuario-uuid-externo\proposal.md
    openspec\changes\fixtures-usuario-uuid-externo\specs\testing-infrastructure\spec.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\design.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\tasks.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md
    openspec\changes\adopcion-reserva-migracion-funcional-tp4\proposal.md
    rg: tests/vitest/reserva*: El nombre de archivo, el nombre de directorio o la sintaxis de la etiqueta del volumen no son correctos. (os error 123)
    ✗ (1) • 400ms

## Activity

    $ $env:OPENSPEC_TELEMETRY='0'
        $env:DO_NOT_TRACK='1'
        openspec.cmd list --json
        openspec.cmd status --change adopcion-reserva-migracion-funcional-tp4 --json
        openspec.cmd instructions apply --change adopcion-reserva-migracion-funcional-tp4 --json
    {
      "changes": [
        {
          "name": "frontend-barra",
          "completedTasks": 7,
          "totalTasks": 15,
          "lastModified": "2026-12-23T04:09:33.347Z",
          "status": "in-progress"
        },
        {
          "name": "frontend-resenas",
          "completedTasks": 9,
          "totalTasks": 13,
          "lastModified": "2026-12-23T04:09:33.347Z",
          "status": "in-progress"
        },
        {
          "name": "frontend-admin",
          "completedTasks": 19,
          "totalTasks": 21,
          "lastModified": "2026-12-23T04:09:33.346Z",
          "status": "in-progress"
        },
        {
          "name": "catalogo-variedades",
          "completedTasks": 11,
          "totalTasks": 14,
          "lastModified": "2026-12-23T04:09:33.345Z",
          "status": "in-progress"
        },
        {
          "name": "cliente-graphql",
          "completedTasks": 16,
          "totalTasks": 18,
          "lastModified": "2026-12-23T04:09:33.345Z",
          "status": "in-progress"
        },
        {
          "name": "adopcion-reserva-migracion-funcional-tp4",
          "completedTasks": 0,
          "totalTasks": 24,
          "lastModified": "2026-12-23T03:35:37.676Z",
          "status": "in-progress"
        },
        {
          "name": "frontend-sesion",
          "completedTasks": 10,
          "totalTasks": 13,
          "lastModified": "2026-12-23T02:25:29.257Z",
          "status": "in-progress"
        },
        {
          "name": "frontend-carrito-pedidos",
          "completedTasks": 12,
          "totalTasks": 13,
          "lastModified": "2026-12-23T02:25:29.256Z",
          "status": "in-progress"
        },
        {
          "name": "frontend-catalogo",
          "completedTasks": 15,
          "totalTasks": 16,
          "lastModified": "2026-12-23T02:22:18.899Z",
          "status": "in-progress"
        },
        {
          "name": "adopcion-reserva-limpieza-pedidos",
          "completedTasks": 0,
          "totalTasks": 17,
          "lastModified": "2026-12-23T02:22:18.896Z",
          "status": "in-progress"
        },
        {
          "name": "reserva-exclusiva-testing",
          "completedTasks": 0,
          "totalTasks": 16,
          "lastModified": "2026-12-22T22:48:22.478Z",
          "status": "in-progress"
        },
        {
          "name": "fixtures-usuario-uuid-externo",
          "completedTasks": 8,
          "totalTasks": 9,
          "lastModified": "2026-12-22T20:40:57.319Z",
          "status": "in-progress"
        },
        {
          "name": "correccion-limpieza-pedidos-test",
          "completedTasks": 0,
          "totalTasks": 13,
          "lastModified": "2026-12-21T18:53:16.426Z",
          "status": "in-progress"
        },
        {
          "name": "migracion-tests-funcionales-tp4",
          "completedTasks": 0,
          "totalTasks": 18,
          "lastModified": "2026-12-21T18:17:38.609Z",
          "status": "in-progress"
        },
        {
          "name": "playwright-e2e",
          "completedTasks": 7,
          "totalTasks": 15,
          "lastModified": "2026-12-21T07:04:56.955Z",
          "status": "in-progress"
        },
        {
          "name": "migracion-csrf-token-graphql",
          "completedTasks": 7,
          "totalTasks": 18,
          "lastModified": "2026-12-21T05:26:13.845Z",
          "status": "in-progress"
        },
        {
          "name": "base-testing",
          "completedTasks": 34,
          "totalTasks": 36,
          "lastModified": "2026-12-20T23:50:43.942Z",
          "status": "in-progress"
        },
        {
          "name": "adaptacion-tests-tp4-csrf-graphql",
          "completedTasks": 0,
          "totalTasks": 19,
          "lastModified": "2026-12-20T23:37:33.109Z",
          "status": "in-progress"
        },
        {
          "name": "verificacion-autorizacion-campos",
          "completedTasks": 0,
          "totalTasks": 22,
          "lastModified": "2026-12-20T04:56:01.935Z",
          "status": "in-progress"
        },
        {
          "name": "probar-conexion-sin-shell",
          "completedTasks": 9,
          "totalTasks": 9,
          "lastModified": "2026-12-20T04:56:01.933Z",
          "status": "complete"
        },
        {
          "name": "login-tiempo-uniforme",
          "completedTasks": 18,
          "totalTasks": 18,
          "lastModified": "2026-12-20T04:56:01.930Z",
          "status": "complete"
        },
        {
          "name": "limpieza-pedidos-test",
          "completedTasks": 14,
          "totalTasks": 14,
          "lastModified": "2026-12-20T04:56:01.928Z",
          "status": "complete"
        },
        {
          "name": "imagenes-ruta",
          "completedTasks": 10,
          "totalTasks": 13,
          "lastModified": "2026-12-20T04:56:01.926Z",
          "status": "in-progress"
        },
        {
          "name": "csrf-admin-productos",
          "completedTasks": 9,
          "totalTasks": 9,
          "lastModified": "2026-12-20T04:56:01.921Z",
          "status": "complete"
        },
        {
          "name": "autorizacion-usuarios-rest-rol",
          "completedTasks": 0,
          "totalTasks": 18,
          "lastModified": "2026-12-20T04:56:01.917Z",
          "status": "in-progress"
        },
        {
          "name": "infra-testing",
          "completedTasks": 8,
          "totalTasks": 15,
          "lastModified": "2026-12-17T20:33:24.019Z",
          "status": "in-progress"
        }
      ],
      "root": {
        "path": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "source": "nearest"
      }
    }
    {
      "changeName": "adopcion-reserva-migracion-funcional-tp4",
      "schemaName": "spec-driven",
      "planningHome": {
        "kind": "repo",
        "root": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4",
        "changesDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes",
        "defaultSchema": "spec-driven"
      },
      "changeRoot": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4",
      "artifactPaths": {
        "proposal": {
          "outputPath": "proposal.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\proposal.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\proposal.md"
          ]
        },
        "specs": {
          "outputPath": "specs/**/*.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\specs\\**\\*.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\specs\\migracion-tests-funcionales-tp4\\spec.md"
          ]
        },
        "design": {
          "outputPath": "design.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\design.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\design.md"
          ]
        },
        "tasks": {
          "outputPath": "tasks.md",
          "resolvedOutputPath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "existingOutputPaths": [
            "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md"
          ]
        }
      },
      "isPlanningComplete": true,
      "isComplete": true,
      "applyRequires": [
        "tasks"
      ],
      "nextSteps": [
        "All planning artifacts are complete. Run openspec instructions apply --change \"adopcion-reserva-migracion-funcional-tp4\" --json to inspect implementation progress."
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
      "changeName": "adopcion-reserva-migracion-funcional-tp4",
      "changeDir": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4",
      "schemaName": "spec-driven",
      "contextFiles": {
        "proposal": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\proposal.md"
        ],
        "specs": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\specs\\migracion-tests-funcionales-tp4\\spec.md"
        ],
        "design": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\design.md"
        ],
        "tasks": [
          "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md"
        ]
      },
      "progress": {
        "total": 24,
        "complete": 0,
        "remaining": 24
      },
      "tasks": [
        {
          "id": "1",
          "description": "1.1 Revisar y aprobar proposal, design, spec y tasks antes de implementar la adopción.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 3
        },
        {
          "id": "2",
          "description": "1.2 Acordar la interfaz de usuarios exclusivos, sesiones y conexiones reservadas.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 4
        },
        {
          "id": "3",
          "description": "1.3 Acordar la selección Node, delegación, modo efectivo y compatibilidad con el runner global.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 5
        },
        {
          "id": "4",
          "description": "1.4 Coordinar con C los contratos de sesión, CSRF, hooks y ventanas exclusivas.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 6
        },
        {
          "id": "5",
          "description": "1.5 Integrar la especificación aprobada en dev.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 7
        },
        {
          "id": "6",
          "description": "2.1 Registrar RED auténtico de las nuevas regresiones de acreditación y selección.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 11
        },
        {
          "id": "7",
          "description": "2.2 Implementar el participante reservado y las guardas previas a efectos (CA-AM-1).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 12
        },
        {
          "id": "8",
          "description": "2.3 Verificar mediante RED y GREEN la preparación acreditada del catálogo y mesas (CA-AM-2).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 13
        },
        {
          "id": "9",
          "description": "3.1 Registrar RED de las incompatibilidades de usuarios exclusivos y sesiones.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 17
        },
        {
          "id": "10",
          "description": "3.2 Implementar la adaptación revisada sin debilitar las guardas (CA-AM-3).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 18
        },
        {
          "id": "11",
          "description": "3.3 Acreditar propiedad y retirada de sesiones incluso ante fallos (CA-AM-4).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 19
        },
        {
          "id": "12",
          "description": "3.4 Integrar el servidor privado y transporte GraphQL reservado (CA-AM-5).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 20
        },
        {
          "id": "13",
          "description": "3.5 Verificar las regresiones aisladas correspondientes.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 21
        },
        {
          "id": "14",
          "description": "4.1 Reutilizar los mecanismos existentes de propiedad y limpieza transaccional (CA-AM-6).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 25
        },
        {
          "id": "15",
          "description": "4.2 Verificar mediante RED y GREEN los caminos nuevos de fallo e incertidumbre (CA-AM-7).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 26
        },
        {
          "id": "16",
          "description": "4.3 Conectar los siete casos preparados sin modificar sus aserciones funcionales.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 27
        },
        {
          "id": "17",
          "description": "4.4 Verificar las regresiones aisladas y la preservación de las anteriores (CA-AM-8).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 28
        },
        {
          "id": "18",
          "description": "5.1 Revisar la implementación y comprobar typecheck y diff.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 32
        },
        {
          "id": "19",
          "description": "5.2 Integrar la selección y delegación previamente aprobadas (CA-AM-9).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 33
        },
        {
          "id": "20",
          "description": "5.3 Acreditar el perfil operativo, custodia, destino privado y selección exacta.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 34
        },
        {
          "id": "21",
          "description": "5.4 Ejecutar únicamente CA-1 a CA-7 y registrar sus primeros resultados auténticos.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 35
        },
        {
          "id": "22",
          "description": "5.5 Verificar limpieza, restauración lógica y cierre supervisado (CA-AM-10).",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 36
        },
        {
          "id": "23",
          "description": "5.6 Documentar evidencias, limitaciones y resultados en USO-DE-IA.md y documentación pertinente.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 37
        },
        {
          "id": "24",
          "description": "5.7 Completar la revisión e integración del cambio.",
          "done": false,
          "sourcePath": "D:\\Programas\\Programas\\Programacion VI\\trabajo-practico-4\\openspec\\changes\\adopcion-reserva-migracion-funcional-tp4\\tasks.md",
          "line": 38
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
    ✓ • 1.75s

## Activity

    $ Get-Content -Encoding utf8 src/testing/proveedor-conexiones-reservadas.ts
    import { EventEmitter } from 'node:events';
    import type { Pool, QueryResult, QueryResultRow } from 'pg';
    import { crearGuardaOperaciones } from './operaciones-reserva';
    import type {
      ConexionReservada, ContextoOperaciones, EvidenciaConexion, FuenteConexionReservada,
      MotivoPerdida, OperacionReservada, PropositoOperacion, PuertosOperaciones, RechazoSqlConfirmado,
    } from './operaciones-reserva';
    import type { EstadoPrivilegiosTesting } from './aislamiento';
    
    // Puerto interno. El cliente efectivo no se entrega al consumidor de db.ts.
    export interface ClienteProveedorReservado {
      identificar(): Promise<EvidenciaConexion | undefined>;
      consultarCatalogo(sql: string, parametros?: readonly unknown[]): Promise<{
        readonly rows: readonly EstadoPrivilegiosTesting[];
      }>;
      query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[]): Promise<QueryResult<Fila>>;
      liberar(descartar: boolean): void;
    }
    
    // Evidencia reservada al adaptador del cliente efectivo. Un error sin ella
    // sigue siendo incierto, aunque incluya un SQLSTATE.
    function rechazoConfirmado(error: unknown): RechazoSqlConfirmado | undefined {
      if (!(error instanceof Error) || !('evidencia' in error)) return undefined;
      const evidencia = error.evidencia;
      if (typeof evidencia === 'object' && evidencia !== null &&
        'estado' in evidencia && evidencia.estado === 'rechazo-sql-confirmado' &&
        'transaccion' in evidencia && evidencia.transaccion === 'abortada') {
        return { estado: 'rechazo-sql-confirmado', transaccion: 'abortada', error };
      }
    }
    
    export interface InstalacionProveedorReservado {
      readonly contexto: ContextoOperaciones;
      readonly puertos: PuertosOperaciones;
      // El bootstrap fija el propósito de esta entrada. El proveedor no lo deduce del SQL.
      readonly proposito: PropositoOperacion;
      // Confirmación del participante por el canal activo del bootstrap.
      acreditarParticipante(contexto: ContextoOperaciones): Promise<boolean>;
      adquirir(): Promise<ClienteProveedorReservado>;
    }
    
    let proveedor: Pool | undefined;
    let rutaFijada = false;
    
    export function instalarProveedorReservado(instalacion: InstalacionProveedorReservado): void {
      if (rutaFijada || proveedor) throw new Error('El proveedor de conexiones debe instalarse antes de cargar la base de datos.');
      proveedor = crearPoolReservado(instalacion);
    }
    
    export function fijarProveedorReservado(): Pool | undefined {
      rutaFijada = true;
      return proveedor;
    }
    
    export function crearPoolReservado(instalacion: InstalacionProveedorReservado): Pool {
      const { puertos, proposito } = instalacion;
      const contexto: ContextoOperaciones = Object.freeze({
        ...instalacion.contexto,
        destino: Object.freeze({ ...instalacion.contexto.destino }),
        ruta: Object.freeze({ ...instalacion.contexto.ruta }),
        capacidades: Object.freeze([...instalacion.contexto.capacidades]),
      });
      const sesion = puertos.sesion;
      const revocacion = new AbortController();
      const perdida = AbortSignal.any([sesion.perdida, revocacion.signal]);
      const prestamos = new Set<{ cerrar(): Promise<void> }>();
      let cerrado = false;
    
      function revocar(motivo: MotivoPerdida | 'conexion-incompatible'): void {
        if (revocacion.signal.aborted) return;
        revocacion.abort(motivo);
        sesion.invalidar(motivo);
      }
    
      const guarda = crearGuardaOperaciones(contexto, {
        sesion: {
          perdida,
          comprobar: solicitud => sesion.comprobar(solicitud),
          invalidar: revocar,
        },
        retenerBarrera: motivo => puertos.retenerBarrera(motivo),
        diagnosticar: codigo => puertos.diagnosticar(codigo),
      });
    
      function exigirVigencia(): void {
        if (cerrado || perdida.aborted) throw new Error('La reserva de pruebas ya no está vigente.');
      }
    
      async function acreditar(): Promise<void> {
        exigirVigencia();
        let acreditado: boolean;
        try {
          acreditado = await instalacion.acreditarParticipante(contexto);
        } catch {
          acreditado = false;
        }
        if (acreditado !== true) {
          try { revocar('canal'); } catch { /* La revocación local ya está registrada. */ }
          throw new Error('No se pudo acreditar el participante de pruebas.');
        }
        exigirVigencia();
        if (!contexto.capacidades.includes(proposito)) throw new Error('La operación no está autorizada en esta reserva.');
      }
    
      async function adquirir(via: FuenteConexionReservada['via']) {
        await acreditar();
        exigirVigencia();
        let efectivo: ClienteProveedorReservado;
        try {
          efectivo = await instalacion.adquirir();
        } catch {
          try { revocar('conexion-incompatible'); } catch { /* El proveedor sigue revocado. */ }
          throw new Error('No se pudo adquirir una conexión reservada.');
        }
    
        let envio: ((operacion: OperacionReservada) => Promise<void | RechazoSqlConfirmado>) | undefined;
        let turno = Promise.resolve();
        let activa = false;
        let cierreSolicitado = false;
        let descartarAlCerrar = false;
        let liberada = false;
        let requiereReversion = false;
    
        function liberarUnaVez(descartar: boolean): void {
          if (liberada) return;
          liberada = true;
          prestamos.delete(control);
          if (requiereReversion) {
            try {
              revocar('actividad');
              puertos.retenerBarrera('escritura-incierta');
            }
            finally { efectivo.liberar(true); }
            return;
          }
          efectivo.liberar(descartar || descartarAlCerrar || perdida.aborted);
        }
    
        function liberarDesdeFachada(): void {
          try {
            liberarUnaVez(false);
          } catch {
            try { revocar('actividad'); } catch { /* El proveedor sigue revocado. */ }
            try { puertos.retenerBarrera('cierre'); } catch { /* No se permite más trabajo aunque falle el aviso. */ }
            throw new Error('No se pudo devolver la conexión reservada.');
          }
        }
    
        function solicitarLiberacion(error?: boolean | Error): void {
          cierreSolicitado = true;
          descartarAlCerrar ||= !!error;
          if (!activa) liberarDesdeFachada();
        }
    
        const control = {
          async cerrar() {
            solicitarLiberacion(true);
            await turno;
          },
        };
    
        const adaptado: ConexionReservada = {
          identificar: () => efectivo.identificar(),
          query: (sql, parametros) => efectivo.consultarCatalogo(sql, parametros),
          async enviar(operacion) {
            if (!envio) throw new Error('No hay una operación reservada activa.');
            return envio(operacion);
          },
          async devolver(descartar) {
            if (descartar || via === 'pool-directo' || cierreSolicitado) liberarUnaVez(descartar);
          },
        };
    
        function query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []): Promise<QueryResult<Fila>> {
          if (typeof sql !== 'string' || !Array.isArray(parametros) || arguments.length > 2) {
            return Promise.reject(new Error('La conexión reservada requiere SQL y parámetros mediante promesas.'));
          }
          const valores = [...parametros];
          // No se entrelaza el catálogo de una consulta con el envío de otra del mismo préstamo.
          const pendiente = turno.then(async () => {
            if (liberada || cierreSolicitado) throw new Error('La conexión reservada ya fue devuelta.');
            activa = true;
            try {
              if (via !== 'pool-directo') await acreditar();
              exigirVigencia();
              let resultado: QueryResult<Fila> | undefined;
              let causa: unknown;
              envio = async operacion => {
                try { resultado = await efectivo.query<Fila>(operacion.sql, operacion.parametros); }
                catch (error) {
                  causa = error;
                  const rechazo = rechazoConfirmado(error);
                  if (rechazo) return rechazo;
                  throw error;
                }
              };
              const estado = await guarda.ejecutar({ proposito, sql, parametros: valores }, {
                via,
                async adquirir() { return adaptado; },
              });
              if (estado.estado === 'rechazo-sql-confirmado') {
                requiereReversion = true;
                throw estado.error;
              }
              if (estado.estado === 'incierta') throw new Error('No se pudo confirmar el resultado de la operación reservada.', { cause: causa });
              if (estado.estado !== 'confirmada' || resultado === undefined) throw new Error('La operación reservada fue rechazada.');
              requiereReversion = false;
              return resultado;
            } finally {
              envio = undefined;
              activa = false;
              if (!liberada && (via === 'pool-directo' || cierreSolicitado || perdida.aborted)) {
                descartarAlCerrar ||= perdida.aborted;
                liberarDesdeFachada();
              }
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
            throw new Error('La conexión reservada requiere SQL y parámetros mediante promesas.');
          }
          const valores = [...parametros];
          const prestado = await adquirir('pool-directo');
          return prestado.query<Fila>(sql, valores);
        },
        async connect() {
          if (arguments.length !== 0) throw new Error('La conexión reservada requiere préstamos mediante promesas.');
          return adquirir('prestamo');
        },
        async end() {
          cerrado = true;
          await Promise.all([...prestamos].map(prestamo => prestamo.cerrar()));
        },
      });
    
      // db.ts conserva el tipo histórico de pg. La fachada reservada solo ofrece los
      // métodos anteriores y el emisor local, sin exponer el cliente ni su transporte.
      return fachada as unknown as Pool;
    }
    ✓ • 162ms

## Activity

    $ Get-Content -Encoding utf8 tests/vitest/usuario-exclusivo.vitest.test.ts,tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts
    import { randomUUID } from 'node:crypto';
    import { afterEach, expect, it, vi } from 'vitest';
    import { conUsuarioExclusivo } from '../usuario-exclusivo';
    
    vi.mock('bcryptjs', () => ({ default: { hash: async () => 'hash-simulado' } }));
    
    type Fila = { id: number; username: string };
    type Consulta = (sql: string, valores?: unknown[]) => Promise<{ rows: Fila[]; rowCount: number }>;
    type Cliente = { query: Consulta; release(): void };
    const dobles = vi.hoisted(() => ({
      destino: { host: '127.0.0.1', port: 5432, database: 'origen_test', user: 'origen_test_app' },
      query: vi.fn<Consulta>(),
      connect: vi.fn<() => Promise<Cliente>>(),
      validar: vi.fn(),
      verificar: vi.fn(),
    }));
    vi.mock('../../src/db', () => ({ query: dobles.query, pool: { options: dobles.destino, connect: dobles.connect } }));
    vi.mock('../../src/testing/arranque', () => ({ validarEntornoTesting: dobles.validar }));
    vi.mock('../../src/testing/aislamiento', () => ({ verificarPrivilegiosTesting: dobles.verificar }));
    
    afterEach(() => { vi.unstubAllEnvs(); });
    
    function escenario() {
      vi.stubEnv('DB_PORT', String(dobles.destino.port));
      const filas = new Map<number, Fila>();
      const eventos: string[] = [];
      const opciones = {
        colision: false, residuo: false, falloBorrado: false, sinRespuesta: false,
        recuperacionAmbigua: false,
      };
      let siguiente = 1;
      const ejecutar: Consulta = async (sql, valores = []) => {
        const sentencia = sql.trim().replace(/\s+/g, ' ').toLowerCase();
        const resultado = (rows: Fila[]) => ({ rows, rowCount: rows.length });
        if (sentencia.startsWith('select password')) return resultado([]);
        const coincide = (fila: Fila) => {
          const condiciones = [...sentencia.matchAll(/\b(id|username)\s*=\s*\$(\d+)/g)];
          if (!condiciones.length) throw new Error('Consulta sin identidad parametrizada');
          return condiciones.every(([, campo, indice]) =>
            fila[campo as keyof Fila] === valores[Number(indice) - 1]);
        };
        if (sentencia.startsWith('insert into usuarios')) {
          const [username, hash] = valores;
          if (typeof username !== 'string') throw new Error('Falta username parametrizado');
          eventos.push('alta');
          if (opciones.colision) {
            filas.set(99, { id: 99, username });
            if (!sentencia.includes('do update')) {
              if (sentencia.includes('do nothing')) return resultado([]);
              throw Object.assign(new Error('Colisión'), { code: '23505' });
            }
            eventos.push('sobrescritura');
            return resultado([]);
          }
          if (hash === 'hash-simulado') eventos.push('hash');
          const fila = { id: siguiente++, username };
          filas.set(fila.id, fila);
          // Respuesta contradictoria del doble para probar el rechazo ante dos candidatos.
          if (opciones.recuperacionAmbigua) filas.set(99, { id: 99, username });
          if (opciones.sinRespuesta) throw new Error('Alta sin respuesta');
          return resultado(sentencia.includes('returning') ? [fila] : []);
        }
        const seleccion = [...filas.values()].filter(coincide);
        if (sentencia.startsWith('select')) {
          eventos.push('lectura');
          return resultado(seleccion);
        }
        if (sentencia.startsWith('delete from usuarios')) {
          eventos.push('baja');
          if (opciones.falloBorrado) throw new Error('Fallo de baja');
          if (!opciones.residuo) seleccion.forEach(fila => filas.delete(fila.id));
          return resultado(seleccion);
        }
        throw new Error('SQL inesperado');
      };
      dobles.query.mockImplementation(ejecutar);
      dobles.validar.mockImplementation(() => {
        eventos.push('configuración');
        return { host: dobles.destino.host, database: 'origen_test', usuario: 'origen_test_app' };
      });
      dobles.connect.mockImplementation(async () => {
        const cliente = { ...dobles.destino, query: vi.fn(ejecutar), release: vi.fn() };
        return cliente;
      });
      dobles.verificar.mockResolvedValue(undefined);
      return { filas, eventos, opciones };
    }
    
    it('CA-71: una colisión no autoriza actualizar ni retirar al usuario previo', async () => {
      const { opciones, filas, eventos } = escenario();
      opciones.colision = true;
      const caso = vi.fn(async () => {});
      const fallo = await conUsuarioExclusivo('barista', caso).catch(error => error);
      expect(eventos).not.toContain('sobrescritura');
      expect(eventos).not.toContain('baja');
      expect(filas.has(99)).toBe(true);
      expect(caso).not.toHaveBeenCalled();
      expect(fallo).toBeInstanceOf(Error);
    });
    
    it('CA-71/CA-72: dos casos superpuestos conservan identidades independientes', async () => {
      const { filas } = escenario();
      await conUsuarioExclusivo('barista', async primero => {
        await conUsuarioExclusivo('admin', async segundo => {
          expect(segundo.id).not.toBe(primero.id);
          expect(segundo.username).not.toBe(primero.username);
          expect(filas.size).toBe(2);
        });
        expect([...filas.keys()]).toEqual([primero.id]);
      });
      expect(filas.size).toBe(0);
    });
    
    it.each(['validar', 'verificar'] as const)('CA-2/CA-4: rechazo de %s antes de escribir', async guarda => {
      const { eventos } = escenario();
      dobles[guarda].mockImplementation(() => { throw new Error('Rechazo'); });
      const fallo = await conUsuarioExclusivo('admin', async () => {}).catch(error => error);
      expect(dobles[guarda]).toHaveBeenCalled();
      if (guarda === 'validar') expect(dobles.connect).not.toHaveBeenCalled();
      expect(eventos).not.toContain('alta');
      expect(fallo).toBeInstanceOf(Error);
      for (const conexion of dobles.connect.mock.results) {
        expect((await conexion.value).release).toHaveBeenCalledTimes(1);
      }
    });
    
    it('CA-5: cada escritura usa la conexión validada, con hash e id devuelto al insertar', async () => {
      const { eventos } = escenario();
      await conUsuarioExclusivo('barista', async () => {});
      expect(dobles.query.mock.calls.length).toBe(0);
      expect(eventos).toContain('hash');
      const escrituras: string[] = [];
      for (const conexion of dobles.connect.mock.results) {
        const cliente: Cliente = await conexion.value;
        const consultas = vi.mocked(cliente.query).mock;
        expect(cliente.release).toHaveBeenCalledTimes(1);
        consultas.calls.forEach(([sql], i) => {
          if (!/^\s*(insert|delete)/i.test(sql)) return;
          const n = escrituras.length;
          escrituras.push(sql);
          expect(dobles.verificar.mock.calls[n]?.[0] === cliente).toBe(true);
          expect(dobles.verificar.mock.calls[n]?.slice(1)).toEqual(['origen_test', 'origen_test_app']);
          expect(dobles.validar.mock.invocationCallOrder[n]).toBeLessThan(dobles.verificar.mock.invocationCallOrder[n]);
          expect(dobles.verificar.mock.invocationCallOrder[n]).toBeLessThan(consultas.invocationCallOrder[i]);
        });
      }
      expect(escrituras).toHaveLength(2);
      expect(escrituras[0]).toMatch(/returning\s+id/i);
      expect(escrituras[1]).toMatch(/\bid\s*=\s*\$\d/i);
    });
    
    it('CA-4/CA-5: si se revocan privilegios durante el caso, la limpieza no escribe', async () => {
      const { eventos, filas } = escenario();
      const rechazo = new Error('Privilegios revocados');
      const fallo: unknown = await conUsuarioExclusivo('admin', async () => {
        dobles.verificar.mockRejectedValue(rechazo);
      }).catch(error => error);
      expect(eventos).not.toContain('baja');
      expect(filas.size).toBe(1);
      expect(dobles.verificar).toHaveBeenCalledTimes(2);
      expect(fallo).toBeInstanceOf(Error);
      for (const conexion of dobles.connect.mock.results) {
        expect((await conexion.value).release).toHaveBeenCalledTimes(1);
      }
    });
    
    it('CA-71: la limpieza cubre un alta exclusiva que pierde la respuesta', async () => {
      const { filas, opciones, eventos } = escenario();
      opciones.sinRespuesta = true;
      const caso = vi.fn(async () => {});
      await expect(conUsuarioExclusivo('barista', caso)).rejects.toThrow('Alta sin respuesta');
      expect(caso).not.toHaveBeenCalled();
      expect(filas.size).toBe(0);
      expect(eventos.indexOf('lectura')).toBeGreaterThanOrEqual(0);
      expect(eventos.indexOf('lectura')).toBeLessThan(eventos.indexOf('alta'));
    });
    
    it('CA-71: sin respuesta y con dos candidatos conserva ambos y reporta la ambigüedad', async () => {
      const { filas, opciones, eventos } = escenario();
      opciones.sinRespuesta = true;
      opciones.recuperacionAmbigua = true;
      const caso = vi.fn(async () => {});
      const fallo: unknown = await conUsuarioExclusivo('barista', caso).catch(error => error);
      expect(caso).not.toHaveBeenCalled();
      expect(eventos).not.toContain('baja');
      expect([...filas.keys()]).toEqual([1, 99]);
      expect(eventos.slice(eventos.indexOf('alta') + 1)).toContain('lectura');
      expect(fallo).toBeInstanceOf(AggregateError);
      if (fallo instanceof AggregateError) {
        expect(fallo.errors[0]).toEqual(new Error('Alta sin respuesta'));
        expect(fallo.errors[1]).toBeInstanceOf(Error);
      }
    });
    
    it('CA-71: si el id conserva otro username, falla sin borrar', async () => {
      const { filas, eventos } = escenario();
      const ajena = { id: 1, username: randomUUID() };
      const fallo: unknown = await conUsuarioExclusivo('barista', async ({ id }) => {
        filas.set(id, { id, username: ajena.username });
      }).catch(error => error);
      expect(eventos).not.toContain('baja');
      expect([...filas.values()]).toEqual([ajena]);
      expect(fallo).toBeInstanceOf(Error);
    });
    
    it('CA-71: si el nombre pasa a otro id, falla sin borrar', async () => {
      const { filas, eventos } = escenario();
      const fallo = await conUsuarioExclusivo('barista', async ({ id, username }) => {
        filas.delete(id);
        filas.set(99, { id: 99, username });
      }).catch(error => error);
      expect(eventos).not.toContain('baja');
      expect(filas.has(99)).toBe(true);
      expect(fallo).toBeInstanceOf(Error);
    });
    
    it('CA-72: ante fallo del caso limpia y confirma la ausencia por relectura', async () => {
      const { filas, eventos } = escenario();
      const original = new Error('Fallo del caso');
      await expect(conUsuarioExclusivo('admin', async () => { throw original; })).rejects.toBe(original);
      expect(filas.size).toBe(0);
      expect(eventos.slice(-2)).toEqual(['baja', 'lectura']);
    });
    
    it('CA-72: falla si la baja informa éxito pero queda el usuario', async () => {
      const { opciones } = escenario();
      opciones.residuo = true;
      const fallo = await conUsuarioExclusivo('admin', async () => {}).catch(error => error);
      expect(fallo).toBeInstanceOf(Error);
    });
    
    it('CA-72: conserva el error original junto al de limpieza', async () => {
      const { opciones } = escenario();
      opciones.falloBorrado = true;
      const original = new Error('Fallo del caso');
      const fallo: unknown = await conUsuarioExclusivo('admin', async () => { throw original; })
        .catch(error => error);
      expect(fallo).toBeInstanceOf(AggregateError);
      if (fallo instanceof AggregateError) {
        expect(fallo.errors[0]).toBe(original);
        expect(fallo.errors).toContainEqual(new Error('Fallo de baja'));
      }
    });
    
    import { Buffer } from 'node:buffer';
    import { Socket } from 'node:net';
    import { Pool, Client } from 'pg';
    import { afterEach, beforeEach, expect, it, vi } from 'vitest';
    import { conUsuarioExclusivo } from '../usuario-exclusivo';
    
    type Rol = Parameters<typeof conUsuarioExclusivo>[0];
    type Caso = Parameters<typeof conUsuarioExclusivo>[1];
    type Identidad = Parameters<Caso>[0];
    
    type Fila = {
      id: number;
      username: string;
      hash: string;
    };
    
    type Resultado = {
      rows: Fila[];
      rowCount: number;
    };
    
    type Consulta = (
      sql: string,
      valores?: unknown[]
    ) => Promise<Resultado>;
    
    type Cliente = {
      host: string;
      port: number;
      database: string;
      user: string;
      query: ReturnType<typeof vi.fn<Consulta>>;
      release: ReturnType<typeof vi.fn>;
    };
    
    // Permite probar la interfaz aprobada antes de implementarla,
    // sin convertir un fallo de tipado en evidencia RED.
    const ejecutarFixture = conUsuarioExclusivo as (
      rol: Rol,
      caso: Caso,
      opciones?: unknown
    ) => Promise<void>;
    
    const dobles = vi.hoisted(() => ({
      destino: {
        host: '127.0.0.1',
        port: 5432,
        database: 'origen_test',
        user: 'origen_test_app',
      },
      connect: vi.fn<() => Promise<Cliente>>(),
      validar: vi.fn(),
      verificar: vi.fn(),
      hash: vi.fn<(password: string, rounds: number) => Promise<string>>(),
      randomBytes: vi.fn<(size: number) => Buffer>(),
      Pool: vi.fn(function () {
        throw new Error('Acceso directo a Pool bloqueado.');
      }),
      Client: vi.fn(function () {
        throw new Error('Acceso directo a Client bloqueado.');
      }),
    }));
    
    vi.mock('pg', () => ({
      Pool: dobles.Pool,
      Client: dobles.Client,
      default: {
        Pool: dobles.Pool,
        Client: dobles.Client,
      },
    }));
    
    vi.mock('node:crypto', async importOriginal => ({
      ...await importOriginal<typeof import('node:crypto')>(),
      randomBytes: dobles.randomBytes,
    }));
    
    vi.mock('bcryptjs', () => ({
      default: { hash: dobles.hash },
    }));
    
    vi.mock('../../src/db', () => ({
      pool: {
        options: dobles.destino,
        connect: dobles.connect,
      },
    }));
    
    vi.mock('../../src/testing/arranque', () => ({
      validarEntornoTesting: dobles.validar,
    }));
    
    vi.mock('../../src/testing/aislamiento', () => ({
      verificarPrivilegiosTesting: dobles.verificar,
    }));
    
    const uuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91';
    const usernameEsperado = `fx_${uuid}`;
    
    let red: ReturnType<typeof vi.spyOn>;
    let inconsistencias: string[];
    
    beforeEach(() => {
      vi.clearAllMocks();
      inconsistencias = [];
    
      Object.assign(dobles.destino, {
        host: '127.0.0.1',
        port: 5432,
        database: 'origen_test',
        user: 'origen_test_app',
      });
    
      expect(Pool).toBe(dobles.Pool);
      expect(Client).toBe(dobles.Client);
    
      red = vi.spyOn(Socket.prototype, 'connect')
        .mockImplementation(() => {
          throw new Error('Acceso real de red bloqueado.');
        });
    });
    
    afterEach(() => {
      try {
        expect(inconsistencias).toEqual([]);
        expect(dobles.Pool).not.toHaveBeenCalled();
        expect(dobles.Client).not.toHaveBeenCalled();
        expect(red).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllEnvs();
        vi.restoreAllMocks();
      }
    });
    
    function casoVacio() {
      return vi.fn(async (_usuario: Identidad) => {});
    }
    
    function escenario() {
      vi.stubEnv('DB_PORT', '5432');
    
      const filas = new Map<number, Fila>();
      const eventos: string[] = [];
      const clientes: Cliente[] = [];
    
      const altas: unknown[][] = [];
      const propiedades: unknown[][] = [];
      const bajas: unknown[][] = [];
      const relecturas: unknown[][] = [];
    
      const opciones = {
        carrera: false,
        altaSinRespuesta: false,
        ambiguo: false,
        propietarioAusente: false,
        respuestaContradictoria: false,
        residuo: false,
        bajaCero: false,
        clienteAjeno: false,
        errorBaja: undefined as Error | undefined,
        errorAlta: undefined as Error | undefined,
      };
    
      let siguienteId = 1;
      let siguienteAleatorio = 1;
    
      dobles.randomBytes.mockImplementation(size =>
        Buffer.alloc(size, siguienteAleatorio++)
      );
    
      dobles.hash.mockImplementation(async password =>
        `hash:${password}`
      );
    
      dobles.validar.mockReturnValue({
        host: '127.0.0.1',
        database: 'origen_test',
        usuario: 'origen_test_app',
      });
    
      dobles.verificar.mockResolvedValue(undefined);
    
      const ejecutar: Consulta = async (sql, valores = []) => {
        const sentencia = sql.trim()
          .replace(/\s+/g, ' ')
          .toLowerCase();
    
        const resultado = (rows: Fila[] = []): Resultado => ({
          rows,
          rowCount: rows.length,
        });
    
        if (sentencia ===
            'select id from usuarios where username = $1') {
          eventos.push('lectura-previa');
          return resultado([...filas.values()].filter(
            fila => fila.username === valores[0]
          ));
        }
    
        if (sentencia ===
            'insert into usuarios (username, password, rol, nombre) values ($1, $2, $3, $4) returning id') {
          eventos.push('alta');
          altas.push([...valores]);
    
          const [username, hash] = valores;
    
          if (typeof username !== 'string' ||
              typeof hash !== 'string') {
            inconsistencias.push('Parámetros de alta incompletos.');
            throw new Error('Alta inválida.');
          }
    
          if (opciones.carrera) {
            filas.set(90, { id: 90, username, hash: 'hash-rival' });
            eventos.push('rival-insertado');
          }
    
          if ([...filas.values()].some(
            fila => fila.username === username
          )) {
            eventos.push('23505');
            throw Object.assign(new Error('Colisión.'), {
              code: '23505',
            });
          }
    
          if (opciones.errorAlta) throw opciones.errorAlta;
    
          const fila = { id: siguienteId++, username, hash };
          filas.set(fila.id, fila);
    
          if (opciones.altaSinRespuesta) {
            if (opciones.ambiguo) {
              filas.set(99, { ...fila, id: 99 });
            }
            if (opciones.propietarioAusente) {
              filas.set(fila.id, { ...fila, hash: 'hash-ajeno' });
            }
            throw new Error('Alta sin respuesta.');
          }
    
          return resultado([fila]);
        }
    
        if (sentencia ===
            'select id, username from usuarios where username = $1 and password = $2') {
          eventos.push('lectura-propiedad');
          propiedades.push([...valores]);
    
          const propias = [...filas.values()].filter(
            fila => fila.username === valores[0] &&
                    fila.hash === valores[1]
          );
    
          if (opciones.respuestaContradictoria) {
            return resultado(propias.map(fila => ({
              ...fila,
              username: 'identidad-contradictoria',
            })));
          }
    
          return resultado(propias);
        }
    
        if (sentencia ===
            'delete from usuarios where id = $1 and username = $2 and password = $3') {
          eventos.push('baja');
          bajas.push([...valores]);
    
          if (opciones.errorBaja) throw opciones.errorBaja;
          if (opciones.bajaCero) return resultado();
    
          const propias = [...filas.values()].filter(
            fila => fila.id === valores[0] &&
                    fila.username === valores[1] &&
                    fila.hash === valores[2]
          );
    
          if (!opciones.residuo) {
            propias.forEach(fila => filas.delete(fila.id));
          }
    
          return resultado(propias);
        }
    
        if (sentencia ===
            'select id from usuarios where id = $1 or username = $2') {
          eventos.push('lectura-residuo');
          relecturas.push([...valores]);
    
          return resultado([...filas.values()].filter(
            fila => fila.id === valores[0] ||
                    fila.username === valores[1]
          ));
        }
    
        inconsistencias.push(`SQL no reconocido: ${sentencia}`);
        throw new Error('SQL inesperado.');
      };
    
      dobles.connect.mockImplementation(async () => {
        const cliente: Cliente = {
          ...dobles.destino,
          host: opciones.clienteAjeno
            ? 'destino-no-autorizado'
            : dobles.destino.host,
          query: vi.fn(ejecutar),
          release: vi.fn(),
        };
    
        clientes.push(cliente);
        return cliente;
      });
    
      return {
        filas,
        eventos,
        clientes,
        opciones,
        altas,
        propiedades,
        bajas,
        relecturas,
      };
    }
    
    it('CA-14: dos fixtures superpuestos mantienen sus identidades', async () => {
      const s = escenario();
      const usuarios: Identidad[] = [];
      let filasSuperpuestas: Fila[] = [];
      let filasTrasSegundo: Fila[] = [];
    
      await conUsuarioExclusivo('barista', async primero => {
        usuarios.push(primero);
    
        await ejecutarFixture('admin', async segundo => {
          usuarios.push(segundo);
          filasSuperpuestas = [...s.filas.values()];
        }, undefined);
    
        filasTrasSegundo = [...s.filas.values()];
      });
    
      expect(usuarios).toHaveLength(2);
      expect(usuarios[0].username).toMatch(/^fx_[a-f0-9]{28}$/);
      expect(usuarios[1].username).toMatch(/^fx_[a-f0-9]{28}$/);
      expect(usuarios[0].username).not.toBe(usuarios[1].username);
      expect(usuarios[0].password).not.toBe(usuarios[1].password);
      expect(filasSuperpuestas).toHaveLength(2);
      expect(filasTrasSegundo.map(f => f.id)).toEqual([usuarios[0].id]);
      expect(s.filas.size).toBe(0);
    });
    
    it('CA-15: usa el UUID exacto, rol, hash e id', async () => {
      const s = escenario();
      const caso = casoVacio();
    
      await ejecutarFixture('barista', caso, { uuid });
    
      expect(caso).toHaveBeenCalledTimes(1);
      const usuario = caso.mock.calls[0][0];
    
      expect(usuario.username).toBe(usernameEsperado);
      expect(usuario.username).toHaveLength(39);
      expect(usuario.id).toBe(1);
    
      expect(s.altas).toEqual([[
        usernameEsperado,
        `hash:${usuario.password}`,
        'barista',
        'Usuario de prueba',
      ]]);
    
      expect(dobles.hash).toHaveBeenCalledWith(usuario.password, 12);
      expect(usuario.password).not.toBe(uuid);
      expect(s.filas.size).toBe(0);
    });
    
    it.each([
      null,
      {},
      { uuid: undefined },
      { uuid: null },
      { uuid: '' },
      { uuid: 42 },
      { uuid: ' ' },
      { uuid: ` ${uuid}` },
      { uuid: `${uuid}x` },
      { uuid: uuid.toUpperCase() },
      { uuid: uuid.replaceAll('-', '') },
      { uuid: `{${uuid}}` },
      { uuid: uuid.replace('4b52', '1b52') },
      { uuid: uuid.replace('8a35', '7a35') },
    ])('CA-16: rechaza opciones inválidas (%j)', async opciones => {
      const s = escenario();
      const caso = casoVacio();
    
      const fallo = await ejecutarFixture('barista', caso, opciones)
        .catch(error => error);
    
      expect(dobles.connect).not.toHaveBeenCalled();
      expect(s.eventos).toEqual([]);
      expect(caso).not.toHaveBeenCalled();
      expect(fallo).toBeInstanceOf(Error);
      expect(fallo.message).toMatch(/uuid|opci|marca|válid/i);
    });
    
    it('CA-17: rechaza colisión previa sin modificar la fila', async () => {
      const s = escenario();
      const ajena = {
        id: 90,
        username: usernameEsperado,
        hash: 'hash-rival',
      };
    
      s.filas.set(ajena.id, ajena);
      const caso = casoVacio();
    
      await expect(
        ejecutarFixture('barista', caso, { uuid })
      ).rejects.toThrow();
    
      expect(s.eventos).toEqual(['lectura-previa']);
      expect(caso).not.toHaveBeenCalled();
      expect([...s.filas.values()]).toEqual([ajena]);
    });
    
    it('CA-17: carrera después de lectura previa produce 23505', async () => {
      const s = escenario();
      s.opciones.carrera = true;
      const caso = casoVacio();
    
      await expect(
        ejecutarFixture('barista', caso, { uuid })
      ).rejects.toThrow('Falló la operación de alta');
    
      expect(s.eventos).toEqual([
        'lectura-previa',
        'alta',
        'rival-insertado',
        '23505',
      ]);
    
      expect(caso).not.toHaveBeenCalled();
      expect(s.bajas).toHaveLength(0);
      expect(s.altas).toHaveLength(1);
      expect([...s.filas.values()]).toEqual([{
        id: 90,
        username: usernameEsperado,
        hash: 'hash-rival',
      }]);
    });
    
    it.each(['hash', 'id', 'contradicción'] as const)(
      'CA-18: rechaza propiedad insuficiente (%s)',
      async variante => {
        const s = escenario();
        let conservada: Fila | undefined;
    
        const fallo = await ejecutarFixture('barista', async usuario => {
          const fila = s.filas.get(usuario.id)!;
    
          if (variante === 'hash') {
            conservada = { ...fila, hash: 'hash-ajeno' };
            s.filas.set(fila.id, conservada);
          } else if (variante === 'id') {
            s.filas.delete(fila.id);
            conservada = { ...fila, id: 99 };
            s.filas.set(99, conservada);
          } else {
            conservada = { ...fila };
            s.opciones.respuestaContradictoria = true;
          }
        }, { uuid }).catch(error => error);
    
        expect(fallo).toBeInstanceOf(Error);
        expect(fallo.message).toMatch(/propiedad/i);
        expect(s.eventos).toContain('lectura-propiedad');
        expect(s.bajas).toHaveLength(0);
        expect([...s.filas.values()]).toEqual([conservada]);
      }
    );
    
    it('CA-19: recupera alta sin respuesta por username y hash propios', async () => {
      const s = escenario();
      s.opciones.altaSinRespuesta = true;
      const caso = casoVacio();
    
      await expect(
        ejecutarFixture('barista', caso, { uuid })
      ).rejects.toThrow('Alta sin respuesta.');
    
      const [nombre, hash] = s.altas[0];
    
      expect(caso).not.toHaveBeenCalled();
      expect(s.propiedades).toEqual([[nombre, hash]]);
      expect(s.bajas).toEqual([[1, nombre, hash]]);
      expect(s.relecturas).toEqual([[1, nombre]]);
      expect(s.filas.size).toBe(0);
    });
    
    it.each(['ambiguo', 'propietarioAusente'] as const)(
      'CA-19: alta incierta sin propiedad acreditada (%s)',
      async variante => {
        const s = escenario();
        s.opciones.altaSinRespuesta = true;
        s.opciones[variante] = true;
        const caso = casoVacio();
    
        const fallo = await ejecutarFixture('barista', caso, { uuid })
          .catch(error => error);
    
        expect(caso).not.toHaveBeenCalled();
        expect(s.bajas).toHaveLength(0);
        expect(s.filas.size).toBe(variante === 'ambiguo' ? 2 : 1);
    
        expect(fallo).toBeInstanceOf(AggregateError);
        expect((fallo as AggregateError).errors[0].message)
          .toBe('Alta sin respuesta.');
        expect((fallo as AggregateError).errors[1].message)
          .toMatch(/propiedad/i);
      }
    );
    
    it.each(['entorno', 'pool', 'cliente', 'privilegios'] as const)(
      'CA-20: impide escrituras con guarda incompatible (%s)',
      async variante => {
        const s = escenario();
        const caso = casoVacio();
    
        if (variante === 'entorno') {
          dobles.validar.mockImplementation(() => {
            throw new Error('Entorno incompatible.');
          });
        } else if (variante === 'pool') {
          dobles.destino.database = 'destino-no-autorizado';
        } else if (variante === 'cliente') {
          s.opciones.clienteAjeno = true;
        } else {
          dobles.verificar.mockRejectedValue(
            new Error('Privilegios incompatibles.')
          );
        }
    
        await expect(
          ejecutarFixture('barista', caso, { uuid })
        ).rejects.toThrow();
    
        expect(s.altas).toHaveLength(0);
        expect(s.bajas).toHaveLength(0);
        expect(caso).not.toHaveBeenCalled();
    
        for (const cliente of s.clientes) {
          expect(cliente.release).toHaveBeenCalledTimes(1);
        }
      }
    );
    
    it('CA-20: valida cada cliente antes de escribir', async () => {
      const s = escenario();
    
      await ejecutarFixture('barista', casoVacio(), { uuid });
    
      expect(s.clientes).toHaveLength(2);
    
      for (const [i, cliente] of s.clientes.entries()) {
        expect(dobles.verificar.mock.calls[i][0]).toBe(cliente);
        expect(dobles.verificar.mock.calls[i].slice(1))
          .toEqual(['origen_test', 'origen_test_app']);
    
        const escritura = cliente.query.mock.calls.findIndex(
          ([sql]) => /^\s*(insert|delete)/i.test(sql)
        );
    
        expect(escritura).toBeGreaterThanOrEqual(0);
        expect(dobles.validar.mock.invocationCallOrder[i])
          .toBeLessThan(dobles.verificar.mock.invocationCallOrder[i]);
        expect(dobles.verificar.mock.invocationCallOrder[i])
          .toBeLessThan(cliente.query.mock.invocationCallOrder[escritura]);
    
        expect(cliente.release).toHaveBeenCalledTimes(1);
      }
    });
    
    it('CA-20: revocación posterior al alta impide la baja', async () => {
      const s = escenario();
    
      await expect(
        ejecutarFixture('barista', async () => {
          dobles.verificar.mockRejectedValue(
            new Error('Privilegios revocados.')
          );
        }, { uuid })
      ).rejects.toThrow('Privilegios revocados.');
    
      expect(s.bajas).toHaveLength(0);
      expect(s.filas.size).toBe(1);
      expect(dobles.verificar).toHaveBeenCalledTimes(2);
    
      for (const cliente of s.clientes) {
        expect(cliente.release).toHaveBeenCalledTimes(1);
      }
    });
    
    it.each([false, true])(
      'CA-21: limpia tras ejecutar el caso (fallo=%s)',
      async fallaCaso => {
        const s = escenario();
        const ajena = { id: 90, username: 'ajeno', hash: 'ajeno' };
        s.filas.set(90, ajena);
    
        const original = new Error('Error original del caso.');
    
        const fallo = await ejecutarFixture('barista', async () => {
          if (fallaCaso) throw original;
        }, { uuid }).catch(error => error);
    
        if (fallaCaso) {
          expect(fallo).toBe(original);
        } else {
          expect(fallo).toBeUndefined();
        }
    
        const [nombre, hash] = s.altas[0];
    
        expect(s.bajas).toEqual([[1, nombre, hash]]);
        expect(s.relecturas).toEqual([[1, nombre]]);
        expect([...s.filas.values()]).toEqual([ajena]);
      }
    );
    
    it.each(['residuo', 'bajaCero'] as const)(
      'CA-21: detecta baja sin confirmación (%s)',
      async variante => {
        const s = escenario();
        s.opciones[variante] = true;
    
        await expect(
          ejecutarFixture('barista', casoVacio(), { uuid })
        ).rejects.toThrow('No se confirmó la eliminación');
    
        expect(s.bajas).toHaveLength(1);
        expect(s.relecturas).toHaveLength(1);
        expect(s.filas.size).toBe(1);
      }
    );
    
    it('CA-22: conserva error ordinario y error de limpieza en orden', async () => {
      const s = escenario();
      const original = new Error('Error original.');
      const limpieza = new Error('Error de limpieza.');
      s.opciones.errorBaja = limpieza;
    
      const fallo = await ejecutarFixture('barista', async () => {
        throw original;
      }, { uuid }).catch(error => error);
    
      expect(fallo).toBeInstanceOf(AggregateError);
      const errores = (fallo as AggregateError).errors;
    
      expect(errores).toHaveLength(2);
      expect(errores[0]).toBe(original);
      expect(errores[1]).toBe(limpieza);
    });
    
    it('CA-22: sanea errores del driver durante alta y limpieza', async () => {
      const s = escenario();
    
      const errorDriver = Object.assign(
        new Error('SQL y datos sensibles sintéticos'),
        { code: 'XX000', detail: 'secreto-sintetico' }
      );
    
      s.opciones.errorAlta = errorDriver;
      const caso = casoVacio();
    
      const fallo = await ejecutarFixture('barista', caso, { uuid })
        .catch(error => error);
    
      expect(fallo).toBeInstanceOf(AggregateError);
      const errores = (fallo as AggregateError).errors;
    
      expect(errores[0].message).toBe(
        'Falló la operación de alta del usuario de prueba.'
      );
      expect(errores[1].message).toMatch(/propiedad/i);
      expect(JSON.stringify(errores)).not.toContain('secreto-sintetico');
      expect(caso).not.toHaveBeenCalled();
    });
    
    it('CA-22: sanea el error del driver durante la baja', async () => {
      const s = escenario();
    
      const original = new Error('Error original del caso.');
    
      s.opciones.errorBaja = Object.assign(
        new Error('Datos sensibles sintéticos'),
        {
          code: 'XX000',
          detail: 'secreto-sintetico',
        }
      );
    
      const fallo = await ejecutarFixture('barista', async () => {
        throw original;
      }, { uuid }).catch(error => error);
    
      expect(fallo).toBeInstanceOf(AggregateError);
    
      const errores = (fallo as AggregateError).errors;
    
      expect(errores).toHaveLength(2);
      expect(errores[0]).toBe(original);
      expect(errores[1].message).toBe(
        'Falló la operación de limpieza del usuario de prueba.'
      );
      expect(errores[1]).not.toHaveProperty('detail');
      expect(s.filas.size).toBe(1);
    });
    ✓ • 220ms

## Activity

    $ rg -n 'envFile|Socket.prototype.connect|bloque.*red|node:net' scripts tests/vitest docs/sesiones -g '*.md' -g '*.ts' -g '*.mjs'
        Get-ChildItem openspec/changes/adopcion-reserva-migracion-funcional-tp4 -Filter *.md -Recurse | Get-Content -Encoding utf8
    scripts\testing\transporte-postgres-sesion-control.ts:4:import { isIP } from 'node:net';
    scripts\testing\transporte-postgres-reservado.ts:1:import { isIP } from 'node:net';
    docs/sesiones\2026-12-23-verificacion-operativa-catalogo-variedades-abreviada.md:5:*Nota editorial. Se omitieron bloques de actividad, código extenso, lecturas repetidas, salidas redundantes y destinos de enlaces locales. Los resultados operativos de CA-1 fueron comunicados por el usuario y confirmados por E. Las verificaciones aisladas y documentales se atribuyen a Codex en sus respuestas. Los prompts no requirieron redacciones.*
    docs/sesiones\2026-12-23-verificacion-operativa-catalogo-variedades-abreviada.md:89:**CA-1 sigue bloqueado por la infraestructura de reserva exclusiva.** En `dev` faltan la entrada reservada de Node que acredita el proceso antes de cargar la suite o la aplicación, la guarda que verifica la reserva y los privilegios de los clientes PostgreSQL durante la preparación y la limpieza, y el cierre supervisado con retención del destino ante incertidumbre. E también debe habilitar un destino privado con el esquema preparado y el catálogo vacío.
    docs/sesiones\2026-12-23-verificacion-operativa-catalogo-variedades-abreviada.md:194:- **Mantener la barrera persistente y rechazar nuevas admisiones** aunque se pierda el bloqueo PostgreSQL. La recuperación autorizada debe acreditar el cierre de los recursos y resolver los residuos o descartar el destino. El diagnóstico debe indicar la etapa y la incertidumbre sin exponer secretos, SQL, trazas ni datos de filas.
    tests/vitest\usuario-exclusivo-uuid-externo.vitest.test.ts:3:import { Socket } from 'node:net';
    scripts\testing\sonda-postgres-preflight.ts:3:import { isIP } from 'node:net';
    scripts\testing\inventario-docker.ts:3:import { isIP } from 'node:net';
    tests/vitest\reserva-supervisor-piloto-docker.vitest.test.ts:357:it('CA-5: bloqueo ocupado impide acreditar o importar la suite y conserva la marca', async () => {
    scripts\testing\inspeccion-docker-host.ts:1:import { isIP } from 'node:net';
    tests/vitest\reserva-pg-guard.vitest.test.ts:1:import net from 'node:net';
    scripts\e2e\servidor.ts:3:import { connect, type Socket } from 'node:net';
    tests/vitest\reserva-aislamiento.vitest.test.ts:1:import net from 'node:net';
    tests/vitest\helpers\doubles.ts:8:import { Socket } from 'node:net';
    tests/vitest\fixtures\pedidos-runner.ts:3:import { Server, Socket } from 'node:net';
    tests/vitest\fixtures\pedidos-runner.ts:28:Socket.prototype.connect = () => { throw new Error('La regresión de Node no permite conectarse.'); };
    tests/vitest\correccion-limpieza-pedidos-test.vitest.test.ts:387:          if (modulo === 'node:net') return { isIP: () => fueraDeContrato('Inspección de red fuera de esta prueba') };
    tests/vitest\correccion-limpieza-pedidos-test.vitest.test.ts:552:    ['modelo', '../../src/testing/reserva-exclusiva.ts', ['node:net']],
    tests/vitest\ca-9-typed-mocks.vitest.test.ts:7:import { Socket } from 'node:net';
    docs/sesiones\ailen-tdd-testing-fixtures-exclusivas-chat.md:1168:    import { Socket } from 'node:net';
    docs/sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md:713:    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:25:- [ ] 4.4 Integrar las correcciones mediante PR revisado y mantener bloqueadas las ejecuciones reales no acreditadas.
    docs/sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md:1090:          "description": "4.4 Integrar las correcciones mediante PR revisado y mantener bloqueadas las ejecuciones reales no acreditadas.",
    docs/sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md:1519:    import { isIP } from 'node:net';
    docs/sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md:2361:    - Mantener bloqueadas las ejecuciones reales hasta completar las condiciones de integración y acreditación.
    docs/sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md:2893:              if (modulo === 'node:net') return { isIP: () => fueraDeContrato('Inspección de red fuera de esta prueba') };
    docs/sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md:3744:    Revalidar las garantías y la evidencia en una transacción con un único cliente, bloqueando la fila por ID. Usar exclusivamente `DELETE FROM pedidos WHERE id = $1` con el ID acreditado como parámetro. Exigir una fila afectada y verificar la igualdad con la instantánea tras la cascada antes de confirmar. Revertir ante fallo cuando sea posible y liberar el cliente. Conservar cada causa, incluida una reversión fallida, mediante error agregado si hay varias. Ante estado incierto, informar y aislar la base sin otro intento por aproximación. No reiniciar secuencias ni usar reset, seed o limpieza masiva.
    docs/sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md:4154:    23:El runner SHALL prevalerse de una barrera persistente de admisión por destino canónico y del bloqueo de sesión PostgreSQL para coordinar con los participantes compatibles. La infraestructura MUST acreditar el contexto de cada participante por un canal activo controlado por el runner antes de cargar la aplicación, importar la suite o habilitar su preparación. Los procesos de aplicación MUST usar el destino y modo aprobados, sin recurrir a valores por defecto.
    docs/sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md:4160:    77:- **GIVEN** una reserva activa y una señal de pérdida del canal, bloqueo, destino, privilegios o frontera operativa, o evidencia de actividad inesperada que el adaptador no puede acreditar
    docs/sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md:4590:        ['modelo', '../../src/testing/reserva-exclusiva.ts', ['node:net']],
    docs/sesiones\ailen-tdd-adopcion-reserva-pedidos-operativa.md:5449:    import { isIP } from 'node:net';
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:875:        import { isIP } from 'node:net';
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:1580:          "description": "4.4 Integrar las correcciones mediante PR revisado y mantener bloqueadas las ejecuciones reales no acreditadas.",
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:1783:    openspec/changes/reserva-exclusiva-testing\specs\reserva-exclusiva-testing\spec.md:23:El runner SHALL prevalerse de una barrera persistente de admisión por destino canónico y del bloqueo de sesión PostgreSQL para coordinar con los participantes compatibles. La infraestructura MUST acreditar el contexto de cada participante por un canal activo controlado por el runner antes de cargar la aplicación, importar la suite o habilitar su preparación. Los procesos de aplicación MUST usar el destino y modo aprobados, sin recurrir a valores por defecto.
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:1978:    - Mantener bloqueadas las ejecuciones reales hasta completar las condiciones de integración y acreditación.
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:2134:    - [ ] 4.4 Integrar las correcciones mediante PR revisado y mantener bloqueadas las ejecuciones reales no acreditadas.
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:4238:    23:El runner SHALL prevalerse de una barrera persistente de admisión por destino canónico y del bloqueo de sesión PostgreSQL para coordinar con los participantes compatibles. La infraestructura MUST acreditar el contexto de cada participante por un canal activo controlado por el runner antes de cargar la aplicación, importar la suite o habilitar su preparación. Los procesos de aplicación MUST usar el destino y modo aprobados, sin recurrir a valores por defecto.
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:5323:              if (modulo === 'node:net') return { isIP: () => fueraDeContrato('InspecciÃ³n de red fuera de esta prueba') };
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:5977:    import { isIP } from 'node:net';
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:6442:        import { isIP } from 'node:net';
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:6448:        $nuevo = $src.Substring(0,$inicio) -replace "(?m)^import \{ isIP \} from 'node:net';\r?\n","" -replace "(?m)^import type \{ EstadoPrivilegiosTesting \} from '../../src/testing/aislamiento';\r?\n",""
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:6909:    import { Server } from 'node:net';
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:7137:    "use strict";var m=Object.defineProperty;var t=(e,n)=>m(e,"name",{value:n,configurable:!0});var h=require("node:net"),p=require("node:path"),a=require("node:os");const{geteuid:f}=process,P=f?f():a.userInfo().username,u=p.join(a.tmpdir(),`tsx-${P}`),v=process.platform==="win32",B=t(e=>{const n=p.join(u,`${e}.pipe`);return v?`\\\\?\\pipe\\${n}`:n},"getPipePath");let r=[];const l=t(()=>new Promise(e=>{const n=B(process.ppid),o=h.createConnection(n,()=>{e(t(g=>{const c=Buffer.from(JSON.stringify(g)),i=Buffer.alloc(4);i.writeInt32BE(c.length,0),o.write(Buffer.concat([i,c]))},"sendToParent"))});o.on("error",()=>{e()}),o.unref()}),"connectToServer")
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:7509:    El runner SHALL prevalerse de una barrera persistente de admisión por destino canónico y del bloqueo de sesión PostgreSQL para coordinar con los participantes compatibles. La infraestructura MUST acreditar el contexto de cada participante por un canal activo controlado por el runner antes de cargar la aplicación, importar la suite o habilitar su preparación. Los procesos de aplicación MUST usar el destino y modo aprobados, sin recurrir a valores por defecto.
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:7563:    - **GIVEN** una reserva activa y una señal de pérdida del canal, bloqueo, destino, privilegios o frontera operativa, o evidencia de actividad inesperada que el adaptador no puede acreditar
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:7872:    -import { Server } from 'node:net';
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:7873:    +import { Server, Socket } from 'node:net';
    docs/sesiones\ailen-tdd-perfil-docker-pedidos.md:7877:    +Socket.prototype.connect = () => { throw new Error('La regresión de Node no permite conectarse.'); };
    docs/sesiones\ailen-tdd-seguridad-base-testing.md:1299:     * una IP bloqueada no entra ni con credenciales vÃ¡lidas.
    docs/sesiones\ailen-tdd-seguridad-base-testing.md:3050:    import { Socket } from 'node:net';
    docs/sesiones\ailen-tdd-seguridad-base-testing.md:3624:    import { Socket } from 'node:net';
    docs/sesiones\ailen-tdd-base-testing-reset-seed-verde.md:2914:    import { Socket } from 'node:net';
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:32:El bloqueo de Playwright coordina participantes que respetan ese mecanismo. No acredita por sí solo la ausencia de otros escritores.
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:2456:    2. En la fase autorizada posterior, antes de importar la aplicación o abrir conexiones, constatar en cada proceso el modo efectivo y la configuración permitida, con evidencia sin secretos. Con modo ausente, development, production o configuración incompleta debe bloquearse el uso del auxiliar antes de escribir. Revisar src/testing/arranque.ts:19-39 y tests/usuario-exclusivo.ts:13-28,43 en adelante. No cargar la suite hasta acreditar que su entorno heredado satisface esas condiciones. No cambiar process.env desde el test.
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:2614:    Aplicar la decisión 56. Antes de implementar, confirmar que el proceso de los comandos previstos puede usar PostgreSQL local exclusivo de testing con configuración explícita, rol dedicado y privilegios aislados. Verificar destino, identidad efectiva y permisos del pool de la app contra la configuración aprobada antes de escribir. Solo el bloque nuevo prepara sus datos en un entorno de test verificado. Si no se puede demostrar aislamiento, detenerse y pedir decisión al grupo. El nombre del servicio Docker por sí solo no acredita el destino.
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:3186:    - Alcance y límites del guard CA-8: el mock de módulo `pg.Pool` bloquea `query` (Promise, callback y stream) y `connect` (Promise y callback) antes de usar la red. `vi.restoreAllMocks()` no retira el mock; una llamada deliberada a `vi.unmock('pg')`/`vi.doUnmock('pg')` sí podría retirarlo y debe evitarse en tests Vitest. El export `pg.Client` directo conserva la implementación real y no está cubierto por este guard; las suites Vitest deben usar `Pool`/servicios con Pool y no instanciar `Client` directamente. Esto documenta el límite del alcance aprobado, no una protección global de todo acceso posible a PostgreSQL.
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:3329:    Revalidar las garantías y la evidencia en una transacción con un único cliente, bloqueando la fila por ID. Usar exclusivamente `DELETE FROM pedidos WHERE id = $1` con el ID acreditado como parámetro. Exigir una fila afectada y verificar la igualdad con la instantánea tras la cascada antes de confirmar. Revertir ante fallo cuando sea posible y liberar el cliente. Conservar cada causa, incluida una reversión fallida, mediante error agregado si hay varias. Ante estado incierto, informar y aislar la base sin otro intento por aproximación. No reiniciar secuencias ni usar reset, seed o limpieza masiva.
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:4502:    import { connect, type Socket } from 'node:net';
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:4984:    import { isIPv4 } from 'node:net';
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:5590:La auditoría confirmó que Playwright combina un bloqueo de PostgreSQL con una marca local y supervisión de procesos. También encontré dos límites relevantes para la propuesta: `helpers.ts` carga la app antes de los hooks, y el agregador conserva el `NODE_ENV` heredado para Node. La reserva tendrá que verificarse antes de cargar los archivos de prueba, con un alcance explícito por runner.
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:5918:    | `scripts/e2e/`, `docs/playwright-e2e.md` | `reserva.ts` deshabilitado por defecto autoriza puerto y archivos. `comando.ts` crea `.e2e-en-curso`, lista archivos con entorno acotado, luego `lanzador.ts` coordina `bloqueo.ts`, servidor propio, navegador y casos. El bloqueo se verifica en su sesión y antes de enviar reset/seed. El servidor hijo valida entorno antes del import dinámico, acredita listener/socket por IPC y cierra el pool. En Windows el Job de `grupo.ps1` observa árboles de listado/navegador colocados bajo supervisión. | La marca cubre una copia de trabajo; el bloqueo una base y solamente a quienes usan la misma clave. La pérdida de la sesión puede liberar el bloqueo mientras quedan hijos. `estado()` expone una instantánea y no es una guarda de admisión usada por el comando. El navegador usa su canal HTTP propio y carece de validación de reserva en cada conexión escritora del servidor. La exclusión de otros escritores y la autorización humana siguen siendo operativas. |
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:5944:    2. Con la marca propia, el supervisor abre únicamente la conexión de control de solo lectura, comprueba destino/rol/privilegios y adquiere el mismo bloqueo consultivo de sesión de Playwright, con plazo y señal de pérdida. La entrada no habilita escrituras hasta completar la admisión. El bloqueo evita colisión con participantes cooperantes que apuntan a la misma base. No impide SQL de clientes externos y puede desaparecer al caer su sesión. La marca es la barrera persistente para recorridos declarados; la topología restringe el acceso de los demás. Una inspección de conexiones puede detectar actividad inesperada según la visibilidad disponible. Un recuento vacío, un PID o `application_name` aislados son evidencia insuficiente para admitir, atribuir propiedad o acreditar cierre.
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:5954:    El supervisor detecta pérdida de canal, sesión o bloqueo, cambio de topología observado, participante o backend inesperado, cambio de destino/permisos y resultados de control ambiguos. Cualquiera invalida las acreditaciones de la ejecución afectada. Las comprobaciones por operación y las señales de invalidación reducen la ventana entre observación y envío, pero son operaciones separadas de PostgreSQL. Si la pérdida se detecta después de enviar, cancelar el trabajo y cerrar no demuestra rollback ni identifica el resultado de un `COMMIT` sin respuesta. Se reporta estado indeterminado y se impide el uso del destino hasta recuperación. La exclusión frente a escritores ajenos se apoya en la frontera operativa durante toda esa ventana. Este diseño presupone infraestructura y participantes de confianza y no ofrece exclusión absoluta frente a un administrador que cambie esa frontera.
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:5973:    Referencias de consumo: CA-10 de `correccion-limpieza-pedidos-test` se aplica a los casos REST CA-19/20 de `tests/pedidos.test.ts`. Los CA-19/20 de **base-testing** son otros criterios sobre exclusión y errores de restauración final. La reserva satisface una precondición de los CA-24 a CA-29 de falla 30; la captura de IDs, la verificación de roles y la limpieza según propiedad siguen en su cambio. La adaptación CSRF usa el contrato para los caminos persistentes y conserva sus aserciones REST/GraphQL. `migracion-tests-funcionales-tp4` consume la misma infraestructura para las integraciones que la requieren y mantiene su bloqueo hasta resolver pedidos. `conUsuarioExclusivo` se ejecuta dentro del recorrido acreditado con su firma actual. Si una estrategia de entrada altera el contrato de selección, hooks o ejecución de alguno, se prepara un delta explícito en ese cambio o un cambio dependiente, revisado con E y C antes de modificarlo.
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:5977:    - Solo el protocolo actual de Playwright. Reutilizable para coordinación, cancelación y supervisión local, pero su marca por checkout, bloqueo consultivo e identidad del listener no acreditan una corrida de Node y todos sus escritores.
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:6042:    El runner SHALL prevalerse de una barrera persistente de admisión por destino canónico y del bloqueo de sesión PostgreSQL para coordinar con los participantes compatibles. La infraestructura MUST acreditar el contexto de cada participante por un canal activo controlado por el runner antes de cargar la aplicación, importar la suite o habilitar su preparación. Los procesos de aplicación MUST usar el destino y modo aprobados, sin recurrir a valores por defecto.
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:6096:    - **GIVEN** una reserva activa y una señal de pérdida del canal, bloqueo, destino, privilegios o frontera operativa, o evidencia de actividad inesperada que el adaptador no puede acreditar
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:6178:     2. Con la marca propia, el supervisor abre únicamente la conexión de control de solo lectura, comprueba destino/rol/privilegios y adquiere el mismo bloqueo consultivo de sesión de Playwright, con plazo y señal de pérdida. La entrada no habilita escrituras hasta completar la admisión. El bloqueo evita colisión con participantes cooperantes que apuntan a la misma base. No impide SQL de clientes externos y puede desaparecer al caer su sesión. La marca es la barrera persistente para recorridos declarados; la topología restringe el acceso de los demás. Una inspección de conexiones puede detectar actividad inesperada según la visibilidad disponible. Un recuento vacío, un PID o `application_name` aislados son evidencia insuficiente para admitir, atribuir propiedad o acreditar cierre.
    docs/sesiones\ailen-spec-reserva-exclusiva-testing.md:6321:**Diagnóstico y propuesta.** `base-testing` verifica destino, identidad y privilegios. Playwright coordina sus recorridos mediante un bloqueo de sesión, una marca por copia de trabajo y supervisión de procesos. Falta una acreditación que llegue al proceso que importa la aplicación y siga vigente hasta el cierre. La auditoría confirmó que `helpers.ts` carga la app antes de los hooks y que el agregador conserva el `NODE_ENV` heredado para Node.
    docs/sesiones\ailen-tdd-base-testing-reset-seed-rojo.md:2914:    import { Socket } from 'node:net';
    docs/sesiones\ailen-tdd-base-testing-integracion-verde.md:2914:    import { Socket } from 'node:net';
    docs/sesiones\ailen-spec-reserva-exclusiva-testing-abreviada.md:32:El bloqueo de Playwright coordina participantes que respetan ese mecanismo. No acredita por sí solo la ausencia de otros escritores.
    docs/sesiones\ailen-spec-reserva-exclusiva-testing-abreviada.md:235:La auditoría confirmó que Playwright combina un bloqueo de PostgreSQL con una marca local y supervisión de procesos. También encontré dos límites relevantes para la propuesta: `helpers.ts` carga la app antes de los hooks, y el agregador conserva el `NODE_ENV` heredado para Node. La reserva tendrá que verificarse antes de cargar los archivos de prueba, con un alcance explícito por runner.
    docs/sesiones\ailen-spec-reserva-exclusiva-testing-abreviada.md:243:**Diagnóstico y propuesta.** `base-testing` verifica destino, identidad y privilegios. Playwright coordina sus recorridos mediante un bloqueo de sesión, una marca por copia de trabajo y supervisión de procesos. Falta una acreditación que llegue al proceso que importa la aplicación y siga vigente hasta el cierre. La auditoría confirmó que `helpers.ts` carga la app antes de los hooks y que el agregador conserva el `NODE_ENV` heredado para Node.
    docs/sesiones\ailen-playwright-e2e-recorridos-chat.md:702:    Revisión humana del verde parcial: queda pendiente vincular el controlador al servidor propio previamente verificado y garantizar el cierre efectivo de procesos ante errores antes de liberar el bloqueo de la base. Estas garantías deberán acreditarse durante la integración real. No se consideran completados CA-5, CA-6 ni CA-9.
    docs/sesiones\2026-12-20-cancelacion-ampliacion-aislamiento-testing.md:15:Las tareas de C que dependen de E, incluida la preparación y ejecución en rojo de las pruebas dependientes, quedan bloqueadas hasta que E complete, integre y acredite la infraestructura definitiva conforme a la decisión 56, `base-testing` e `infra-testing`. Siguen vigentes la migración del token CSRF, la adaptación de las pruebas TP4 y la verificación de autorización por campo.
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:32:El bloqueo de Playwright coordina participantes que respetan ese mecanismo. No acredita por sí solo la ausencia de otros escritores.
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:2456:    2. En la fase autorizada posterior, antes de importar la aplicación o abrir conexiones, constatar en cada proceso el modo efectivo y la configuración permitida, con evidencia sin secretos. Con modo ausente, development, production o configuración incompleta debe bloquearse el uso del auxiliar antes de escribir. Revisar src/testing/arranque.ts:19-39 y tests/usuario-exclusivo.ts:13-28,43 en adelante. No cargar la suite hasta acreditar que su entorno heredado satisface esas condiciones. No cambiar process.env desde el test.
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:2614:    Aplicar la decisión 56. Antes de implementar, confirmar que el proceso de los comandos previstos puede usar PostgreSQL local exclusivo de testing con configuración explícita, rol dedicado y privilegios aislados. Verificar destino, identidad efectiva y permisos del pool de la app contra la configuración aprobada antes de escribir. Solo el bloque nuevo prepara sus datos en un entorno de test verificado. Si no se puede demostrar aislamiento, detenerse y pedir decisión al grupo. El nombre del servicio Docker por sí solo no acredita el destino.
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:3186:    - Alcance y límites del guard CA-8: el mock de módulo `pg.Pool` bloquea `query` (Promise, callback y stream) y `connect` (Promise y callback) antes de usar la red. `vi.restoreAllMocks()` no retira el mock; una llamada deliberada a `vi.unmock('pg')`/`vi.doUnmock('pg')` sí podría retirarlo y debe evitarse en tests Vitest. El export `pg.Client` directo conserva la implementación real y no está cubierto por este guard; las suites Vitest deben usar `Pool`/servicios con Pool y no instanciar `Client` directamente. Esto documenta el límite del alcance aprobado, no una protección global de todo acceso posible a PostgreSQL.
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:3329:    Revalidar las garantías y la evidencia en una transacción con un único cliente, bloqueando la fila por ID. Usar exclusivamente `DELETE FROM pedidos WHERE id = $1` con el ID acreditado como parámetro. Exigir una fila afectada y verificar la igualdad con la instantánea tras la cascada antes de confirmar. Revertir ante fallo cuando sea posible y liberar el cliente. Conservar cada causa, incluida una reversión fallida, mediante error agregado si hay varias. Ante estado incierto, informar y aislar la base sin otro intento por aproximación. No reiniciar secuencias ni usar reset, seed o limpieza masiva.
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:4502:    import { connect, type Socket } from 'node:net';
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:4984:    import { isIPv4 } from 'node:net';
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:5590:La auditoría confirmó que Playwright combina un bloqueo de PostgreSQL con una marca local y supervisión de procesos. También encontré dos límites relevantes para la propuesta: `helpers.ts` carga la app antes de los hooks, y el agregador conserva el `NODE_ENV` heredado para Node. La reserva tendrá que verificarse antes de cargar los archivos de prueba, con un alcance explícito por runner.
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:5918:    | `scripts/e2e/`, `docs/playwright-e2e.md` | `reserva.ts` deshabilitado por defecto autoriza puerto y archivos. `comando.ts` crea `.e2e-en-curso`, lista archivos con entorno acotado, luego `lanzador.ts` coordina `bloqueo.ts`, servidor propio, navegador y casos. El bloqueo se verifica en su sesión y antes de enviar reset/seed. El servidor hijo valida entorno antes del import dinámico, acredita listener/socket por IPC y cierra el pool. En Windows el Job de `grupo.ps1` observa árboles de listado/navegador colocados bajo supervisión. | La marca cubre una copia de trabajo; el bloqueo una base y solamente a quienes usan la misma clave. La pérdida de la sesión puede liberar el bloqueo mientras quedan hijos. `estado()` expone una instantánea y no es una guarda de admisión usada por el comando. El navegador usa su canal HTTP propio y carece de validación de reserva en cada conexión escritora del servidor. La exclusión de otros escritores y la autorización humana siguen siendo operativas. |
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:5944:    2. Con la marca propia, el supervisor abre únicamente la conexión de control de solo lectura, comprueba destino/rol/privilegios y adquiere el mismo bloqueo consultivo de sesión de Playwright, con plazo y señal de pérdida. La entrada no habilita escrituras hasta completar la admisión. El bloqueo evita colisión con participantes cooperantes que apuntan a la misma base. No impide SQL de clientes externos y puede desaparecer al caer su sesión. La marca es la barrera persistente para recorridos declarados; la topología restringe el acceso de los demás. Una inspección de conexiones puede detectar actividad inesperada según la visibilidad disponible. Un recuento vacío, un PID o `application_name` aislados son evidencia insuficiente para admitir, atribuir propiedad o acreditar cierre.
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:5954:    El supervisor detecta pérdida de canal, sesión o bloqueo, cambio de topología observado, participante o backend inesperado, cambio de destino/permisos y resultados de control ambiguos. Cualquiera invalida las acreditaciones de la ejecución afectada. Las comprobaciones por operación y las señales de invalidación reducen la ventana entre observación y envío, pero son operaciones separadas de PostgreSQL. Si la pérdida se detecta después de enviar, cancelar el trabajo y cerrar no demuestra rollback ni identifica el resultado de un `COMMIT` sin respuesta. Se reporta estado indeterminado y se impide el uso del destino hasta recuperación. La exclusión frente a escritores ajenos se apoya en la frontera operativa durante toda esa ventana. Este diseño presupone infraestructura y participantes de confianza y no ofrece exclusión absoluta frente a un administrador que cambie esa frontera.
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:5973:    Referencias de consumo: CA-10 de `correccion-limpieza-pedidos-test` se aplica a los casos REST CA-19/20 de `tests/pedidos.test.ts`. Los CA-19/20 de **base-testing** son otros criterios sobre exclusión y errores de restauración final. La reserva satisface una precondición de los CA-24 a CA-29 de falla 30; la captura de IDs, la verificación de roles y la limpieza según propiedad siguen en su cambio. La adaptación CSRF usa el contrato para los caminos persistentes y conserva sus aserciones REST/GraphQL. `migracion-tests-funcionales-tp4` consume la misma infraestructura para las integraciones que la requieren y mantiene su bloqueo hasta resolver pedidos. `conUsuarioExclusivo` se ejecuta dentro del recorrido acreditado con su firma actual. Si una estrategia de entrada altera el contrato de selección, hooks o ejecución de alguno, se prepara un delta explícito en ese cambio o un cambio dependiente, revisado con E y C antes de modificarlo.
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:5977:    - Solo el protocolo actual de Playwright. Reutilizable para coordinación, cancelación y supervisión local, pero su marca por checkout, bloqueo consultivo e identidad del listener no acreditan una corrida de Node y todos sus escritores.
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:6042:    El runner SHALL prevalerse de una barrera persistente de admisión por destino canónico y del bloqueo de sesión PostgreSQL para coordinar con los participantes compatibles. La infraestructura MUST acreditar el contexto de cada participante por un canal activo controlado por el runner antes de cargar la aplicación, importar la suite o habilitar su preparación. Los procesos de aplicación MUST usar el destino y modo aprobados, sin recurrir a valores por defecto.
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:6096:    - **GIVEN** una reserva activa y una señal de pérdida del canal, bloqueo, destino, privilegios o frontera operativa, o evidencia de actividad inesperada que el adaptador no puede acreditar
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:6178:     2. Con la marca propia, el supervisor abre únicamente la conexión de control de solo lectura, comprueba destino/rol/privilegios y adquiere el mismo bloqueo consultivo de sesión de Playwright, con plazo y señal de pérdida. La entrada no habilita escrituras hasta completar la admisión. El bloqueo evita colisión con participantes cooperantes que apuntan a la misma base. No impide SQL de clientes externos y puede desaparecer al caer su sesión. La marca es la barrera persistente para recorridos declarados; la topología restringe el acceso de los demás. Una inspección de conexiones puede detectar actividad inesperada según la visibilidad disponible. Un recuento vacío, un PID o `application_name` aislados son evidencia insuficiente para admitir, atribuir propiedad o acreditar cierre.
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:6321:**Diagnóstico y propuesta.** `base-testing` verifica destino, identidad y privilegios. Playwright coordina sus recorridos mediante un bloqueo de sesión, una marca por copia de trabajo y supervisión de procesos. Falta una acreditación que llegue al proceso que importa la aplicación y siga vigente hasta el cierre. La auditoría confirmó que `helpers.ts` carga la app antes de los hooks y que el agregador conserva el `NODE_ENV` heredado para Node.
    docs/sesiones\ailen-spec-fixtures-usuario-uuid-externo.md:7176:    Aplicar la decisión 56. Antes de implementar, confirmar que el proceso de los comandos previstos puede usar PostgreSQL local exclusivo de testing con co
    ... command output truncated for persistence ...
    l-pedidos.md:5371:        export default mergeConfig(base, { envFile: false });
    docs/sesiones\ailen-tdd-finalizacion-real-pedidos.md:5522:        export default mergeConfig(base, { envFile: false });
    docs/sesiones\ailen-tdd-finalizacion-real-pedidos.md:5766:        export default mergeConfig(base, { envFile: false });
    docs/sesiones\ailen-tdd-finalizacion-real-pedidos.md:5934:        if ($LASTEXITCODE -eq 0) { git commit --amend -m 'test: reproducir el bloqueo IPC del participante de pedidos (rojo)' -m 'RED sobre 3767912 con Node 22: los casos y el hook terminan con IPC activo, pero el participante no sale. Dos regresiones de protocolo también fallan: falta la confirmación de trabajo y se acepta una salida 0 sin evidencia de ejecución.' -m 'Co-Authored-By: Codex <codex@openai.com>' }
    docs/sesiones\ailen-tdd-finalizacion-real-pedidos.md:5964:        export default mergeConfig(base, { envFile: false });
    docs/sesiones\ailen-tdd-finalizacion-real-pedidos.md:6135:        export default mergeConfig(base, { envFile: false });
    docs/sesiones\ailen-tdd-finalizacion-real-pedidos.md:6169:        git commit -m 'feat: completar el participante reservado de pedidos sin bloquear IPC (verde)' -m 'GREEN: 77 regresiones pertinentes con Node 22, typecheck y git diff --check. El stream termina sin que el IPC retenga el event loop. El controlador exige confirmación de trabajo y salida natural antes de considerar exitoso el participante.' -m 'Co-Authored-By: Codex <codex@openai.com>'
    docs/sesiones\ailen-tdd-finalizacion-real-pedidos.md:6202:Vitest conservó los `setupFiles` y usó `envFile: false`. Eliminé la configuración temporal y la adaptación local para el error de `os.userInfo()` de `tsx` en Windows. El piloto real en WSL2 queda sin verificar. No hubo push ni PR.
    docs/sesiones\ailen-tdd-cierre-participante-pedidos.md:57:Ejecutar únicamente las regresiones pertinentes, typecheck y git diff --check. Mantener envFile:false en las pruebas aisladas cuando corresponda y retirar cualquier configuración temporal.
    docs/sesiones\ailen-tdd-cierre-participante-pedidos.md:568:    import { Server, Socket } from 'node:net';
    docs/sesiones\ailen-tdd-cierre-participante-pedidos.md:583:    Socket.prototype.connect = () => { throw new Error('La regresión de Node no permite conectarse.'); };
    docs/sesiones\ailen-tdd-cierre-participante-pedidos.md:2063:    $ node -e "const n=process.binding('natives'); for(const k of ['internal/child_process','internal/test_runner/runner','internal/test_runner/harness']) { const lines=n[k].split('\n'); for(let i=0;i<lines.length;i++) if(/maybeClose|removeAllListeners|process\.exit|disconnect|_closesNeeded/.test(lines[i])) console.log(k,i+1,lines[i]); }"; rg -n 'envFile|pedidos-runner|conectarCanal|spawn|close' tests/vitest/reserva-canal-control-piloto.vitest.test.ts tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts tests/vitest/reserva-preparacion-pedidos.vitest.test.ts
    docs/sesiones\ailen-tdd-cierre-participante-pedidos.md:2106:    $ node -e "const n=process.binding('natives'); const s=n['internal/child_process'].split('\n'); for(const [a,b] of [[620,650],[915,950]]) console.log(s.slice(a-1,b).join('\n')); const t=n['internal/test_runner/harness'].split('\n'); console.log(t.slice(202,242).join('\n'));"; Get-Content -Encoding UTF8 tests/vitest/reserva-canal-control-piloto.vitest.test.ts; Get-Content -Encoding UTF8 tests/vitest/reserva-entrada-piloto-docker.vitest.test.ts -TotalCount 130; rg -n 'pedidos-runner|envFile' tests/vitest vitest.config.ts
    docs/sesiones\ailen-tdd-cierre-participante-pedidos.md:3196:    $ "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" -Command '$pilotoConfig = Join-Path (Get-Location) '"'vitest.piloto-temporal.mts'if (Test-Path -LiteralPath "'$pilotoConfig) { throw '"'Ya existe la configuración temporal' }try {  Set-Content -LiteralPath "'$pilotoConfig -Encoding UTF8 -Value '"'export default { test: { envFile: false, include: [\"tests/vitest/**/*.vitest.test.ts\"] }, envFile: false }'  node node_modules/vitest/vitest.mjs run --config "'$pilotoConfig tests/vitest/reserva-canal-control-piloto.vitest.test.ts -t '"'observa la salida real|vence.*cierre|vencimiento del cierre'  "'$pilotoExit = $LASTEXITCODE} finally {  Remove-Item -LiteralPath $pilotoConfig}exit $pilotoExit'
    docs/sesiones\ailen-tdd-cierre-participante-pedidos.md:3201:Conservá la configuración existente de Vitest, incluyendo los setupFiles, mediante mergeConfig y envFile:false. Ejecutá las mismas regresiones RED focalizadas y eliminá la configuración temporal al finalizar.
    docs/sesiones\ailen-tdd-cierre-participante-pedidos.md:3205:Voy a volver a correr las dos regresiones RED con `mergeConfig`, los `setupFiles` del proyecto y `envFile: false`. La configuración temporal se elimina al terminar.
    docs/sesiones\ailen-tdd-cierre-participante-pedidos.md:3404:        export default mergeConfig(base, { envFile: false });
    docs/sesiones\ailen-tdd-cierre-participante-pedidos.md:3468:        git commit -m 'test: reproducir el bloqueo del piloto reservado de pedidos (rojo)' -m 'RED en Node 22: el participante sale y el estado sigue pendiente tras desconectar IPC. Al vencer el cierre del adjunto, el host conserva el proceso y los pipes referenciados.' -m 'Co-authored-by: Codex <codex@openai.com>'
    docs/sesiones\ailen-tdd-cierre-participante-pedidos.md:3476:        git commit -m 'test: reproducir el bloqueo del piloto reservado de pedidos (rojo)' -m 'RED en Node 22: el participante sale y el estado sigue pendiente tras desconectar IPC. Al vencer el cierre del adjunto, el host conserva el proceso y los pipes referenciados.' -m 'Co-authored-by: Codex <codex@openai.com>'
    docs/sesiones\ailen-tdd-cierre-participante-pedidos.md:3620:        export default mergeConfig(base, { envFile: false });
    docs/sesiones\ailen-spec-migracion-tests-funcionales-tp4.md:3778:    +2. En la fase autorizada posterior, antes de importar la aplicación o abrir conexiones, constatar en cada proceso el modo efectivo y la configuración permitida, con evidencia sin secretos. Con modo ausente, development, production o configuración incompleta debe bloquearse el uso del auxiliar antes de escribir. Revisar src/testing/arranque.ts:19-39 y tests/usuario-exclusivo.ts:13-28,43 en adelante. No cargar la suite hasta acreditar que su entorno heredado satisface esas condiciones. No cambiar process.env desde el test.
    docs/sesiones\ailen-tdd-playwright-e2e-integracion-rojo.md:81:Quedan pendientes los adaptadores reales, identificación del proceso y su señal, prueba efectiva del bloqueo asesor y su conexión, exclusión entre procesos, permisos reales, transporte HTTP contra resolvers, reset y seed reales, terminación del árbol de procesos, inspección del entorno y artefactos reales, almacenamiento de Chromium y listados definitivos. No se acreditan CA completos. Sin PostgreSQL, Docker, Chromium, npm test, test:db real, mutaciones ni recorridos. Sin cambios de producción, guardas, frontend, dependencias ni commits. Se detiene antes de 3.1 y 3.2.
    docs/sesiones\ailen-spec-correccion-limpieza-pedidos-test.md:1656:    $ rg 'pedidos.test.ts|limpieza-pedidos|test:node|test:vitest' package.json tests/vitest/fixtures/approved-node-selections.json; rg 'export |current_|privile|guard|pg' src/testing/aislamiento.ts src/db.ts tests/aislar-pg.cjs scripts/test-aggregate.ts vitest.config.ts; rg -A5 'CA-19|CA-20' openspec/specs/crear-pedido/spec.md; rg 'bloque|ejecut|aprob' openspec/changes/migracion-tests-funcionales-tp4/tasks.md; rg 'Node|heredad|npm test' docs/base-testing.md; rg 'CA-4 |limpieza-pedidos-test' openspec/changes -g 'spec.md' | Select-String 'limpieza-pedidos-test'
    docs/sesiones\ailen-spec-correccion-limpieza-pedidos-test.md:2396:    Revalidar las garantías y la evidencia en una transacción con un único cliente, bloqueando la fila por ID. Usar exclusivamente `DELETE FROM pedidos WHERE id = $1` con el ID acreditado como parámetro. Exigir una fila afectada y verificar la igualdad con la instantánea tras la cascada antes de confirmar. Revertir ante fallo cuando sea posible y liberar el cliente. Conservar cada causa, incluida una reversión fallida, mediante error agregado si hay varias. Ante estado incierto, informar y aislar la base sin otro intento por aproximación. No reiniciar secuencias ni usar reset, seed o limpieza masiva.
    docs/sesiones\ailen-playwright-e2e-lectura-chat.md:343:    Revisión humana del verde parcial: queda pendiente vincular el controlador al servidor propio previamente verificado y garantizar el cierre efectivo de procesos ante errores antes de liberar el bloqueo de la base. Estas garantías deberán acreditarse durante la integración real. No se consideran completados CA-5, CA-6 ni CA-9.
    docs/sesiones\ailen-playwright-e2e-lectura-chat.md:790:    import { createServer } from 'node:net';
    docs/sesiones\ailen-playwright-e2e-lectura-chat.md:5874:    Quedan pendientes los adaptadores reales, identificación del proceso y su señal, prueba efectiva del bloqueo asesor y su conexión, exclusión entre procesos, permisos reales, transporte HTTP contra resolvers, reset y seed reales, terminación del árbol de procesos, inspección del entorno y artefactos reales, almacenamiento de Chromium y listados definitivos. No se acreditan CA completos. Sin PostgreSQL, Docker, Chromium, npm test, test:db real, mutaciones ni recorridos. Sin cambios de producción, guardas, frontend, dependencias ni commits. Se detiene antes de 3.1 y 3.2.
    docs/sesiones\ailen-playwright-e2e-lectura-chat.md:10213:    import { createServer } from 'node:net';
    docs/sesiones\ailen-playwright-e2e-lectura-chat.md:10777:    import { createServer } from 'node:net';
    docs/sesiones\ailen-playwright-e2e-lectura-chat.md:14626:    import { createServer } from 'node:net';
    docs/sesiones\ailen-playwright-e2e-lectura-chat.md:17670:        import { connect, type Socket } from 'node:net';
    docs/sesiones\ailen-playwright-e2e-lectura-chat.md:18656:    Revisión humana del verde parcial: queda pendiente vincular el controlador al servidor propio previamente verificado y garantizar el cierre efectivo de procesos ante errores antes de liberar el bloqueo de la base. Estas garantías deberán acreditarse durante la integración real. No se consideran completados CA-5, CA-6 ni CA-9.
    docs/sesiones\ailen-playwright-e2e-lectura-chat.md:22215:    import { connect, type Socket } from 'node:net';
    docs/sesiones\ailen-playwright-e2e-lectura-chat.md:22543:    import { connect, type Socket } from 'node:net';
    docs/sesiones\ailen-tdd-playwright-e2e-infra-rojo.md:1704:    import { createServer } from 'node:net';
    docs/sesiones\ailen-tdd-playwright-e2e-infra-rojo.md:2303:    import { createServer } from 'node:net';
    docs/sesiones\ailen-tdd-playwright-e2e-infra-verde.md:679:    import { createServer } from 'node:net';
    docs/sesiones\ailen-playwright-e2e-ca6-arbol-chat.md:343:    Revisión humana del verde parcial: queda pendiente vincular el controlador al servidor propio previamente verificado y garantizar el cierre efectivo de procesos ante errores antes de liberar el bloqueo de la base. Estas garantías deberán acreditarse durante la integración real. No se consideran completados CA-5, CA-6 ni CA-9.
    docs/sesiones\ailen-playwright-e2e-ca6-arbol-chat.md:790:    import { createServer } from 'node:net';
    docs/sesiones\ailen-playwright-e2e-ca6-arbol-chat.md:5874:    Quedan pendientes los adaptadores reales, identificación del proceso y su señal, prueba efectiva del bloqueo asesor y su conexión, exclusión entre procesos, permisos reales, transporte HTTP contra resolvers, reset y seed reales, terminación del árbol de procesos, inspección del entorno y artefactos reales, almacenamiento de Chromium y listados definitivos. No se acreditan CA completos. Sin PostgreSQL, Docker, Chromium, npm test, test:db real, mutaciones ni recorridos. Sin cambios de producción, guardas, frontend, dependencias ni commits. Se detiene antes de 3.1 y 3.2.
    docs/sesiones\ailen-playwright-e2e-ca6-arbol-chat.md:10213:    import { createServer } from 'node:net';
    docs/sesiones\ailen-playwright-e2e-ca6-arbol-chat.md:10777:    import { createServer } from 'node:net';
    docs/sesiones\ailen-playwright-e2e-ca6-arbol-chat.md:14626:    import { createServer } from 'node:net';
    docs/sesiones\ailen-playwright-e2e-ca6-arbol-chat.md:17670:        import { connect, type Socket } from 'node:net';
    docs/sesiones\ailen-playwright-e2e-ca6-arbol-chat.md:18656:    Revisión humana del verde parcial: queda pendiente vincular el controlador al servidor propio previamente verificado y garantizar el cierre efectivo de procesos ante errores antes de liberar el bloqueo de la base. Estas garantías deberán acreditarse durante la integración real. No se consideran completados CA-5, CA-6 ni CA-9.
    docs/sesiones\ailen-playwright-e2e-ca6-arbol-chat.md:22215:    import { connect, type Socket } from 'node:net';
    docs/sesiones\ailen-playwright-e2e-ca6-arbol-chat.md:22543:    import { connect, type Socket } from 'node:net';
    docs/sesiones\ailen-tdd-playwright-e2e-integracion-verde-chat.md:343:    Revisión humana del verde parcial: queda pendiente vincular el controlador al servidor propio previamente verificado y garantizar el cierre efectivo de procesos ante errores antes de liberar el bloqueo de la base. Estas garantías deberán acreditarse durante la integración real. No se consideran completados CA-5, CA-6 ni CA-9.
    docs/sesiones\ailen-tdd-playwright-e2e-integracion-verde-chat.md:790:    import { createServer } from 'node:net';
    docs/sesiones\ailen-tdd-playwright-e2e-integracion-verde-chat.md:5874:    Quedan pendientes los adaptadores reales, identificación del proceso y su señal, prueba efectiva del bloqueo asesor y su conexión, exclusión entre procesos, permisos reales, transporte HTTP contra resolvers, reset y seed reales, terminación del árbol de procesos, inspección del entorno y artefactos reales, almacenamiento de Chromium y listados definitivos. No se acreditan CA completos. Sin PostgreSQL, Docker, Chromium, npm test, test:db real, mutaciones ni recorridos. Sin cambios de producción, guardas, frontend, dependencias ni commits. Se detiene antes de 3.1 y 3.2.
    docs/sesiones\ailen-tdd-playwright-e2e-integracion-verde-chat.md:10213:    import { createServer } from 'node:net';
    docs/sesiones\ailen-tdd-playwright-e2e-integracion-verde-chat.md:10777:    import { createServer } from 'node:net';
    docs/sesiones\ailen-tdd-playwright-e2e-integracion-verde-chat.md:14626:    import { createServer } from 'node:net';
    docs/sesiones\ailen-tdd-playwright-e2e-integracion-verde-chat.md:17670:        import { connect, type Socket } from 'node:net';
    docs/sesiones\ailen-tdd-playwright-e2e-integracion-verde-chat.md:18656:    Revisión humana del verde parcial: queda pendiente vincular el controlador al servidor propio previamente verificado y garantizar el cierre efectivo de procesos ante errores antes de liberar el bloqueo de la base. Estas garantías deberán acreditarse durante la integración real. No se consideran completados CA-5, CA-6 ni CA-9.
    ## Context
    
    La especificación migracion-tests-funcionales-tp4 establece siete casos
    complementarios que cubren ocho equivalencias históricas pendientes.
    
    Los PR #195 y #196 integraron la infraestructura de reserva exclusiva
    y la adopción operativa de CA-19 y CA-20 de pedidos.
    
    El piloto de catálogo y el participante de pedidos constituyen
    antecedentes, pero sus selecciones no autorizan esta suite.
    
    La preparación estática de los siete casos se conserva en el commit
    aba2439 de feat/migracion-tests-funcionales-tp4-impl.
    
    ## Goals / Non-Goals
    
    - Acreditar la ejecución efectiva de los siete casos originales.
    - Reutilizar los mecanismos existentes de reserva, operación y cierre.
    - Preservar las aserciones funcionales y las garantías de limpieza.
    - Mantener el aislamiento de Vitest.
    - Evitar nuevas modalidades operativas sin acreditación.
    
    Quedan fuera los cambios productivos, la migración de seguridad,
    Playwright, el retiro de REST y la habilitación de baterías generales.
    
    ## Decisions
    
    ### 1. Selección y acreditación
    
    El participante deberá estar autorizado exclusivamente para CA-1 a CA-7
    de migracion-tests-funcionales-tp4, en NODE_ENV=test.
    
    La acreditación deberá preceder a la carga de la suite, la aplicación,
    la construcción de pools, la preparación y la escucha HTTP.
    
    Se reutilizarán la barrera persistente, el canal activo, el supervisor
    y las capacidades de reserva existentes.
    
    No se aceptarán identificadores copiados, variables de entorno o
    conexiones exitosas como sustitutos de la acreditación efectiva.
    
    ### 2. Preparación del destino
    
    El destino deberá ser privado, descartable y autorizado según
    la decisión 56, base-testing y reserva-exclusiva-testing.
    
    Se verificará el catálogo de referencia de 20 productos activos,
    sus valores esperados y las mesas necesarias.
    
    La preparación podrá incorporar únicamente los datos autorizados
    necesarios en el destino privado, con propiedad comprobable.
    
    No se utilizarán reset, seed, inicializaciones globales, TRUNCATE,
    borrados masivos ni reinicios de secuencias.
    
    No se derivarán las expectativas funcionales de los datos observados
    ni se alterarán registros incompatibles para obtener un resultado verde.
    
    Se distinguirá el estado anterior a la preparación del estado de
    referencia utilizado durante cada caso.
    
    ### 3. Usuarios exclusivos y sesiones
    
    Se preservarán las garantías de tests/usuario-exclusivo.ts:
    identidad aleatoria, propiedad por ID, nombre y hash, entorno autorizado,
    destino efectivo, privilegios y comprobación de residuos.
    
    La incompatibilidad de la fachada reservada deberá resolverse mediante
    un adaptador o contrato revisado, sin fabricar metadatos ni eliminar
    comprobaciones del cliente efectivo.
    
    Cada caso utilizará usuarios y agentes independientes.
    
    Las sesiones propias deberán identificarse y retirarse antes de la
    baja del usuario, incluso ante errores del caso o pérdida de la
    respuesta del login.
    
    La propiedad no se inferirá únicamente de una cookie recibida.
    
    Si no puede determinarse el resultado de una escritura o la propiedad
    de una sesión, se conservará la barrera y se informará la incertidumbre.
    
    ### 4. Transporte HTTP
    
    El participante utilizará un servidor propio con escucha privada,
    dentro del recorrido acreditado.
    
    Los casos realizarán peticiones POST /graphql con JSON real,
    variables tipadas y cookies propias.
    
    Se preservarán csrfPrevention y los contratos vigentes de sesión.
    
    No se utilizarán endpoints REST para preparar o ejecutar los siete casos.
    
    Las conexiones de la aplicación deberán permanecer sujetas al
    proveedor reservado y a las capacidades de petición correspondientes.
    
    ### 5. Propiedad y limpieza de pedidos
    
    Se reutilizarán las garantías de limpieza individual integradas
    mediante el PR #196, sin trasladar su autorización específica.
    
    Antes de cada creación se conservará una instantánea lógica de las
    filas afectadas.
    
    El ID devuelto deberá registrarse antes de las restantes aserciones
    y acreditarse como perteneciente a la petición del caso.
    
    La limpieza utilizará SQL parametrizado y el mismo cliente acreditado
    durante la comprobación, el borrado individual y la verificación
    transaccional.
    
    Se retirarán únicamente los ítems y la cabecera propios.
    
    Se comprobará la preservación de los registros anteriores, incluso
    ante coincidencias de cliente o mesa y fallos de aserción.
    
    CA-7 comprobará también la recuperación exacta de los valores
    iniciales de facturación después de retirar el pedido propio.
    
    Ante ID ausente, propiedad dudosa o escritura incierta, no se
    realizarán borrados por cliente, mesa, prefijo ni marca.
    
    Se conservarán conjuntamente los errores del caso y de limpieza.
    
    ### 6. Integración al runner
    
    Se propone conservar la selección funcional explícita y la
    compatibilidad de la selección global de Node, sin incorporar
    los siete casos a Vitest ni a la batería de seguridad.
    
    La selección concreta, el modo efectivo y el mecanismo de delegación
    deberán acordarse expresamente antes de modificar los runners.
    
    No se incorporará el archivo al patrón tests/*.test.ts mientras
    no exista una entrada compatible y segura.
    
    No se cambiará process.env desde los casos ni se habilitarán
    modalidades heredadas sin acreditación.
    
    Cada selección autorizada deberá ejecutar exactamente una vez
    cada CA previsto, sin omisiones ni resultados exitosos ficticios.
    
    La aprobación de esta adopción no autoriza por sí sola las
    baterías generales ni otras suites.
    
    ### 7. Regresiones aisladas y evidencia
    
    Las regresiones deberán ejercitar los mecanismos reales de
    acreditación con puertos simulados, sin aplicación, red,
    PostgreSQL ni Docker reales.
    
    Se comprobarán rechazos previos a efectos, selección incorrecta,
    pérdida de garantías, propiedad, limpieza y cierre.
    
    No se admitirán dobles que confirmen siempre la acreditación.
    
    Se conservarán las regresiones existentes de reserva exclusiva
    y de limpieza de pedidos.
    
    Los cambios nuevos de infraestructura seguirán RED y GREEN auténticos.
    
    Los casos funcionales sobre comportamiento existente conservarán
    el primer resultado auténtico según el acuerdo previo del equipo.
    No se fabricarán fallos funcionales.
    
    ### 8. Validación operativa
    
    La ejecución real requiere integración revisada, perfil autorizado,
    custodia vigente, destino privado y selección exacta.
    
    Se acreditarán preparación, petición, persistencia, limpieza
    y cierre de todos los recursos.
    
    Se registrarán revisión, selección, entorno saneado, resultados
    individuales, código de salida y evidencia de cierre.
    
    El supervisor solo liberará la reserva tras confirmación positiva
    de cierre y ausencia de incertidumbre pendiente.
    
    Las reservas retenidas seguirán el procedimiento existente
    de recuperación supervisada.
    
    ## Risks / Trade-offs
    
    - Ampliación accidental de autorizaciones de otros consumidores.
    - Incompatibilidad entre fixtures y conexiones reservadas.
    - Pérdida de sesiones propias ante respuestas HTTP incompletas.
    - Preparación que altere datos anteriores o expectativas literales.
    - Descubrimiento automático antes de acreditar la suite.
    - Confusión entre verificación aislada y ejecución real.
    
    Ante contradicciones o falta de garantías se mantendrá el bloqueo
    y se elevará la decisión correspondiente al equipo.
    ## Why
    
    La migración funcional del TP4 requiere siete casos complementarios GraphQL.
    La infraestructura de reserva exclusiva integrada mediante los PR #195 y
    #196 acredita consumidores específicos, pero no habilita automáticamente
    esta nueva selección.
    
    La preparación de los casos identificó además una incompatibilidad entre
    la fachada de conexiones reservadas y las comprobaciones de destino
    exigidas por el auxiliar de usuarios exclusivos.
    
    Es necesario acreditar la integración operativa antes de ejecutar los casos.
    
    ## What Changes
    
    - Incorporar una selección reservada específica para CA-1 a CA-7 de
      migracion-tests-funcionales-tp4.
    - Reutilizar el supervisor, las guardas y los transportes reservados.
    - Acreditar la preparación del catálogo y las mesas de referencia.
    - Habilitar usuarios exclusivos y sesiones propias sin debilitar sus guardas.
    - Conectar los casos a un servidor GraphQL HTTP privado.
    - Acreditar la propiedad, persistencia y limpieza individual de los pedidos.
    - Verificar la adopción mediante regresiones aisladas y una ejecución
      operativa posteriormente autorizada.
    - Acordar la integración al runner sin habilitar selecciones incompatibles.
    
    ## Impact
    
    - Capacidad afectada: migracion-tests-funcionales-tp4.
    - Infraestructura relacionada: reserva-exclusiva-testing, base-testing,
      testing-infrastructure y adopcion-reserva-limpieza-pedidos.
    - Código afectado: participante reservado, adaptadores de testing,
      auxiliares pertinentes y suite funcional complementaria.
    
    No se modifica la API, el SDL, los resolvers ni el comportamiento productivo.
    No se retiran pruebas REST ni se modifica la cobertura de seguridad.
    No se autoriza reset, seed, restauración destructiva ni ejecución general.
    
    La incorporación a runners existentes y cualquier modificación de
    contratos compartidos requieren revisión y acuerdo explícitos.
    ## 1. Revisión y aprobación
    
    - [ ] 1.1 Revisar y aprobar proposal, design, spec y tasks antes de implementar la adopción.
    - [ ] 1.2 Acordar la interfaz de usuarios exclusivos, sesiones y conexiones reservadas.
    - [ ] 1.3 Acordar la selección Node, delegación, modo efectivo y compatibilidad con el runner global.
    - [ ] 1.4 Coordinar con C los contratos de sesión, CSRF, hooks y ventanas exclusivas.
    - [ ] 1.5 Integrar la especificación aprobada en dev.
    
    ## 2. Acreditación y preparación
    
    - [ ] 2.1 Registrar RED auténtico de las nuevas regresiones de acreditación y selección.
    - [ ] 2.2 Implementar el participante reservado y las guardas previas a efectos (CA-AM-1).
    - [ ] 2.3 Verificar mediante RED y GREEN la preparación acreditada del catálogo y mesas (CA-AM-2).
    
    ## 3. Usuarios, sesiones y HTTP
    
    - [ ] 3.1 Registrar RED de las incompatibilidades de usuarios exclusivos y sesiones.
    - [ ] 3.2 Implementar la adaptación revisada sin debilitar las guardas (CA-AM-3).
    - [ ] 3.3 Acreditar propiedad y retirada de sesiones incluso ante fallos (CA-AM-4).
    - [ ] 3.4 Integrar el servidor privado y transporte GraphQL reservado (CA-AM-5).
    - [ ] 3.5 Verificar las regresiones aisladas correspondientes.
    
    ## 4. Pedidos y limpieza
    
    - [ ] 4.1 Reutilizar los mecanismos existentes de propiedad y limpieza transaccional (CA-AM-6).
    - [ ] 4.2 Verificar mediante RED y GREEN los caminos nuevos de fallo e incertidumbre (CA-AM-7).
    - [ ] 4.3 Conectar los siete casos preparados sin modificar sus aserciones funcionales.
    - [ ] 4.4 Verificar las regresiones aisladas y la preservación de las anteriores (CA-AM-8).
    
    ## 5. Integración y validación
    
    - [ ] 5.1 Revisar la implementación y comprobar typecheck y diff.
    - [ ] 5.2 Integrar la selección y delegación previamente aprobadas (CA-AM-9).
    - [ ] 5.3 Acreditar el perfil operativo, custodia, destino privado y selección exacta.
    - [ ] 5.4 Ejecutar únicamente CA-1 a CA-7 y registrar sus primeros resultados auténticos.
    - [ ] 5.5 Verificar limpieza, restauración lógica y cierre supervisado (CA-AM-10).
    - [ ] 5.6 Documentar evidencias, limitaciones y resultados en USO-DE-IA.md y documentación pertinente.
    - [ ] 5.7 Completar la revisión e integración del cambio.
    
    No marcar tareas sin evidencia correspondiente.
    No fabricar RED ni inferir resultados reales de verificaciones aisladas.
    Las baterías generales y el cierre de la migración funcional original
    permanecen sujetos a sus propias condiciones de autorización.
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
    ✓ • 1.88s

## Activity

    $ rg -n 'CA-|usuario|acredita|preparacion|limpieza' openspec/changes/{fixtures-usuario-uuid-externo,reserva-exclusiva-testing,base-testing} -g '*.md'
    En l�nea: 2 Car�cter: 98
    + ... on|limpieza' openspec/changes/{fixtures-usuario-uuid-externo,reserva- ...
    +                                                                 ~
    Falta un argumento en la lista de par�metros.
        + CategoryInfo          : ParserError: (:) [], ParentContainsErrorRecordException
        + FullyQualifiedErrorId : MissingArgument
    
    ✗ (1) • 154ms

## Activity

    $ rg -n 'vi\.|^it|^test|^import' tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts tests/vitest/reserva-operaciones.vitest.test.ts tests/vitest/reserva-guardas.vitest.test.ts
        rg -n 'preparacion|limpieza|crearPoolReservado' scripts/testing src/testing tests/adopcion-reserva-pedidos.ts
    tests/vitest/reserva-guardas.vitest.test.ts:1:import { basename } from 'node:path';
    tests/vitest/reserva-guardas.vitest.test.ts:2:import { expect, it, vi } from 'vitest';
    tests/vitest/reserva-guardas.vitest.test.ts:3:import configuracionVitest from '../../vitest.config';
    tests/vitest/reserva-guardas.vitest.test.ts:5:it('CA-14: Vitest instala la guarda de PostgreSQL antes del setup de estado', () => {
    tests/vitest/reserva-guardas.vitest.test.ts:15:it('CA-14: la guarda de Vitest no debe exponer el constructor directo de pg.Client', async () => {
    tests/vitest/reserva-guardas.vitest.test.ts:17:  const original = await vi.importActual<typeof import('pg')>('pg');
    tests/vitest/reserva-operaciones.vitest.test.ts:1:import { expect, it } from 'vitest';
    tests/vitest/reserva-operaciones.vitest.test.ts:2:import { crearGuardaOperaciones } from '../../src/testing/operaciones-reserva';
    tests/vitest/reserva-operaciones.vitest.test.ts:3:import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    tests/vitest/reserva-operaciones.vitest.test.ts:4:import type {
    tests/vitest/reserva-operaciones.vitest.test.ts:136:it.each(conexionesInvalidas)('CA-8: descarta el cliente con %s y revoca la acreditación', async (_, opciones) => {
    tests/vitest/reserva-operaciones.vitest.test.ts:153:it('CA-9: verifica catálogo y vigencia del cliente efectivo en cada acceso, incluso tras préstamo y reconexión', async () => {
    tests/vitest/reserva-operaciones.vitest.test.ts:176:it('CA-9: una validación anterior no habilita al reemplazo del cliente', async () => {
    tests/vitest/reserva-operaciones.vitest.test.ts:188:it.each(['reset', 'seed'] as const)('CA-9: deniega %s con token válido si el recorrido solo puede limpiar', async proposito => {
    tests/vitest/reserva-operaciones.vitest.test.ts:196:it('CA-9: un cliente no registrado no puede operar aunque su catálogo sea válido', async () => {
    tests/vitest/reserva-operaciones.vitest.test.ts:214:it.each(perdidasAntesDeEnviar)('CA-10: perder %s después del cotejo y antes del envío invalida el recorrido', async (motivo, operacion) => {
    tests/vitest/reserva-operaciones.vitest.test.ts:239:it('CA-10: una pérdida ya observable impide adquirir un cliente nuevo', async () => {
    tests/vitest/reserva-operaciones.vitest.test.ts:255:it.each(identidadesDudosas)('CA-11: conserva el recurso si %s y preserva el error previo', async (_, observados) => {
    tests/vitest/reserva-operaciones.vitest.test.ts:270:it('CA-11: la limpieza con propiedad inequívoca pasa por la misma guarda', async () => {
    tests/vitest/reserva-operaciones.vitest.test.ts:289:it.each(escriturasInciertas)('CA-11: un envío de %s sin respuesta queda incierto y no se reintenta (fallo de cierre: %s)',
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:2:import { Buffer } from 'node:buffer';
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:3:import { Socket } from 'node:net';
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:4:import { Pool, Client } from 'pg';
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:5:import { afterEach, beforeEach, expect, it, vi } from 'vitest';
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:6:import { conUsuarioExclusivo } from '../usuario-exclusivo';
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:33:  query: ReturnType<typeof vi.fn<Consulta>>;
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:34:  release: ReturnType<typeof vi.fn>;
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:45:const dobles = vi.hoisted(() => ({
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:52:  connect: vi.fn<() => Promise<Cliente>>(),
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:53:  validar: vi.fn(),
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:54:  verificar: vi.fn(),
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:55:  hash: vi.fn<(password: string, rounds: number) => Promise<string>>(),
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:56:  randomBytes: vi.fn<(size: number) => Buffer>(),
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:57:  Pool: vi.fn(function () {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:60:  Client: vi.fn(function () {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:65:vi.mock('pg', () => ({
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:74:vi.mock('node:crypto', async importOriginal => ({
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:79:vi.mock('bcryptjs', () => ({
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:83:vi.mock('../../src/db', () => ({
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:90:vi.mock('../../src/testing/arranque', () => ({
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:94:vi.mock('../../src/testing/aislamiento', () => ({
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:101:let red: ReturnType<typeof vi.spyOn>;
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:105:  vi.clearAllMocks();
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:118:  red = vi.spyOn(Socket.prototype, 'connect')
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:131:    vi.unstubAllEnvs();
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:132:    vi.restoreAllMocks();
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:137:  return vi.fn(async (_usuario: Identidad) => {});
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:141:  vi.stubEnv('DB_PORT', '5432');
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:309:      query: vi.fn(ejecutar),
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:310:      release: vi.fn(),
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:329:it('CA-14: dos fixtures superpuestos mantienen sus identidades', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:356:it('CA-15: usa el UUID exacto, rol, hash e id', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:381:it.each([
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:410:it('CA-17: rechaza colisión previa sin modificar la fila', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:430:it('CA-17: carrera después de lectura previa produce 23505', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:456:it.each(['hash', 'id', 'contradicción'] as const)(
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:486:it('CA-19: recupera alta sin respuesta por username y hash propios', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:504:it.each(['ambiguo', 'propietarioAusente'] as const)(
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:527:it.each(['entorno', 'pool', 'cliente', 'privilegios'] as const)(
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:561:it('CA-20: valida cada cliente antes de escribir', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:587:it('CA-20: revocación posterior al alta impide la baja', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:607:it.each([false, true])(
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:634:it.each(['residuo', 'bajaCero'] as const)(
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:650:it('CA-22: conserva error ordinario y error de limpieza en orden', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:668:it('CA-22: sanea errores del driver durante alta y limpieza', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:693:it('CA-22: sanea el error del driver durante la baja', async () => {
    tests/adopcion-reserva-pedidos.ts:3:  crearPoolReservado, instalarProveedorReservado, type InstalacionProveedorReservado,
    tests/adopcion-reserva-pedidos.ts:8:  preparacion?: ReturnType<typeof crearPoolReservado>;
    tests/adopcion-reserva-pedidos.ts:9:  persistencia: ReturnType<typeof crearPoolReservado>;
    tests/adopcion-reserva-pedidos.ts:10:  limpieza: ReturnType<typeof crearPoolReservado>;
    tests/adopcion-reserva-pedidos.ts:33:  const [lectura, preparacion, escucha] = esperado.capacidades;
    tests/adopcion-reserva-pedidos.ts:35:    preparacion === 'preparar' && escucha === 'escuchar';
    tests/adopcion-reserva-pedidos.ts:36:  const propositos = ['peticion', 'persistencia', 'limpieza'] as const;
    tests/adopcion-reserva-pedidos.ts:43:      (operativo && !contexto.capacidades.includes('preparacion')) ||
    tests/adopcion-reserva-pedidos.ts:74:        preparacion: operativo ? crearPoolReservado({ ...base, proposito: 'preparacion' }) : undefined,
    tests/adopcion-reserva-pedidos.ts:75:        persistencia: crearPoolReservado({ ...base, proposito: 'persistencia' }),
    tests/adopcion-reserva-pedidos.ts:76:        limpieza: crearPoolReservado({ ...base, proposito: 'limpieza' }),
    tests/adopcion-reserva-pedidos.ts:89:    for (const pool of [recorrido.preparacion, recorrido.persistencia, recorrido.limpieza]) {
    src/testing\operaciones-reserva.ts:5:export type PropositoOperacion = 'preparacion' | 'peticion' | 'persistencia' | 'limpieza' | 'commit' | 'reset' | 'seed';
    src/testing\operaciones-reserva.ts:68:  readonly operacion: OperacionReservada & { readonly proposito: 'limpieza' };
    src/testing\operaciones-reserva.ts:72:type MotivoRetencion = 'escritura-incierta' | 'propiedad-dudosa' | 'limpieza-pendiente' | 'cierre';
    src/testing\operaciones-reserva.ts:98:    readonly limpieza?: LimpiezaReservada;
    src/testing\operaciones-reserva.ts:231:      if (reversion && (operacion.proposito !== 'limpieza' || operacion.sql.trim().toUpperCase() !== 'ROLLBACK' ||
    src/testing\operaciones-reserva.ts:269:          operacion.proposito === 'limpieza' && !perdida.aborted && vigente()) {
    src/testing\operaciones-reserva.ts:302:      retener('limpieza-pendiente');
    src/testing\operaciones-reserva.ts:315:      retener('limpieza-pendiente');
    src/testing\operaciones-reserva.ts:328:      if (resultado.motivo !== 'reserva') fallosEscritura.push({ etapa: 'limpieza-pendiente' });
    src/testing\operaciones-reserva.ts:329:      retener('limpieza-pendiente');
    src/testing\operaciones-reserva.ts:335:    async terminarCaso({ errorOriginal, limpieza }) {
    src/testing\operaciones-reserva.ts:337:      if (limpieza) await resolverLimpieza(limpieza);
    src/testing\proveedor-conexiones-reservadas.ts:47:  proveedor = crearPoolReservado(instalacion);
    src/testing\proveedor-conexiones-reservadas.ts:55:export function crearPoolReservado(instalacion: InstalacionProveedorReservado): Pool {
    scripts/testing\control-piloto-docker.ts:58:const propositos = ['preparacion', 'peticion', 'persistencia', 'limpieza'];
    scripts/testing\participante-pedidos.ts:119:    const { preparacion } = reserva;
    scripts/testing\participante-pedidos.ts:120:    if (!preparacion) throw new Error('Falta la conexión de preparación autorizada.');
    scripts/testing\participante-pedidos.ts:125:      const alta = await preparacion.query<{ id: number }>(insertarMuffin, [...muffin]);
    scripts/testing\participante-pedidos.ts:141:        const baja = await reserva.limpieza.query<{ id: number }>(borrarMuffin, [id, ...muffin]);
    scripts/testing\participante-pedidos.ts:151:    if (errores.length) throw new AggregateError(errores, 'Falló la ejecución reservada o la limpieza de pedidos.');
    scripts/testing\participante-pedidos.ts:168:    contexto: { ...instalacion.contexto, capacidades: ['preparacion', 'peticion', 'persistencia', 'limpieza'] },
    scripts/testing\caso-piloto-catalogo.ts:6:  crearPoolReservado, instalarProveedorReservado, type InstalacionProveedorReservado,
    scripts/testing\caso-piloto-catalogo.ts:21:const capacidades = ['preparacion', 'peticion', 'persistencia', 'limpieza'] as const;
    scripts/testing\caso-piloto-catalogo.ts:27:  preparacion: Fachada, persistencia: Fachada, limpieza: Fachada,
    scripts/testing\caso-piloto-catalogo.ts:29:  preparacion: Query; persistencia: Query; limpieza: Query;
    scripts/testing\caso-piloto-catalogo.ts:39:    async preparacion<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []) {
    scripts/testing\caso-piloto-catalogo.ts:44:      const resultado = await preparacion.query(insertar, [...parametros]);
    scripts/testing\caso-piloto-catalogo.ts:67:    async limpieza<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []) {
    scripts/testing\caso-piloto-catalogo.ts:74:      const resultado = await limpieza.query(eliminar, [[...ids], [...nombres]]);
    scripts/testing\caso-piloto-catalogo.ts:109:        const preparacion = crearPoolReservado({ ...base, proposito: 'preparacion' });
    scripts/testing\caso-piloto-catalogo.ts:110:        const persistencia = crearPoolReservado({ ...base, proposito: 'persistencia' });
    scripts/testing\caso-piloto-catalogo.ts:111:        const limpieza = crearPoolReservado({ ...base, proposito: 'limpieza' });
    scripts/testing\caso-piloto-catalogo.ts:112:        for (const recurso of [preparacion, persistencia, limpieza]) cierres.push(() => recurso.end());
    scripts/testing\caso-piloto-catalogo.ts:127:        const consultas = consultasCasoCatalogo(preparacion, persistencia, limpieza);
    scripts/testing\caso-piloto-catalogo.ts:129:          preparacion: consultas.preparacion as Pool['query'],
    scripts/testing\caso-piloto-catalogo.ts:131:          limpieza: consultas.limpieza as Pool['query'],
    ✓ • 141ms

## Activity

    $ rg -n 'envFile|Socket.prototype.connect|bloque.*red' scripts tests/vitest docs/sesiones/ailen-tdd-adopcion-reserva-pedidos-operativa.md
        Get-Content -Encoding utf8 src/config.ts,src/testing/arranque.ts
    docs/sesiones/ailen-tdd-adopcion-reserva-pedidos-operativa.md:713:    openspec/changes/adopcion-reserva-limpieza-pedidos\tasks.md:25:- [ ] 4.4 Integrar las correcciones mediante PR revisado y mantener bloqueadas las ejecuciones reales no acreditadas.
    docs/sesiones/ailen-tdd-adopcion-reserva-pedidos-operativa.md:1090:          "description": "4.4 Integrar las correcciones mediante PR revisado y mantener bloqueadas las ejecuciones reales no acreditadas.",
    docs/sesiones/ailen-tdd-adopcion-reserva-pedidos-operativa.md:2361:    - Mantener bloqueadas las ejecuciones reales hasta completar las condiciones de integración y acreditación.
    docs/sesiones/ailen-tdd-adopcion-reserva-pedidos-operativa.md:3744:    Revalidar las garantías y la evidencia en una transacción con un único cliente, bloqueando la fila por ID. Usar exclusivamente `DELETE FROM pedidos WHERE id = $1` con el ID acreditado como parámetro. Exigir una fila afectada y verificar la igualdad con la instantánea tras la cascada antes de confirmar. Revertir ante fallo cuando sea posible y liberar el cliente. Conservar cada causa, incluida una reversión fallida, mediante error agregado si hay varias. Ante estado incierto, informar y aislar la base sin otro intento por aproximación. No reiniciar secuencias ni usar reset, seed o limpieza masiva.
    docs/sesiones/ailen-tdd-adopcion-reserva-pedidos-operativa.md:4154:    23:El runner SHALL prevalerse de una barrera persistente de admisión por destino canónico y del bloqueo de sesión PostgreSQL para coordinar con los participantes compatibles. La infraestructura MUST acreditar el contexto de cada participante por un canal activo controlado por el runner antes de cargar la aplicación, importar la suite o habilitar su preparación. Los procesos de aplicación MUST usar el destino y modo aprobados, sin recurrir a valores por defecto.
    docs/sesiones/ailen-tdd-adopcion-reserva-pedidos-operativa.md:4160:    77:- **GIVEN** una reserva activa y una señal de pérdida del canal, bloqueo, destino, privilegios o frontera operativa, o evidencia de actividad inesperada que el adaptador no puede acreditar
    tests/vitest\reserva-supervisor-piloto-docker.vitest.test.ts:357:it('CA-5: bloqueo ocupado impide acreditar o importar la suite y conserva la marca', async () => {
    tests/vitest\fixtures\pedidos-runner.ts:28:Socket.prototype.connect = () => { throw new Error('La regresión de Node no permite conectarse.'); };
    import path from 'path';
    
    /**
     * Configuración de la aplicación.
     *
     * -----------------------------------------------------------------------------
     * FALLA 1 — Cifrado de datos y gestión de secretos (Ajustes de configuración)
     * -----------------------------------------------------------------------------
     * Las credenciales de la base de datos y el secreto de sesión están escritos
     * a mano en el código fuente. Cualquiera que clone el repositorio las conoce.
     *
     * Corrección: leer todo desde variables de entorno (ver .env.example) o desde
     * un gestor de secretos, y no versionar ningún secreto.
     * -----------------------------------------------------------------------------
     */
    export default {
      port: Number(process.env.PORT || 3000),
      nodeEnv: process.env.NODE_ENV || 'development',
    
      db: {
        host: process.env.DB_HOST || 'db',
        port: Number(process.env.DB_PORT || 5432),
        database: process.env.DB_NAME || 'origen',
        // FALLA: la aplicación se conecta con el superusuario de la base de datos
        // (mínimos privilegios). Existe un usuario `origen_app` con permisos
        // reducidos para usar como corrección.
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
      },
    
      // FALLA: secreto fijo y predecible, escrito en el código.
      // Se necesita para firmar el token anti-CSRF (corrección del CSRF).
      sessionSecret: process.env.SESSION_SECRET,
    
      // FALLA: credenciales por defecto que nunca se cambian.
    
      uploadsDir: process.env.UPLOADS_DIR || path.join(__dirname, '..', 'uploads'),
    };
    import { verificarPrivilegiosTesting, formatoToken, type ClienteTesting } from './aislamiento';
    
    export interface EntornoTesting {
      readonly [nombre: string]: string | undefined;
    }
    
    export interface DependenciasArranqueTesting {
      adquirirCliente(): Promise<ClienteTesting>;
      inicializarBase?(): Promise<void>;
      escribir?(): Promise<void>;
      escuchar(token: string, host: string, claves: ClavesSeed): void | Promise<void>;
    }
    
    export interface ClavesSeed {
      readonly cliente: string;
      readonly barista: string;
    }
    
    export function validarEntornoTesting(entorno: EntornoTesting) {
      const { NODE_ENV, DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, SESSION_SECRET,
        TEST_RESET_TOKEN, TEST_CLIENT_PASSWORD, TEST_BARISTA_PASSWORD } = entorno;
      if (
        NODE_ENV !== 'test' || (DB_HOST !== '127.0.0.1' && DB_HOST !== 'db-test') ||
        !DB_PORT || !/^\d+$/.test(DB_PORT) || Number(DB_PORT) < 1 || Number(DB_PORT) > 65535 ||
        DB_NAME !== 'origen_test' || DB_USER !== 'origen_test_app' ||
        !DB_PASSWORD?.trim() || !SESSION_SECRET?.trim() || !TEST_CLIENT_PASSWORD?.trim() ||
        !TEST_BARISTA_PASSWORD?.trim() || !TEST_RESET_TOKEN || !formatoToken.test(TEST_RESET_TOKEN) ||
        SESSION_SECRET === TEST_RESET_TOKEN
      ) {
        throw new Error('Configuración de pruebas inválida.');
      }
      return {
        database: DB_NAME, usuario: DB_USER, host: DB_HOST, token: TEST_RESET_TOKEN,
        claves: { cliente: TEST_CLIENT_PASSWORD, barista: TEST_BARISTA_PASSWORD },
      };
    }
    
    export async function arrancarServidorTesting(
      entorno: EntornoTesting,
      dependencias: DependenciasArranqueTesting
    ): Promise<void> {
      const { database, usuario, host, token, claves } = validarEntornoTesting(entorno);
      try {
        const cliente = await dependencias.adquirirCliente();
        try {
          await verificarPrivilegiosTesting(cliente, database, usuario);
        } finally {
          cliente.release();
        }
      } catch {
        throw new Error('No se pudo verificar el entorno de pruebas.');
      }
      await dependencias.escuchar(token, host, claves);
    }
    ✓ • 188ms

## Reasoning

**Selecting capability-gap tests**

## Activity

    $ rg -n 'CA-|usuario|acredita|preparaci|limpieza' openspec/changes/fixtures-usuario-uuid-externo/specs openspec/changes/reserva-exclusiva-testing/specs openspec/changes/base-testing/specs
        rg -n '56|testing' decisiones.md
    openspec/changes/base-testing/specs\base-testing\spec.md:7:#### Scenario: CA-1 Mutaciones inexistentes fuera de test
    openspec/changes/base-testing/specs\base-testing\spec.md:16:#### Scenario: CA-2 Configuración ausente o insegura
    openspec/changes/base-testing/specs\base-testing\spec.md:24:#### Scenario: CA-3 Token ausente o inválido
    openspec/changes/base-testing/specs\base-testing\spec.md:31:#### Scenario: CA-4 Identidad efectiva o privilegios no autorizados
    openspec/changes/base-testing/specs\base-testing\spec.md:34:- **WHEN** `current_database()` o `current_user` no coincide con el destino y rol de testing esperados, o el rol es superusuario, puede crear roles/bases, hereda privilegios incompatibles, o dispone de permisos fuera del ámbito de testing
    openspec/changes/base-testing/specs\base-testing\spec.md:39:#### Scenario: CA-5 Controles de privilegios en preparación
    openspec/changes/base-testing/specs\base-testing\spec.md:43:- **THEN** el rol no es superusuario ni puede crear roles o bases
    openspec/changes/base-testing/specs\base-testing\spec.md:45:- **AND** la preparación administrativa verifica que no existan permisos sobre las bases de desarrollo y producción
    openspec/changes/base-testing/specs\base-testing\spec.md:53:#### Scenario: CA-6 Reset exitoso
    openspec/changes/base-testing/specs\base-testing\spec.md:55:- **GIVEN** la base aislada contiene usuarios, productos, pedidos, ítems, comentarios y sesiones de prueba
    openspec/changes/base-testing/specs\base-testing\spec.md:59:- **AND** quedan vacías `pedido_items`, `pedidos`, `comentarios`, `productos` y `usuarios`
    openspec/changes/base-testing/specs\base-testing\spec.md:63:#### Scenario: CA-7 Reset repetible
    openspec/changes/base-testing/specs\base-testing\spec.md:69:#### Scenario: CA-8 Fallo de reset
    openspec/changes/base-testing/specs\base-testing\spec.md:84:#### Scenario: CA-9 Seed inicial
    openspec/changes/base-testing/specs\base-testing\spec.md:90:- **AND** crea el usuario de testing cliente y barista con nombres y roles estables
    openspec/changes/base-testing/specs\base-testing\spec.md:94:#### Scenario: CA-10 Seed repetido y reproducibilidad
    openspec/changes/base-testing/specs\base-testing\spec.md:102:#### Scenario: CA-11 Fallo de seed
    openspec/changes/base-testing/specs\base-testing\spec.md:114:La infraestructura SHALL permitir conexión a PostgreSQL local y al servicio Docker de testing sin reutilizar la base, usuario, volumen, red ni nombres de contenedor habituales. PostgreSQL de testing no SHALL publicar un puerto al host. El comando habitual de Docker SHALL conservar su comportamiento. Las suites Vitest SHALL seguir ejecutándose sin conexión real a PostgreSQL y el comando funcional general SHALL no ejecutar operaciones destructivas de testing.
    openspec/changes/base-testing/specs\base-testing\spec.md:116:#### Scenario: CA-12 PostgreSQL local
    openspec/changes/base-testing/specs\base-testing\spec.md:123:#### Scenario: CA-13 Docker aislado
    openspec/changes/base-testing/specs\base-testing\spec.md:132:#### Scenario: CA-14 Guardia de Vitest conservado
    openspec/changes/base-testing/specs\base-testing\spec.md:141:#### Scenario: CA-15 Separación de comandos y cobertura
    openspec/changes/base-testing/specs\base-testing\spec.md:154:La suite destructiva autorizada SHALL intentar restaurar el estado lógico de CA-9 al terminar, incluso si falla una prueba. Solo se considerará restaurada la base cuando tanto `resetear` como `sembrar` confirmen éxito, en ese orden.
    openspec/changes/base-testing/specs\base-testing\spec.md:156:#### Scenario: CA-16 Limpieza tras ejecución exitosa
    openspec/changes/base-testing/specs\base-testing\spec.md:161:- **AND** al confirmar ambas operaciones quedan únicamente los productos activos de `CATALOGO` con sus valores originales y las dos cuentas de CA-9 con sus nombres, roles y credenciales configurados
    openspec/changes/base-testing/specs\base-testing\spec.md:164:#### Scenario: CA-17 Limpieza tras fallo de una prueba
    openspec/changes/base-testing/specs\base-testing\spec.md:168:- **THEN** se intenta la misma limpieza de CA-16 antes de detener Apollo o cerrar el pool
    openspec/changes/base-testing/specs\base-testing\spec.md:169:- **AND** si ambas operaciones tienen éxito se alcanza el mismo estado final de CA-16
    openspec/changes/base-testing/specs\base-testing\spec.md:172:#### Scenario: CA-18 Autorización de cada operación de limpieza
    openspec/changes/base-testing/specs\base-testing\spec.md:174:- **GIVEN** la suite destructiva inicia la limpieza final
    openspec/changes/base-testing/specs\base-testing\spec.md:176:- **THEN** reutiliza las operaciones autorizadas de testing con la configuración explícita y el token exigidos por CA-1 a CA-4
    openspec/changes/base-testing/specs\base-testing\spec.md:179:- **AND** no se utiliza SQL de limpieza alternativo ni se eluden las guardas.
    openspec/changes/base-testing/specs\base-testing\spec.md:181:#### Scenario: CA-19 Exclusión de la limpieza destructiva
    openspec/changes/base-testing/specs\base-testing\spec.md:183:- **GIVEN** `TEST_BASE_TESTING_RESET_SEED` está ausente o vale `0`, la configuración es inválida o CA-5 falla
    openspec/changes/base-testing/specs\base-testing\spec.md:185:- **THEN** no se ejecuta ninguna operación destructiva de limpieza
    openspec/changes/base-testing/specs\base-testing\spec.md:186:- **AND** el modo de solo lectura conserva el resultado de CA-5 y una configuración inválida o un fallo de CA-5 producen una salida con error.
    openspec/changes/base-testing/specs\base-testing\spec.md:188:#### Scenario: CA-20 Fallo de la limpieza final
    openspec/changes/base-testing/specs\base-testing\spec.md:190:- **GIVEN** la suite destructiva intenta la limpieza tras pruebas exitosas o fallidas
    openspec/changes/base-testing/specs\base-testing\spec.md:193:- **AND** si hubo un fallo de prueba se informa también el fallo original, distinguible del de limpieza
    openspec/changes/base-testing/specs\base-testing\spec.md:194:- **AND** se intenta detener Apollo y cerrar el pool aunque falle la limpieza
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:7:#### Scenario: CA-1 Perfil local acreditado o incompleto
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:14:#### Scenario: CA-2 Perfil Docker acreditado o incompleto
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:21:### Requirement: Reserva por destino y acreditación anterior a la carga
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:23:El runner SHALL prevalerse de una barrera persistente de admisión por destino canónico y del bloqueo de sesión PostgreSQL para coordinar con los participantes compatibles. La infraestructura MUST acreditar el contexto de cada participante por un canal activo controlado por el runner antes de cargar la aplicación, importar la suite o habilitar su preparación. Los procesos de aplicación MUST usar el destino y modo aprobados, sin recurrir a valores por defecto.
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:25:#### Scenario: CA-3 Arranque sin reserva autorizada
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:27:- **GIVEN** la entrada de un consumidor que exige reserva, sin canal autorizado o con una referencia copiada, señal de entorno o acreditación de otra ejecución
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:28:- **WHEN** el bootstrap intenta acreditar al proceso
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:31:#### Scenario: CA-4 Admisión y reconocimiento de participantes legítimos
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:35:- **THEN** recibe una acreditación para su destino, modo y capacidades y puede cargar su ruta autorizada en ese orden
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:38:#### Scenario: CA-5 Rechazo de otra ejecución independiente
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:44:#### Scenario: CA-6 Imports y preparación antes del primer efecto
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:47:- **WHEN** se observa el arranque por la entrada reservada con la acreditación pendiente, rechazada y aceptada
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:48:- **THEN** la evaluación de módulos, la construcción del pool, la preparación y la escucha solo aparecen en la traza después de la acreditación y de instalar la guarda
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:51:#### Scenario: CA-7 Modo y selección efectivos
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:60:La infraestructura SHALL comprobar la reserva en cada operación de una conexión potencialmente escritora. MUST verificar destino, identidad efectiva y de sesión y privilegios de `base-testing` en el mismo cliente que escribe, incluso tras un préstamo o reconexión. La preparación, las peticiones, la verificación de persistencia y la limpieza propia MUST permanecer dentro del recorrido acreditado.
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:62:#### Scenario: CA-8 Destino, identidad o privilegios incompatibles
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:64:- **GIVEN** un proceso admitido y una conexión candidata que tiene endpoint, base, usuario efectivo, usuario de sesión o privilegios incompatibles, o que no puede acreditar alguno
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:65:- **WHEN** la aplicación, un fixture o la preparación intenta operar con ese cliente
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:68:#### Scenario: CA-9 Continuidad y capacidades del recorrido
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:73:- **AND** solicitar reset o seed desde una selección de limpieza individual o usar un cliente no registrado se rechaza antes de la operación, incluso con un token de reset válido.
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:75:#### Scenario: CA-10 Pérdida observable antes de una escritura o limpieza
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:77:- **GIVEN** una reserva activa y una señal de pérdida del canal, bloqueo, destino, privilegios o frontera operativa, o evidencia de actividad inesperada que el adaptador no puede acreditar
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:79:- **THEN** la infraestructura invalida las acreditaciones afectadas y bloquea ese despacho y las limpiezas que necesiten la reserva, incluidas las originadas por una petición o un hook de cierre
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:82:#### Scenario: CA-11 Propiedad dudosa, fallo previo y resultado de escritura incierto
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:84:- **GIVEN** un error del caso y un recurso cuya propiedad no está acreditada, o una escritura ya enviada cuyo resultado no se pudo conocer tras perder garantías
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:85:- **WHEN** el recorrido intenta resolver la limpieza y termina
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:90:### Requirement: Cierre acreditado y liberación segura
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:94:#### Scenario: CA-12 Liberación con confirmación positiva
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:101:#### Scenario: CA-13 Descendiente o conexión sin cierre acreditado
    openspec/changes/reserva-exclusiva-testing/specs\reserva-exclusiva-testing\spec.md:112:#### Scenario: CA-14 Vitest sin acceso a PostgreSQL
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:3:### Requirement: Identidad opcional en la fixture exclusiva de usuario
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:7:#### Scenario: CA-14 Llamada sin UUID retrocompatible
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:14:#### Scenario: CA-15 UUID externo válido y username exacto
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:19:- **AND** crea el usuario con el rol solicitado, genera su contraseña independientemente de la marca, guarda el hash bcrypt y entrega el id retornado por el alta.
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:21:#### Scenario: CA-16 Entrada inválida o longitud incompatible
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:28:### Requirement: Colisión y propiedad del usuario de prueba
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:30:El auxiliar SHALL comprobar la ausencia del username exacto antes de insertar y MUST tratar como fallo una colisión confirmada por la restricción única durante el alta. La limpieza MUST acreditar propiedad por coincidencia única de username y hash propios y cotejar cualquier id devuelto por el alta. La baja MUST usar id, username y hash parametrizados.
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:32:#### Scenario: CA-17 Colisión en la lectura previa o durante el alta
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:39:#### Scenario: CA-18 UUID conocido con propiedad insuficiente
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:41:- **GIVEN** una limpieza con un candidato que coincide solo por username, con hash distinto, con id distinto del retornado o con identificación contradictoria
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:42:- **WHEN** el auxiliar comprueba la propiedad del supuesto usuario
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:45:#### Scenario: CA-19 Recuperación de alta sin respuesta
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:48:- **WHEN** el auxiliar busca el usuario con el username y el hash de esa invocación
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:50:- **AND** si no hay coincidencia acreditada o hay múltiples candidatos, conserva las filas e informa que no pudo limpiar con certeza
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:55:El auxiliar SHALL verificar entorno y destino del pool y de cada conexión antes de escribir y MUST verificar identidad y privilegios efectivos en cada cliente que ejecuta el alta o la baja. MUST liberar los clientes adquiridos y comprobar el efecto de la limpieza, preservando los fallos del caso y de cada etapa.
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:57:#### Scenario: CA-20 Guardas antes del alta y de la baja
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:61:- **THEN** esa operación no escribe y se reporta el fallo; en particular la limpieza revalida el destino y los privilegios antes de borrar
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:64:#### Scenario: CA-21 Limpieza verificada tras éxito o fallo del callback
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:67:- **WHEN** el auxiliar elimina el usuario cuya propiedad está confirmada
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:69:- **AND** comunica un fallo de limpieza si la baja no afecta exactamente una fila o si la relectura encuentra un residuo
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:72:#### Scenario: CA-22 Conservación y saneamiento de errores del recorrido y el cierre
    openspec/changes/fixtures-usuario-uuid-externo/specs\testing-infrastructure\spec.md:76:- **THEN** el `AggregateError` conserva primero el fallo inicial y luego el de limpieza, sin perder la identidad del error ordinario del callback
    60:| 56 | Base aislada, reset y seed para testing | Se utilizará una base PostgreSQL exclusiva de testing, con un usuario dedicado sin privilegios sobre las bases de desarrollo y producción. Las mutaciones `resetear` y `sembrar` se definirán en una extensión del SDL disponible exclusivamente con `NODE_ENV=test`, sin modificar el esquema de producción. Antes de ejecutar operaciones de escritura de reset o seed se comprobarán explícitamente la configuración y la identidad efectiva de la base y del usuario conectado. El reset limpiará los datos y las sesiones de prueba; el seed cargará datos reproducibles. El entorno de testing no deberá exponerse públicamente. Se mantendrá el aislamiento de Vitest y la compatibilidad con PostgreSQL local y Docker. | La consigna exige reset y seed antes de cada recorrido E2E y que las mutaciones no existan en producción. El aislamiento evita modificar accidentalmente datos reales y permite ejecutar pruebas reproducibles sin depender de la base de desarrollo. |
    ✓ • 282ms

## Activity

    $ rg -n 'envFile|startVitest' --glob '!docs/sesiones/*'
        Get-Content -Encoding utf8 tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts | Select-Object -Skip 96 -First 40
        Get-Content -Encoding utf8 src/testing/aislamiento.ts | Select-Object -First 70
        node --version
    
    const uuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91';
    const usernameEsperado = `fx_${uuid}`;
    
    let red: ReturnType<typeof vi.spyOn>;
    let inconsistencias: string[];
    
    beforeEach(() => {
      vi.clearAllMocks();
      inconsistencias = [];
    
      Object.assign(dobles.destino, {
        host: '127.0.0.1',
        port: 5432,
        database: 'origen_test',
        user: 'origen_test_app',
      });
    
      expect(Pool).toBe(dobles.Pool);
      expect(Client).toBe(dobles.Client);
    
      red = vi.spyOn(Socket.prototype, 'connect')
        .mockImplementation(() => {
          throw new Error('Acceso real de red bloqueado.');
        });
    });
    
    afterEach(() => {
      try {
        expect(inconsistencias).toEqual([]);
        expect(dobles.Pool).not.toHaveBeenCalled();
        expect(dobles.Client).not.toHaveBeenCalled();
        expect(red).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllEnvs();
        vi.restoreAllMocks();
      }
    });
    
    function casoVacio() {
    import { timingSafeEqual } from 'node:crypto';
    import { GraphQLError } from 'graphql';
    
    export interface EstadoPrivilegiosTesting {
      readonly database: string | null;
      readonly username: string | null;
      readonly session_username: string | null;
      readonly superuser: boolean;
      readonly createdb: boolean;
      readonly createrole: boolean;
      readonly replication: boolean;
      readonly bypassrls: boolean;
      readonly heredaPrivilegiosIncompatibles: boolean;
      readonly grantsFueraDeTesting: boolean;
    }
    
    export interface ClienteTesting {
      query(sql: string, values?: readonly unknown[]): Promise<{
        readonly rows: readonly EstadoPrivilegiosTesting[];
      }>;
      release(descartar?: boolean): void;
    }
    
    export interface DependenciasOperacionTesting {
      readonly token: string | undefined;
      readonly tokenEsperado: string;
      readonly databaseEsperada: string;
      readonly usernameEsperado: string;
      adquirirCliente(): Promise<ClienteTesting>;
      escribir(cliente: ClienteTesting): Promise<void>;
    }
    
    export const formatoToken = /^[a-fA-F0-9]{64}$/;
    
    export function denegarTesting(): never {
      throw new GraphQLError('No tenés permisos para esta operación.', {
        extensions: { code: 'FORBIDDEN' },
      });
    }
    
    export async function ejecutarOperacionTesting(
      dependencias: DependenciasOperacionTesting
    ): Promise<void> {
      const { token, tokenEsperado, databaseEsperada, usernameEsperado } = dependencias;
      if (!token || !formatoToken.test(token) || !formatoToken.test(tokenEsperado) ||
          !timingSafeEqual(Buffer.from(token), Buffer.from(tokenEsperado))) {
        denegarTesting();
      }
    
      const cliente = await dependencias.adquirirCliente();
      let descartar = true;
      try {
        await cliente.query('BEGIN');
        try {
          await verificarPrivilegiosTesting(cliente, databaseEsperada, usernameEsperado);
          await dependencias.escribir(cliente);
          await cliente.query('COMMIT');
          descartar = false;
        } catch (error) {
          await cliente.query('ROLLBACK');
          descartar = false;
          throw error;
        }
      } finally {
        cliente.release(descartar);
      }
    }
    
    const tablas = ['pedido_items', 'pedidos', 'comentarios', 'productos', 'usuarios'];
    const secuencias = tablas.map(tabla => tabla + '_id_seq');
    v22.23.3
    ✓ • 364ms

## Activity

    $ rg -n 'function startVitest|envFile' node_modules/vitest/dist node_modules/vite/dist -g '*.d.ts' -g '*.js' | Select-Object -First 28
        Get-Content -Encoding utf8 tsconfig.vitest.json
    node_modules/vite/dist\node\index.d.ts:3991:    envFile?: false;
    node_modules/vite/dist\node\chunks\dep-Cohbwjf9.js:16948:  const envFiles = getEnvFilesForMode(mode, envDir);
    node_modules/vite/dist\node\chunks\dep-Cohbwjf9.js:16949:  debug$b?.(`loading env files: %O`, envFiles);
    node_modules/vite/dist\node\chunks\dep-Cohbwjf9.js:16951:    envFiles.flatMap((filePath) => {
    node_modules/vite/dist\node\chunks\dep-Cohbwjf9.js:49249:  let envDir = config.envFile === false ? false : config.envDir;
    node_modules/vitest/dist\chunks\index.CK-t0WMg.js:675:function startVitestModuleRunner(options) {
    node_modules/vitest/dist\chunks\plugin.d.C8mmycim.d.ts:2684:declare function startVitest(cliFilters?: string[], options?: CliOptions, viteOverrides?: UserConfig$1, vitestOptions?: VitestOptions): Promise<Vitest>;
    node_modules/vitest/dist\chunks\plugin.d.C8mmycim.d.ts:2688:declare function startVitest(mode: VitestRunMode, cliFilters?: string[], options?: CliOptions, viteOverrides?: UserConfig$1, vitestOptions?: VitestOptions): Promise<Vitest>;
    node_modules/vitest/dist\chunks\cli-api.De07GUeT.js:13688:async function startVitest(modeOrCliFilters, cliFiltersOrOptions, optionsOrViteOverrides, viteOverridesOrVitestOptions, maybeVitestOptions) {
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
    ✓ • 900ms

## Reasoning

**Checking adopcion accreditation maps**

## Assistant

La fachada reservada solo expone consultas y préstamos. El auxiliar intenta leer `pool.options` antes de llegar a esas operaciones. Las regresiones van a ejercitar el auxiliar, `db.ts`, el proveedor y la guarda reales, con el canal de acreditación y el cliente PostgreSQL simulados.

## Activity

    $ Get-Content -Encoding utf8 tests/adopcion-reserva-pedidos.ts
        Get-Content -Encoding utf8 tests/vitest/reserva-guardas.vitest.test.ts,tests/vitest/reserva-pg-guard.vitest.test.ts
        rg -n 'NODE_ENV|ws: false|hmr: false|preloaded|dotenv' node_modules/vitest/dist/chunks/cli-api.De07GUeT.js | Select-Object -Last 20
        rg --files tests src | rg 'AGENTS.md$'
    import { arrancarParticipante, type EntradaParticipante, type CanalParticipante } from '../scripts/testing/bootstrap-reserva';
    import {
      crearPoolReservado, instalarProveedorReservado, type InstalacionProveedorReservado,
    } from '../src/testing/proveedor-conexiones-reservadas';
    
    type Adopcion = {
      verificar(): Promise<void>;
      preparacion?: ReturnType<typeof crearPoolReservado>;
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
      const [lectura, preparacion, escucha] = esperado.capacidades;
      const operativo = esperado.capacidades.length === 3 && lectura === 'leer' &&
        preparacion === 'preparar' && escucha === 'escuchar';
      const propositos = ['peticion', 'persistencia', 'limpieza'] as const;
      if (actual || esperado.seleccion.length !== 1 || esperado.seleccion[0] !== 'tests/pedidos.test.ts' ||
          (!operativo && (esperado.capacidades.length !== 1 || lectura !== 'leer')) ||
          contexto.ejecucion !== esperado.ejecucion || contexto.participante !== String(esperado.proceso.pid) ||
          contexto.destino.instancia !== esperado.destino.instancia || contexto.destino.base !== esperado.destino.base ||
          contexto.destino.base !== 'origen_test' || contexto.usuario !== 'origen_test_app' ||
          contexto.capacidades.length !== (operativo ? 4 : 3) ||
          (operativo && !contexto.capacidades.includes('preparacion')) ||
          !propositos.every(p => contexto.capacidades.includes(p))) {
        return { codigoSalida: 1 } as const;
      }
      const perdida = AbortSignal.any([canal.desconexion, puertos.sesion.perdida]);
      async function verificar() {
        if (perdida.aborted || !await instalacion.acreditarParticipante(contexto) || perdida.aborted) {
          throw new Error('Se perdió la reserva exclusiva de pedidos.');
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
            preparacion: operativo ? crearPoolReservado({ ...base, proposito: 'preparacion' }) : undefined,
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
        for (const pool of [recorrido.preparacion, recorrido.persistencia, recorrido.limpieza]) {
          try { await pool?.end(); }
          catch (error) {
            errores.push(error);
            try { recorrido.retener('escritura-incierta'); }
            catch (retencion) { errores.push(retencion); }
          }
        }
      }
      if (errores.length === 1) throw errores[0];
      if (errores.length > 1) throw new AggregateError(errores, 'Falló el recorrido reservado de pedidos o su cierre.');
      return salida;
    }
    import { basename } from 'node:path';
    import { expect, it, vi } from 'vitest';
    import configuracionVitest from '../../vitest.config';
    
    it('CA-14: Vitest instala la guarda de PostgreSQL antes del setup de estado', () => {
      const test = configuracionVitest.test;
      const archivos = [test?.setupFiles ?? []].flat().map(archivo => basename(archivo));
      const guarda = archivos.indexOf('vitest-pg-guard.ts');
      const restauracion = archivos.indexOf('vitest-state-setup.ts');
      expect(test?.sequence?.setupFiles).toBe('list');
      expect(guarda).toBeGreaterThanOrEqual(0);
      expect(restauracion).toBeGreaterThan(guarda);
    });
    
    it('CA-14: la guarda de Vitest no debe exponer el constructor directo de pg.Client', async () => {
      const protegido = await import('pg');
      const original = await vi.importActual<typeof import('pg')>('pg');
    
      // La comparación detecta la fuga sin construir ni consultar por el cliente original.
      expect(protegido.Pool, 'Pool debe seguir protegido por el setup').not.toBe(original.Pool);
      expect(protegido.Client, 'Client quedó accesible por fuera de la guarda de Pool').not.toBe(original.Client);
    });
    import net from 'node:net';
    import { expect, it, vi } from 'vitest';
    
    type Pg = typeof import('pg');
    type ModuloPg = Pg & { readonly default?: Pg };
    type ConstructorPg = 'Client' | 'Pool';
    type Exportacion = 'nombrada' | 'por defecto';
    
    const bloqueo = /PostgreSQL están deshabilitadas/;
    
    async function crearProtegido(tipo: ConstructorPg, exportacion: Exportacion) {
      const pg: ModuloPg = await import('pg');
      const original = await vi.importActual<ModuloPg>('pg');
      const Constructor = exportacion === 'nombrada' ? pg[tipo] : pg.default?.[tipo];
      if (!Constructor) throw new Error(`Falta la exportación ${exportacion} de ${tipo}`);
    
      // Si la guarda deja de sustituir el constructor, falla antes de instanciarlo.
      expect(Constructor).not.toBe(original[tipo]);
      expect(Constructor).not.toBe(original.default?.[tipo]);
      expect(original[tipo].prototype.isPrototypeOf(Constructor.prototype)).toBe(false);
      return new Constructor();
    }
    
    const variantes = [
      ['Client', 'nombrada'], ['Client', 'por defecto'], ['Pool', 'nombrada'], ['Pool', 'por defecto'],
    ] as const;
    
    it.each(variantes)('CA-14: pg.%s en la exportación %s bloquea accesos y cierra de forma inocua', async (tipo, exportacion) => {
      const transporte = vi.spyOn(net.Socket.prototype, 'connect').mockImplementation(() => {
        throw new Error('La guarda intentó usar un transporte real');
      });
      const protegido = await crearProtegido(tipo, exportacion);
    
      await expect(protegido.connect()).rejects.toThrow(bloqueo);
      await expect(protegido.query('SELECT $1', ['dato simulado'])).rejects.toThrow(bloqueo);
      await expect(protegido.query({ text: 'SELECT 1' })).rejects.toThrow(bloqueo);
    
      const conexion = vi.fn();
      expect(protegido.connect(conexion)).toBeUndefined();
      const error = expect.objectContaining({ message: expect.stringMatching(bloqueo) });
      if (tipo === 'Pool') {
        expect(conexion).toHaveBeenCalledExactlyOnceWith(error, undefined, expect.any(Function));
        const devolver = conexion.mock.calls[0][2];
        expect(devolver()).toBeUndefined();
      } else {
        expect(conexion).toHaveBeenCalledExactlyOnceWith(error);
      }
    
      const consulta = vi.fn();
      expect(protegido.query('SELECT $1', ['dato simulado'], consulta)).toBeUndefined();
      expect(consulta).toHaveBeenCalledExactlyOnceWith(error, undefined);
    
      const flujo = { submit: vi.fn(), callback: vi.fn() };
      expect(() => protegido.query(flujo)).toThrow(bloqueo);
      expect(flujo.submit).not.toHaveBeenCalled();
      expect(flujo.callback).not.toHaveBeenCalled();
    
      const cierre = vi.fn();
      expect(protegido.end(cierre)).toBeUndefined();
      expect(cierre).toHaveBeenCalledExactlyOnceWith();
      await expect(protegido.end()).resolves.toBeUndefined();
      expect(transporte).not.toHaveBeenCalled();
    });
    
    it('CA-14: Client comunica el rechazo al callback incluido en la configuración de consulta', async () => {
      const cliente = await crearProtegido('Client', 'nombrada');
      const callback = vi.fn();
      const consulta = { text: 'SELECT 1', callback };
    
      expect(cliente.query(consulta)).toBeUndefined();
      expect(callback).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ message: expect.stringMatching(bloqueo) }), undefined,
      );
    });
    5762:            environmentHash = hash("sha1", (process.env.NODE_ENV ?? "") + this.version + cacheConfig, "hex");
    12386:            // since we set `server.hmr: false`, Vite does not auto restart itself
    13782:    process.env.NODE_ENV ??= "test";
    ✗ (1) • 185ms

## Reasoning

**Building eight test cases**

## Activity

    file changes: Completed · 1 changes
    Add: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\usuario-exclusivo-reserva.vitest.test.ts
    import { randomBytes } from 'node:crypto';
    import { Socket } from 'node:net';
    import { isDeepStrictEqual } from 'node:util';
    import bcrypt from 'bcryptjs';
    import type { QueryResult, QueryResultRow } from 'pg';
    import { afterEach, beforeEach, expect, it, vi } from 'vitest';
    import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    import type { ConexionReservada, ContextoOperaciones, PropositoOperacion } from '../../src/testing/operaciones-reserva';
    import type { ClienteProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    
    const uuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91';
    const username = `fx_${uuid}`;
    const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
    const ruta = { host: '127.0.0.1', puerto: 15432 };
    const usuario = 'origen_test_app';
    const catalogo: EstadoPrivilegiosTesting = {
      database: destino.base, username: usuario, session_username: usuario, superuser: false,
      createdb: false, createrole: false, replication: false, bypassrls: false,
      heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
    };
    
    let bloquearRed: ReturnType<typeof vi.spyOn>;
    
    beforeEach(() => {
      vi.resetModules();
      for (const nombre of Object.keys(process.env)) {
        if (/^(DB_|PG|TEST_|SESSION_|NODE_ENV$)/i.test(nombre)) vi.stubEnv(nombre, undefined);
      }
      vi.stubEnv('NODE_ENV', 'test');
      vi.stubEnv('DB_HOST', ruta.host);
      vi.stubEnv('DB_PORT', String(ruta.puerto));
      vi.stubEnv('DB_NAME', destino.base);
      vi.stubEnv('DB_USER', usuario);
      for (const nombre of ['DB_PASSWORD', 'SESSION_SECRET', 'TEST_RESET_TOKEN', 'TEST_CLIENT_PASSWORD', 'TEST_BARISTA_PASSWORD']) {
        vi.stubEnv(nombre, randomBytes(32).toString('hex'));
      }
      bloquearRed = vi.spyOn(Socket.prototype, 'connect').mockImplementation(() => {
        throw new Error('Acceso real de red bloqueado.');
      });
    });
    
    afterEach(() => {
      try {
        expect(bloquearRed).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllEnvs();
      }
    });
    
    type Fila = { id: number; username: string; password: string; rol: string };
    type Envio = { cliente: number; proposito?: PropositoOperacion; sql: string; parametros: readonly unknown[] };
    
    async function preparar(opciones: {
      otraAcreditacion?: boolean;
      otroDestino?: boolean;
      capacidades?: readonly PropositoOperacion[];
      errorAlta?: Error;
      errorBaja?: Error;
    } = {}) {
      const contexto: ContextoOperaciones = {
        ejecucion: 'ejecucion-simulada', participante: 'participante-simulado', destino, ruta, usuario,
        capacidades: opciones.capacidades ?? ['peticion', 'preparacion', 'limpieza'],
      };
      const acreditado = opciones.otraAcreditacion ? { ...contexto, ejecucion: 'otra-ejecucion' } : contexto;
      const anterior: Fila = { id: 3, username: 'usuario-anterior', password: 'hash-anterior', rol: 'cliente' };
      const filas = new Map([[anterior.id, anterior]]);
      const envios: Envio[] = [];
      const perdida = new AbortController();
      const retenerBarrera = vi.fn();
      const identificar = vi.fn(async () => ({
        destino: opciones.otroDestino ? { ...destino, instancia: 'otra-instancia' } : destino, ruta,
      }));
      const acreditarParticipante = vi.fn(async (solicitado: ContextoOperaciones) =>
        !perdida.signal.aborted && isDeepStrictEqual(solicitado, acreditado));
      const autorizaciones = new Map<number, PropositoOperacion>();
      const registrados = new WeakMap<ConexionReservada, number>();
      const liberaciones: number[] = [];
      let clienteDeCatalogo: number | undefined;
      let serial = 0;
    
      const { instalarProveedorReservado } = await import('../../src/testing/proveedor-conexiones-reservadas');
      instalarProveedorReservado({
        contexto, proposito: 'peticion', acreditarParticipante,
        puertos: {
          sesion: {
            perdida: perdida.signal,
            async comprobar({ contexto: solicitado, cliente, proposito }) {
              const efectivo = clienteDeCatalogo;
              clienteDeCatalogo = undefined;
              if (efectivo === undefined || !await acreditarParticipante(solicitado)) return 'no-registrado';
              if (registrados.has(cliente) && registrados.get(cliente) !== efectivo) return 'no-registrado';
              registrados.set(cliente, efectivo);
              if (!acreditado.capacidades.includes(proposito)) return 'denegado';
              autorizaciones.set(efectivo, proposito);
              return 'vigente';
            },
            invalidar: motivo => perdida.abort(motivo),
          },
          retenerBarrera,
          diagnosticar() {},
        },
        async adquirir(): Promise<ClienteProveedorReservado> {
          const cliente = ++serial;
          return {
            identificar,
            async consultarCatalogo() {
              clienteDeCatalogo = cliente;
              return { rows: [catalogo] };
            },
            async query<R extends QueryResultRow>(texto: string, parametros: readonly unknown[]): Promise<QueryResult<R>> {
              const sql = texto.trim().replace(/\s+/g, ' ').toLowerCase();
              const proposito = autorizaciones.get(cliente);
              autorizaciones.delete(cliente);
              envios.push({ cliente, proposito, sql, parametros });
              if (perdida.signal.aborted || proposito === undefined) throw new Error('Envío sin autorización del cliente efectivo.');
    
              const comando = sql.split(' ', 1)[0];
              let rows: Fila[];
              if (comando === 'insert' && sql.startsWith('insert into usuarios ')) {
                const [nombre, hash, rol] = parametros;
                if (typeof nombre !== 'string' || typeof hash !== 'string' || typeof rol !== 'string') {
                  throw new Error('Faltan los parámetros del alta.');
                }
                const fila = { id: 7, username: nombre, password: hash, rol };
                filas.set(fila.id, fila);
                if (opciones.errorAlta) throw opciones.errorAlta;
                rows = [fila];
              } else if (/^(select .+ from|delete from) usuarios where /.test(sql)) {
                const condiciones = [...sql.matchAll(/\b(id|username|password)\s*=\s*\$(\d+)/g)];
                if (!condiciones.length) throw new Error('Consulta sin identidad parametrizada.');
                rows = [...filas.values()].filter(fila => {
                  const coincidencias = condiciones.map(([, campo, indice]) =>
                    fila[campo as 'id' | 'username' | 'password'] === parametros[Number(indice) - 1]);
                  return sql.includes(' or ') ? coincidencias.some(Boolean) : coincidencias.every(Boolean);
                });
                if (comando === 'delete') {
                  if (opciones.errorBaja) throw opciones.errorBaja;
                  for (const fila of rows) filas.delete(fila.id);
                }
              } else {
                throw new Error(`Operación fuera del puerto simulado: ${comando}.`);
              }
              // El puerto devuelve filas de usuarios con los campos que proyectan las consultas de la fixture.
              return { rows: rows as unknown as R[], rowCount: rows.length, command: comando, oid: 0, fields: [] };
            },
            liberar() { liberaciones.push(cliente); },
          };
        },
      });
    
      const { conUsuarioExclusivo } = await import('../usuario-exclusivo');
      return {
        conUsuarioExclusivo, filas, anterior, envios, identificar, acreditarParticipante, retenerBarrera, liberaciones,
        escrituras: () => envios.filter(({ sql }) => /^(insert|delete) /.test(sql)),
        perder: () => perdida.abort('canal'),
      };
    }
    
    it('CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas', async () => {
      const reserva = await preparar();
      const caso = vi.fn(async (identidad: { id: number; username: string; password: string }) => {
        expect(identidad).toMatchObject({ id: 7, username });
        const efectiva = reserva.filas.get(identidad.id);
        expect(efectiva).toMatchObject({ id: identidad.id, username, rol: 'barista' });
        expect(await bcrypt.compare(identidad.password, efectiva?.password ?? '')).toBe(true);
      });
    
      await reserva.conUsuarioExclusivo('barista', caso, { uuid });
    
      expect(caso).toHaveBeenCalledTimes(1);
      const [alta, baja] = reserva.escrituras();
      expect(reserva.escrituras()).toHaveLength(2);
      expect(alta).toMatchObject({ proposito: 'preparacion', sql: expect.stringMatching(/returning\s+id/) });
      expect(baja).toMatchObject({ proposito: 'limpieza', parametros: [7, username, alta.parametros[1]] });
      expect(baja.sql).toMatch(/where id\s*=\s*\$1 and username\s*=\s*\$2 and password\s*=\s*\$3$/);
      expect(reserva.envios.slice(reserva.envios.indexOf(baja) + 1)).toContainEqual(expect.objectContaining({
        proposito: 'limpieza', sql: expect.stringMatching(/^select /), parametros: [7, username],
      }));
      expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
      for (const cliente of new Set(reserva.envios.map(envio => envio.cliente))) {
        expect(reserva.liberaciones.filter(liberado => liberado === cliente)).toHaveLength(1);
      }
    });
    
    it.each([
      ['acreditación ajena', { otraAcreditacion: true }],
      ['destino efectivo incompatible', { otroDestino: true }],
      ['sin capacidad de preparación', { capacidades: ['peticion', 'limpieza'] as const }],
      ['sin capacidad de limpieza', { capacidades: ['peticion', 'preparacion'] as const }],
    ] as const)('CA-AM-3: rechaza antes de escribir con %s', async (_, opciones) => {
      const reserva = await preparar(opciones);
      const caso = vi.fn(async () => {});
      const fallo: unknown = await reserva.conUsuarioExclusivo('barista', caso, { uuid }).catch(error => error);
    
      expect(caso).not.toHaveBeenCalled();
      expect(reserva.escrituras()).toEqual([]);
      expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
      if ('otraAcreditacion' in opciones) expect(reserva.acreditarParticipante).toHaveBeenCalled();
      else if ('otroDestino' in opciones) expect(reserva.identificar).toHaveBeenCalled();
      else expect(fallo).toHaveProperty('message', expect.stringMatching(/capacidad|autorizaci[oó]n|autorizad[ao]/i));
      expect(fallo).toBeInstanceOf(Error);
    });
    
    it('CA-AM-3: perder la reserva después del alta impide la baja y retiene la barrera', async () => {
      const reserva = await preparar();
      const caso = vi.fn(async () => { reserva.perder(); });
    
      await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();
    
      expect(caso).toHaveBeenCalledTimes(1);
      expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion']);
      expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('limpieza-pendiente');
    });
    
    it('CA-AM-3: un hash distinto conserva la fila y retiene la barrera sin enviar la baja', async () => {
      const reserva = await preparar();
      const ajena: Fila = { id: 7, username, password: 'hash-ajeno', rol: 'barista' };
      const caso = vi.fn(async () => { reserva.filas.set(ajena.id, ajena); });
    
      await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();
    
      expect(caso).toHaveBeenCalledTimes(1);
      expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion']);
      expect([...reserva.filas.values()]).toEqual([reserva.anterior, ajena]);
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('propiedad-dudosa');
    });
    
    it('CA-AM-3: un alta enviada sin respuesta retiene la barrera sin recuperar por el camino histórico', async () => {
      const reserva = await preparar({ errorAlta: new Error('Se perdió la respuesta del alta.') });
      const caso = vi.fn(async () => {});
    
      await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();
    
      expect(caso).not.toHaveBeenCalled();
      const [alta] = reserva.escrituras();
      expect(reserva.escrituras()).toHaveLength(1);
      expect(alta.proposito).toBe('preparacion');
      expect(reserva.envios.at(-1)).toBe(alta);
      expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('escritura-incierta');
    });
    
    it('CA-AM-3: conserva el error del caso y el de una baja incierta', async () => {
      const errorCaso = new Error('Falló el caso simulado.');
      const errorBaja = new Error('Se perdió la respuesta de la baja.');
      const reserva = await preparar({ errorBaja });
    
      const fallo: unknown = await reserva.conUsuarioExclusivo('barista', async () => { throw errorCaso; }, { uuid })
        .catch(error => error);
    
      expect(fallo).toBeInstanceOf(AggregateError);
      if (fallo instanceof AggregateError) {
        expect(fallo.errors).toHaveLength(2);
        expect(fallo.errors[0]).toBe(errorCaso);
        const limpieza: unknown = fallo.errors[1];
        expect(limpieza instanceof Error && limpieza.cause !== undefined ? limpieza.cause : limpieza).toBe(errorBaja);
      }
      expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion', 'limpieza']);
      expect(reserva.envios.at(-1)).toBe(reserva.escrituras().at(-1));
      expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('escritura-incierta');
    });

## Reasoning

**Refining the negative test assertion**

## Activity

    $ Get-Content -Encoding utf8 package.json | Select-String -Pattern 'vitest|typecheck'
        rg -n 'execArgv|server: \{' node_modules/vitest/dist/chunks/cli-api.De07GUeT.js | Select-Object -Last 24
        rg -n '^(import|vi\.doMock|vi\.mock)|child_process|listen\(|fetch\(' tests/vitest/usuario-exclusivo*.ts tests/vitest/reserva-proveedor-db.vitest.test.ts tests/vitest/reserva-operaciones.vitest.test.ts tests/vitest/reserva-guardas.vitest.test.ts tests/vitest/reserva-pg-guard.vitest.test.ts
    
            "typecheck": "tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.vitest.json",
                        "test:vitest":  "vitest run",
                                "vitest":  "5.0.5"
    6762:            const isTransform = process.execArgv.includes("--experimental-transform-types") || config.execArgv.includes("--experimental-transform-types") || process.env.NODE_OPTIONS?.includes("--experimental-transform-types") || config.env?.NODE_OPTIONS?.includes("--experimental-transform-types");
    rg: tests/vitest/usuario-exclusivo*.ts: El nombre de archivo, el nombre de directorio o la sintaxis de la etiqueta del volumen no son correctos. (os error 123)
    tests/vitest/reserva-guardas.vitest.test.ts:1:import { basename } from 'node:path';
    tests/vitest/reserva-guardas.vitest.test.ts:2:import { expect, it, vi } from 'vitest';
    tests/vitest/reserva-guardas.vitest.test.ts:3:import configuracionVitest from '../../vitest.config';
    tests/vitest/reserva-proveedor-db.vitest.test.ts:1:import { EventEmitter } from 'node:events';
    tests/vitest/reserva-proveedor-db.vitest.test.ts:2:import { expect, expectTypeOf, it, vi } from 'vitest';
    tests/vitest/reserva-proveedor-db.vitest.test.ts:3:import type { PoolConfig, QueryResult, QueryResultRow } from 'pg';
    tests/vitest/reserva-proveedor-db.vitest.test.ts:4:import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    tests/vitest/reserva-proveedor-db.vitest.test.ts:5:import type { ContextoOperaciones } from '../../src/testing/operaciones-reserva';
    tests/vitest/reserva-proveedor-db.vitest.test.ts:6:import type { ClienteProveedorReservado, InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    tests/vitest/reserva-operaciones.vitest.test.ts:1:import { expect, it } from 'vitest';
    tests/vitest/reserva-operaciones.vitest.test.ts:2:import { crearGuardaOperaciones } from '../../src/testing/operaciones-reserva';
    tests/vitest/reserva-operaciones.vitest.test.ts:3:import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    tests/vitest/reserva-operaciones.vitest.test.ts:4:import type {
    tests/vitest/reserva-pg-guard.vitest.test.ts:1:import net from 'node:net';
    tests/vitest/reserva-pg-guard.vitest.test.ts:2:import { expect, it, vi } from 'vitest';
    
    
    ✗ (1) • 281ms

## Activity

    $ git diff --check
        Get-Content -Encoding utf8 tsconfig.json
        Get-Content -Encoding utf8 node_modules/vitest/package.json | Select-String -Pattern '"version"'
    {
      "compilerOptions": {
        "target": "ES2022",
        "module": "commonjs",
        "moduleResolution": "node",
        "lib": ["ES2022"],
        "types": ["node"],
        "strict": true,
        "esModuleInterop": true,
        "forceConsistentCasingInFileNames": true,
        "skipLibCheck": true,
        "noEmit": true
      },
      "include": ["src/**/*.ts", "tests/**/*.ts", "scripts/**/*.ts"],
      "exclude": [
        "node_modules",
        "src/public",
        "tests/vitest/**/*.ts",
        "scripts/vitest-pg-guard.ts",
        "scripts/vitest-state-setup.ts"
      ]
    }
    
      "version": "5.0.5",
    
    
    ✓ • 299ms

## Activity

    $ @'
        
        for (const key of Object.keys(process.env)) {
          if (/^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$)/i.test(key)) delete process.env[key];
        }
        process.env.NODE_ENV = 'test';
        const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
        const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
        await import(preload);
        const { startVitest } = await import('vitest/node');
        await startVitest('test', process.argv.slice(2), {
          run: true, watch: false, pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
        }, { envFile: false, server: { ws: false, hmr: false } });
        
        '@ | node --input-type=module - tests/vitest/usuario-exclusivo.vitest.test.ts tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts tests/vitest/reserva-proveedor-db.vitest.test.ts tests/vitest/reserva-operaciones.vitest.test.ts tests/vitest/reserva-guardas.vitest.test.ts tests/vitest/reserva-pg-guard.vitest.test.ts
        exit $LASTEXITCODE
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
    
     Test Files  6 passed (6)
          Tests  99 passed (99)
       Start at  01:45:48
       Duration  3.55s (tests 61%, import 21%, transform 12%, setup 4%, worker 2%)
    
        Isolate  6 workers spawned · ~168ms startup each (spawn + environment, per file)
                 at least ~838ms faster with isolate: false — reuses workers across files instead of one per file
    
    ✓ • 4.39s

## Activity

    $ node node_modules/typescript/bin/tsc --noEmit -p tsconfig.vitest.json
        exit $LASTEXITCODE
    ✓ • 8.50s

## Activity

    $ @'
        
        for (const key of Object.keys(process.env)) {
          if (/^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$)/i.test(key)) delete process.env[key];
        }
        process.env.NODE_ENV = 'test';
        const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
        const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
        await import(preload);
        const { startVitest } = await import('vitest/node');
        await startVitest('test', process.argv.slice(2), {
          run: true, watch: false, pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
        }, { envFile: false, server: { ws: false, hmr: false } });
        
        '@ | node --input-type=module - tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        exit $LASTEXITCODE
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts (9 tests | 9 failed) 2473ms
       × CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas 516ms
       × CA-AM-3: rechaza antes de escribir con acreditación ajena 245ms
       × CA-AM-3: rechaza antes de escribir con destino efectivo incompatible 242ms
       × CA-AM-3: rechaza antes de escribir con sin capacidad de preparación 247ms
       × CA-AM-3: rechaza antes de escribir con sin capacidad de limpieza 243ms
       × CA-AM-3: perder la reserva después del alta impide la baja y retiene la barrera 244ms
       × CA-AM-3: un hash distinto conserva la fila y retiene la barrera sin enviar la baja 242ms
       × CA-AM-3: un alta enviada sin respuesta retiene la barrera sin recuperar por el camino histórico 250ms
       × CA-AM-3: conserva el error del caso y el de una baja incierta 243ms
    
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 9 ⎯⎯⎯⎯⎯⎯⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas
    TypeError: Cannot read properties of undefined (reading 'host')
     ❯ comprobarDestino tests/usuario-exclusivo.ts:16:17
         14|   const port = Number(process.env.DB_PORT);
         15|   function comprobarDestino(destino: Pick<PoolConfig, 'host' | 'port' …
         16|     if (destino.host !== host || destino.port !== port ||
           |                 ^
         17|         destino.database !== database || destino.user !== usuario) {
         18|       throw new Error('Destino de pruebas no autorizado.');
     ❯ conConexionVerificada tests/usuario-exclusivo.ts:22:3
     ❯ Object.conUsuarioExclusivo tests/usuario-exclusivo.ts:121:13
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:168:3
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/9]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir con acreditación ajena
    AssertionError: expected "vi.fn()" to be called at least once
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:198:77
        196|   expect(reserva.escrituras()).toEqual([]);
        197|   expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
        198|   if ('otraAcreditacion' in opciones) expect(reserva.acreditarParticip…
           |                                                                             ^
        199|   else if ('otroDestino' in opciones) expect(reserva.identificar).toHa…
        200|   else expect(fallo).toHaveProperty('message', expect.stringMatching(/…
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/9]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir con destino efectivo incompatible
    AssertionError: expected "vi.fn()" to be called at least once
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:199:67
        197|   expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
        198|   if ('otraAcreditacion' in opciones) expect(reserva.acreditarParticip…
        199|   else if ('otroDestino' in opciones) expect(reserva.identificar).toHa…
           |                                                                   ^
        200|   else expect(fallo).toHaveProperty('message', expect.stringMatching(/…
        201|   expect(fallo).toBeInstanceOf(Error);
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/9]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir con sin capacidad de preparación
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir con sin capacidad de limpieza
    AssertionError: expected TypeError: Cannot read properties of unde… to have property "message" with value StringMatching /capacidad|autorizaci[oó]n|autorizad[ao]/i
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:200:22
        198|   if ('otraAcreditacion' in opciones) expect(reserva.acreditarParticip…
        199|   else if ('otroDestino' in opciones) expect(reserva.identificar).toHa…
        200|   else expect(fallo).toHaveProperty('message', expect.stringMatching(/…
           |                      ^
        201|   expect(fallo).toBeInstanceOf(Error);
        202| });
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/9]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: perder la reserva después del alta impide la baja y retiene la barrera
    AssertionError: expected "vi.fn()" to be called 1 times, but got 0 times
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:210:16
        208|   await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid }))…
        209|
        210|   expect(caso).toHaveBeenCalledTimes(1);
           |                ^
        211|   expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqu…
        212|   expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/9]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: un hash distinto conserva la fila y retiene la barrera sin enviar la baja
    AssertionError: expected "vi.fn()" to be called 1 times, but got 0 times
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:223:16
        221|   await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid }))…
        222|
        223|   expect(caso).toHaveBeenCalledTimes(1);
           |                ^
        224|   expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqu…
        225|   expect([...reserva.filas.values()]).toEqual([reserva.anterior, ajena…
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/9]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: un alta enviada sin respuesta retiene la barrera sin recuperar por el camino histórico
    AssertionError: expected [] to have a length of 1 but got +0
    
    - Expected
    + Received
    
    - 1
    + 0
    
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:237:32
        235|   expect(caso).not.toHaveBeenCalled();
        236|   const [alta] = reserva.escrituras();
        237|   expect(reserva.escrituras()).toHaveLength(1);
           |                                ^
        238|   expect(alta.proposito).toBe('preparacion');
        239|   expect(reserva.envios.at(-1)).toBe(alta);
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[7/9]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: conserva el error del caso y el de una baja incierta
    AssertionError: expected TypeError: Cannot read properties of unde… to be an instance of AggregateError
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:252:17
        250|     .catch(error => error);
        251|
        252|   expect(fallo).toBeInstanceOf(AggregateError);
           |                 ^
        253|   if (fallo instanceof AggregateError) {
        254|     expect(fallo.errors).toHaveLength(2);
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[8/9]⎯
    
    
     Test Files  1 failed (1)
          Tests  9 failed (9)
       Start at  01:46:00
       Duration  2.86s (tests 92%, import 3%, transform 3%, setup 1%)
    
    ✗ (1) • 3.71s

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\usuario-exclusivo-reserva.vitest.test.ts
    @@ -142,3 +142,3 @@
               }
    -          // El puerto devuelve filas de usuarios con los campos que proyectan las consultas de la fixture.
    +          // Las filas simuladas contienen los campos que necesita la fixture.
               return { rows: rows as unknown as R[], rowCount: rows.length, command: comando, oid: 0, fields: [] };
    @@ -175,6 +175,16 @@
       expect(baja.sql).toMatch(/where id\s*=\s*\$1 and username\s*=\s*\$2 and password\s*=\s*\$3$/);
    -  expect(reserva.envios.slice(reserva.envios.indexOf(baja) + 1)).toContainEqual(expect.objectContaining({
    -    proposito: 'limpieza', sql: expect.stringMatching(/^select /), parametros: [7, username],
    +  const indiceAlta = reserva.envios.indexOf(alta);
    +  const indiceBaja = reserva.envios.indexOf(baja);
    +  const lectura = expect.stringMatching(/^select /);
    +  expect(reserva.envios.slice(0, indiceAlta)).toContainEqual(expect.objectContaining({
    +    proposito: 'preparacion', sql: lectura, parametros: [username],
    +  }));
    +  expect(reserva.envios.slice(indiceAlta + 1, indiceBaja)).toContainEqual(expect.objectContaining({
    +    proposito: 'limpieza', sql: lectura, parametros: [username, alta.parametros[1]],
    +  }));
    +  expect(reserva.envios.slice(indiceBaja + 1)).toContainEqual(expect.objectContaining({
    +    proposito: 'limpieza', sql: lectura, parametros: [7, username],
       }));
       expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
    +  expect(reserva.retenerBarrera).not.toHaveBeenCalled();
       for (const cliente of new Set(reserva.envios.map(envio => envio.cliente))) {
    @@ -185,7 +195,7 @@
     it.each([
    -  ['acreditación ajena', { otraAcreditacion: true }],
    -  ['destino efectivo incompatible', { otroDestino: true }],
    +  ['con acreditación ajena', { otraAcreditacion: true }],
    +  ['con destino efectivo incompatible', { otroDestino: true }],
       ['sin capacidad de preparación', { capacidades: ['peticion', 'limpieza'] as const }],
       ['sin capacidad de limpieza', { capacidades: ['peticion', 'preparacion'] as const }],
    -] as const)('CA-AM-3: rechaza antes de escribir con %s', async (_, opciones) => {
    +] as const)('CA-AM-3: rechaza antes de escribir %s', async (_, opciones) => {
       const reserva = await preparar(opciones);

## Assistant

Las 99 regresiones históricas focalizadas pasaron. Las nueve nuevas llegaron a ejecutar el auxiliar y fallaron por la misma incompatibilidad: intenta leer `host` de `pool.options` antes de acreditar al participante. Voy a repetir la corrida focalizada con las aserciones finales sobre las lecturas de preparación y limpieza.

## Activity

    $ git diff --check
        git diff --no-index --check -- NUL tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        $codigoDiff = $LASTEXITCODE
        Write-Output "diff nuevo: $codigoDiff"
        git status --short -- tests src scripts openspec package.json vitest.config.ts
        rg -n '^it|^async function preparar' tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        exit $codigoDiff
    warning: in the working copy of 'tests/vitest/usuario-exclusivo-reserva.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
    diff nuevo: 1
    ?? tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
    53:async function preparar(opciones: {
    159:it('CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas', async () => {
    195:it.each([
    214:it('CA-AM-3: perder la reserva después del alta impide la baja y retiene la barrera', async () => {
    226:it('CA-AM-3: un hash distinto conserva la fila y retiene la barrera sin enviar la baja', async () => {
    239:it('CA-AM-3: un alta enviada sin respuesta retiene la barrera sin recuperar por el camino histórico', async () => {
    254:it('CA-AM-3: conserva el error del caso y el de una baja incierta', async () => {
    ✗ (1) • 341ms

## Activity

    $ @'
        
        for (const key of Object.keys(process.env)) {
          if (/^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$)/i.test(key)) delete process.env[key];
        }
        process.env.NODE_ENV = 'test';
        const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
        const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
        await import(preload);
        const { startVitest } = await import('vitest/node');
        await startVitest('test', process.argv.slice(2), {
          run: true, watch: false, pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
        }, { envFile: false, server: { ws: false, hmr: false } });
        
        '@ | node --input-type=module - tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        exit $LASTEXITCODE
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts (9 tests | 9 failed) 2950ms
       × CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas 533ms
       × CA-AM-3: rechaza antes de escribir con acreditación ajena 293ms
       × CA-AM-3: rechaza antes de escribir con destino efectivo incompatible 274ms
       × CA-AM-3: rechaza antes de escribir sin capacidad de preparación 284ms
       × CA-AM-3: rechaza antes de escribir sin capacidad de limpieza 328ms
       × CA-AM-3: perder la reserva después del alta impide la baja y retiene la barrera 303ms
       × CA-AM-3: un hash distinto conserva la fila y retiene la barrera sin enviar la baja 359ms
       × CA-AM-3: un alta enviada sin respuesta retiene la barrera sin recuperar por el camino histórico 289ms
       × CA-AM-3: conserva el error del caso y el de una baja incierta 284ms
    
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 9 ⎯⎯⎯⎯⎯⎯⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas
    TypeError: Cannot read properties of undefined (reading 'host')
     ❯ comprobarDestino tests/usuario-exclusivo.ts:16:17
         14|   const port = Number(process.env.DB_PORT);
         15|   function comprobarDestino(destino: Pick<PoolConfig, 'host' | 'port' …
         16|     if (destino.host !== host || destino.port !== port ||
           |                 ^
         17|         destino.database !== database || destino.user !== usuario) {
         18|       throw new Error('Destino de pruebas no autorizado.');
     ❯ conConexionVerificada tests/usuario-exclusivo.ts:22:3
     ❯ Object.conUsuarioExclusivo tests/usuario-exclusivo.ts:121:13
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:168:3
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/9]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir con acreditación ajena
    AssertionError: expected "vi.fn()" to be called at least once
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:208:77
        206|   expect(reserva.escrituras()).toEqual([]);
        207|   expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
        208|   if ('otraAcreditacion' in opciones) expect(reserva.acreditarParticip…
           |                                                                             ^
        209|   else if ('otroDestino' in opciones) expect(reserva.identificar).toHa…
        210|   else expect(fallo).toHaveProperty('message', expect.stringMatching(/…
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/9]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir con destino efectivo incompatible
    AssertionError: expected "vi.fn()" to be called at least once
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:209:67
        207|   expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
        208|   if ('otraAcreditacion' in opciones) expect(reserva.acreditarParticip…
        209|   else if ('otroDestino' in opciones) expect(reserva.identificar).toHa…
           |                                                                   ^
        210|   else expect(fallo).toHaveProperty('message', expect.stringMatching(/…
        211|   expect(fallo).toBeInstanceOf(Error);
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/9]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir sin capacidad de preparación
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza antes de escribir sin capacidad de limpieza
    AssertionError: expected TypeError: Cannot read properties of unde… to have property "message" with value StringMatching /capacidad|autorizaci[oó]n|autorizad[ao]/i
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:210:22
        208|   if ('otraAcreditacion' in opciones) expect(reserva.acreditarParticip…
        209|   else if ('otroDestino' in opciones) expect(reserva.identificar).toHa…
        210|   else expect(fallo).toHaveProperty('message', expect.stringMatching(/…
           |                      ^
        211|   expect(fallo).toBeInstanceOf(Error);
        212| });
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/9]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: perder la reserva después del alta impide la baja y retiene la barrera
    AssertionError: expected "vi.fn()" to be called 1 times, but got 0 times
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:220:16
        218|   await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid }))…
        219|
        220|   expect(caso).toHaveBeenCalledTimes(1);
           |                ^
        221|   expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqu…
        222|   expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/9]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: un hash distinto conserva la fila y retiene la barrera sin enviar la baja
    AssertionError: expected "vi.fn()" to be called 1 times, but got 0 times
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:233:16
        231|   await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid }))…
        232|
        233|   expect(caso).toHaveBeenCalledTimes(1);
           |                ^
        234|   expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqu…
        235|   expect([...reserva.filas.values()]).toEqual([reserva.anterior, ajena…
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/9]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: un alta enviada sin respuesta retiene la barrera sin recuperar por el camino histórico
    AssertionError: expected [] to have a length of 1 but got +0
    
    - Expected
    + Received
    
    - 1
    + 0
    
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:247:32
        245|   expect(caso).not.toHaveBeenCalled();
        246|   const [alta] = reserva.escrituras();
        247|   expect(reserva.escrituras()).toHaveLength(1);
           |                                ^
        248|   expect(alta.proposito).toBe('preparacion');
        249|   expect(reserva.envios.at(-1)).toBe(alta);
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[7/9]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: conserva el error del caso y el de una baja incierta
    AssertionError: expected TypeError: Cannot read properties of unde… to be an instance of AggregateError
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:262:17
        260|     .catch(error => error);
        261|
        262|   expect(fallo).toBeInstanceOf(AggregateError);
           |                 ^
        263|   if (fallo instanceof AggregateError) {
        264|     expect(fallo.errors).toHaveLength(2);
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[8/9]⎯
    
    
     Test Files  1 failed (1)
          Tests  9 failed (9)
       Start at  01:46:40
       Duration  3.34s (tests 94%, transform 4%, import 1%, setup 1%)
    
    ✗ (1) • 4.28s

## Activity

    $ node node_modules/typescript/bin/tsc --noEmit -p tsconfig.vitest.json
        exit $LASTEXITCODE
    ✓ • 6.53s

## Reasoning

**Checking repository changes**

## Assistant

**RED confirmado para CA-AM-3.** Pasaron las **99 regresiones históricas** y fallaron las **9 nuevas**. El único archivo creado fue [usuario-exclusivo-reserva.vitest.test.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/tests/vitest/usuario-exclusivo-reserva.vitest.test.ts>). La sesión queda en la parte de usuarios de la tarea 3.1, antes de GREEN, del commit y del marcado de tareas.

Las pruebas usan `conUsuarioExclusivo`, `db.ts`, el proveedor reservado y la guarda de operaciones reales. Simulan el canal de acreditación y el cliente PostgreSQL. El canal coteja el contexto, la vigencia, el cliente registrado y el propósito solicitado.

| Casos RED | Comportamiento observado |
|---|---|
| 1 de alta y baja acreditadas, UUID exacto y propiedad por ID, username y hash | El auxiliar intenta leer `host` de `pool.options`, que la fachada reservada no expone. El `TypeError` ocurre antes de adquirir una conexión. |
| 4 de rechazo previo a escrituras | El mismo error impide consultar la acreditación ajena, comprobar el destino efectivo y evaluar la falta de capacidad de preparación o limpieza. |
| 3 de revocación, propiedad dudosa y alta incierta | El alta nunca llega al cliente simulado. Por eso la ejecución actual tampoco alcanza las comprobaciones de conservación de filas y retención de la barrera. |
| 1 de conservación del error del caso y del error de baja | El fallo ocurre antes del callback y de la limpieza. Se recibe el `TypeError` en lugar del `AggregateError` esperado. |

La causa común está en [conConexionVerificada](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/tests/usuario-exclusivo.ts:22>). Las nueve regresiones documentan esa incompatibilidad inicial. Las garantías posteriores al alta quedan por demostrar en GREEN.

**Validación.** Antes de correr Vitest revisé los seis archivos históricos seleccionados y sus guardas. Usé `node --input-type=module - <archivos>` con `startVitest`, `envFile: false`, entorno saneado y bloqueo de conexiones y listeners en el proceso y los workers. También quedó activa la guarda de PostgreSQL del repositorio.

| Comando | Salida | Resultado |
|---|---:|---|
| `openspec.cmd list --json`, `status` e `instructions apply` para el cambio aprobado | `0` | Contexto disponible, 0 de 24 tareas marcadas |
| `startVitest` para `usuario-exclusivo`, `usuario-exclusivo-uuid-externo`, `reserva-proveedor-db`, `reserva-operaciones`, `reserva-guardas` y `reserva-pg-guard` | `0` | 99 aprobadas, 0 fallidas |
| `startVitest` para `usuario-exclusivo-reserva` | `1` | 0 aprobadas, 9 fallidas, confirmado en ambas corridas |
| `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.vitest.json` | `0` | Chequeo de tipos aprobado |
| `git diff --check` y `git diff --no-index --check -- NUL <archivo nuevo>` | `0` y `1` | Sin errores de whitespace. El segundo detectó el archivo nuevo y avisó sobre la conversión LF/CRLF. |

**GREEN propuesto para revisión.** Incorporar un acceso interno para la fixture, ligado a la instalación reservada activa. Mantener `conUsuarioExclusivo(rol, caso, opciones?)` y `{ uuid }`. Antes del alta, exigir acreditación vigente y ambas capacidades. Ejecutar las lecturas y escrituras de cada fase con su propósito y con las verificaciones existentes sobre el cliente efectivo. Ante revocación, propiedad dudosa o escritura incierta, detener nuevos despachos y retener la barrera cuando corresponda. El recorrido histórico queda disponible solo cuando no hay proveedor reservado instalado.

Queda pendiente revisar el punto de acceso interno al proveedor antes de implementar GREEN. Ese es el punto de revisión para validación, permisos y propagación de errores. La integración con sesiones, HTTP y los consumidores de C queda fuera de esta etapa.

## User

La revisión humana del RED de usuarios exclusivos
reservados es favorable.

Se revisaron las nueve regresiones nuevas y su uso
de los mecanismos reales con puertos simulados.

El commit RED fue realizado por la integrante E.
Verifica su existencia antes de modificar código.

Avanza exclusivamente a GREEN de la parte de usuarios
exclusivos de CA-AM-3 y las tareas 3.1 y 3.2 de
adopcion-reserva-migracion-funcional-tp4.

OBJETIVO

Implementar el mecanismo mínimo necesario para que
conUsuarioExclusivo funcione con el proveedor reservado,
preservando íntegramente el recorrido histórico.

CONDICIONES

1. Mantener la firma pública:
   conUsuarioExclusivo(rol, caso, opciones?).

2. Preservar el soporte de UUID externo, generación
   aleatoria, hash, identidad y comprobación de residuos.

3. Reutilizar la instalación reservada efectivamente
   activa y sus mecanismos existentes de acreditación,
   adquisición, guarda, devolución y retención.

4. No fabricar pool.options ni metadatos de clientes.

5. El acceso interno debe quedar vinculado al proveedor
   efectivamente fijado para el pool utilizado.

6. No permitir fallback histórico ante una instalación
   reservada inválida, incompatible, revocada o cerrada.

7. Exigir acreditación vigente y capacidades de
   preparación y limpieza antes de efectuar el alta.

8. Ejecutar cada lectura y escritura con el propósito
   correspondiente y sobre clientes efectivamente
   acreditados.

9. Preservar la propiedad por ID, username y hash.
   No eliminar registros con propiedad insuficiente.

10. Ante pérdida de reserva, propiedad dudosa o
    escritura incierta, reutilizar los mecanismos
    existentes de retención y evitar nuevos despachos
    no autorizados.

11. No trasladar automáticamente la recuperación
    histórica de altas sin respuesta al modo reservado.

12. Conservar los errores originales y de limpieza
    según el contrato existente, incluido el saneamiento
    de errores del driver y datos sensibles.

13. Garantizar devolución de conexiones y ausencia
    de préstamos abandonados.

RESTRICCIONES

Implementar únicamente lo necesario para satisfacer
las especificaciones aprobadas y el acuerdo con C.

No crear otro sistema de acreditación o supervisión.
No ampliar capacidades ni autorizaciones existentes.
No introducir una API genérica innecesaria.

No modificar sesiones, HTTP, CSRF ni consumidores de C.
No modificar runners, package.json, SDL ni resolvers.
No modificar comportamiento productivo.
No recuperar el stash de migración funcional.
No debilitar las nueve regresiones RED ni las históricas.
No ejecutar PostgreSQL, Docker, red ni aplicación real.
No ejecutar baterías generales.
No imprimir secretos ni archivos .env.
No marcar tareas OpenSpec.
No hacer commits.

Si aparece una contradicción con el contrato aprobado
o se requiere ampliar su alcance, detener esa parte
e informar la decisión pendiente.

VALIDACIÓN

Ejecutar las nueve regresiones nuevas y las 99
regresiones históricas directamente relacionadas,
con las mismas garantías de aislamiento del RED.

Mantener envFile: false, entorno saneado y bloqueo
de red y conexiones PostgreSQL reales.

Ejecutar el chequeo de tipos correspondiente y
git diff --check.

Si la implementación afecta otras garantías existentes,
identificar y ejecutar únicamente sus regresiones
directamente relacionadas.

No repetir baterías sin justificación.

INFORME FINAL

Indicar:
- Archivos modificados y justificación.
- Interfaz interna implementada.
- Cómo se vincula con la instalación reservada activa.
- Cómo se impide el fallback no autorizado.
- Validación de permisos y propósitos.
- Tratamiento de propiedad dudosa e incertidumbre.
- Propagación y saneamiento de errores.
- Comandos, códigos de salida y resultados exactos.
- Limitaciones y decisiones pendientes.

Detenerse después de GREEN para revisión humana
antes del commit.

## Assistant

Voy a verificar el commit RED y usar las habilidades `openspec` y `openspec-apply-change` para revisar el alcance de GREEN. Después voy a ejecutar las regresiones focalizadas con el mismo aislamiento.

## Activity

    $ Get-Content -Encoding utf8 tests/usuario-exclusivo.ts,src/testing/proveedor-conexiones-reservadas.ts
        rg -n '3\.1|3\.2|CA-AM-3|contrato|incertidumbre' openspec/changes/adopcion-reserva-migracion-funcional-tp4
    import { randomBytes } from 'node:crypto';
    import bcrypt from 'bcryptjs';
    import type { PoolClient, PoolConfig } from 'pg';
    import { pool } from '../src/db';
    import { validarEntornoTesting } from '../src/testing/arranque';
    import { verificarPrivilegiosTesting } from '../src/testing/aislamiento';
    import type { Rol } from '../src/tipos';
    
    type Identidad = { id: number; username: string };
    type UsuarioExclusivo = Readonly<Identidad & { password: string }>;
    
    async function conConexionVerificada(operacion: (cliente: PoolClient) => Promise<void>) {
      const { host, database, usuario } = validarEntornoTesting(process.env);
      const port = Number(process.env.DB_PORT);
      function comprobarDestino(destino: Pick<PoolConfig, 'host' | 'port' | 'database' | 'user'>) {
        if (destino.host !== host || destino.port !== port ||
            destino.database !== database || destino.user !== usuario) {
          throw new Error('Destino de pruebas no autorizado.');
        }
      }
    
      comprobarDestino(pool.options);
      const cliente = await pool.connect();
      let descartar = true;
      try {
        comprobarDestino(cliente);
        await verificarPrivilegiosTesting(cliente, database, usuario);
        await operacion(cliente);
        descartar = false;
      } finally {
        cliente.release(descartar);
      }
    }
    
    // Los errores de PostgreSQL pueden incluir la fila completa en detail.
    function errorDeFixture(error: unknown, etapa: string): unknown {
      return error instanceof Error && ('code' in error || 'detail' in error)
        ? new Error(`Falló la operación de ${etapa} del usuario de prueba.`)
        : error;
    }
    
    /** El caso debe retirar sus sesiones y demás dependencias antes de devolver el control. */
    export async function conUsuarioExclusivo(
      rol: Rol,
      caso: (usuario: UsuarioExclusivo) => Promise<void>,
      opciones?: Readonly<{ uuid: string }>
    ): Promise<void> {
      let username: string;
    
      if (opciones === undefined) {
        username = 'fx_' + randomBytes(14).toString('hex');
      } else {
        const formatoUuid =
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    
        if (
          typeof opciones !== 'object' ||
          opciones === null ||
          Array.isArray(opciones) ||
          typeof opciones.uuid !== 'string' ||
          opciones.uuid.length !== 36 ||
          !formatoUuid.test(opciones.uuid)
        ) {
          throw new Error('UUID externo de prueba inválido.');
        }
    
        username = 'fx_' + opciones.uuid;
      }
    
      if (username.length > 39) {
        throw new Error('Longitud de la marca de prueba inválida.');
      }
      const password = randomBytes(24).toString('base64url');
      const hash = await bcrypt.hash(password, 12);
      const errores: unknown[] = [];
      let id: number | undefined;
      let altaIntentada = false;
    
      async function crear(cliente: PoolClient) {
        const previa = await cliente.query('SELECT id FROM usuarios WHERE username = $1', [username]);
        if (previa.rows.length) throw new Error('Nombre de prueba ocupado.');
    
        altaIntentada = true;
        const alta = await cliente.query<{ id: number }>(
          `INSERT INTO usuarios (username, password, rol, nombre)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [username, hash, rol, 'Usuario de prueba']
        );
        if (alta.rows.length !== 1 || !Number.isSafeInteger(alta.rows[0].id)) {
          throw new Error('Alta sin identificador inequívoco.');
        }
        id = alta.rows[0].id;
      }
    
      async function limpiar(cliente: PoolClient) {
        // Si se perdió la respuesta, el hash con sal propia distingue el alta de una
        // inserción concurrente. Nunca se recupera por nombre solamente.
        const { rows } = await cliente.query<Identidad>(
          'SELECT id, username FROM usuarios WHERE username = $1 AND password = $2',
          [username, hash]
        );
        const propia = rows[0];
        if (rows.length !== 1 || !Number.isSafeInteger(propia.id) ||
            propia.username !== username || (id !== undefined && propia.id !== id)) {
          throw new Error('No se pudo confirmar la propiedad del usuario de prueba.');
        }
        const baja = await cliente.query(
          'DELETE FROM usuarios WHERE id = $1 AND username = $2 AND password = $3',
          [propia.id, username, hash]
        );
        const residuos = await cliente.query(
          'SELECT id FROM usuarios WHERE id = $1 OR username = $2', [propia.id, username]
        );
        if (baja.rowCount !== 1 || residuos.rows.length) {
          throw new Error('No se confirmó la eliminación del usuario de prueba.');
        }
      }
    
      try {
        try {
          await conConexionVerificada(crear);
        } catch (error) {
          // Una violación de unicidad confirma que el INSERT no creó una fila.
          if (error instanceof Error && 'code' in error && error.code === '23505') {
            altaIntentada = false;
          }
          errores.push(errorDeFixture(error, 'alta'));
        }
        if (id !== undefined && !errores.length) await caso({ id, username, password });
      } catch (error) {
        errores.push(error);
      } finally {
        if (altaIntentada) {
          try {
            await conConexionVerificada(limpiar);
          } catch (error) {
            errores.push(errorDeFixture(error, 'limpieza'));
          }
        }
      }
      if (errores.length === 1) throw errores[0];
      if (errores.length) throw new AggregateError(errores, 'Fallaron el caso y su limpieza.');
    }
    import { EventEmitter } from 'node:events';
    import type { Pool, QueryResult, QueryResultRow } from 'pg';
    import { crearGuardaOperaciones } from './operaciones-reserva';
    import type {
      ConexionReservada, ContextoOperaciones, EvidenciaConexion, FuenteConexionReservada,
      MotivoPerdida, OperacionReservada, PropositoOperacion, PuertosOperaciones, RechazoSqlConfirmado,
    } from './operaciones-reserva';
    import type { EstadoPrivilegiosTesting } from './aislamiento';
    
    // Puerto interno. El cliente efectivo no se entrega al consumidor de db.ts.
    export interface ClienteProveedorReservado {
      identificar(): Promise<EvidenciaConexion | undefined>;
      consultarCatalogo(sql: string, parametros?: readonly unknown[]): Promise<{
        readonly rows: readonly EstadoPrivilegiosTesting[];
      }>;
      query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[]): Promise<QueryResult<Fila>>;
      liberar(descartar: boolean): void;
    }
    
    // Evidencia reservada al adaptador del cliente efectivo. Un error sin ella
    // sigue siendo incierto, aunque incluya un SQLSTATE.
    function rechazoConfirmado(error: unknown): RechazoSqlConfirmado | undefined {
      if (!(error instanceof Error) || !('evidencia' in error)) return undefined;
      const evidencia = error.evidencia;
      if (typeof evidencia === 'object' && evidencia !== null &&
        'estado' in evidencia && evidencia.estado === 'rechazo-sql-confirmado' &&
        'transaccion' in evidencia && evidencia.transaccion === 'abortada') {
        return { estado: 'rechazo-sql-confirmado', transaccion: 'abortada', error };
      }
    }
    
    export interface InstalacionProveedorReservado {
      readonly contexto: ContextoOperaciones;
      readonly puertos: PuertosOperaciones;
      // El bootstrap fija el propósito de esta entrada. El proveedor no lo deduce del SQL.
      readonly proposito: PropositoOperacion;
      // Confirmación del participante por el canal activo del bootstrap.
      acreditarParticipante(contexto: ContextoOperaciones): Promise<boolean>;
      adquirir(): Promise<ClienteProveedorReservado>;
    }
    
    let proveedor: Pool | undefined;
    let rutaFijada = false;
    
    export function instalarProveedorReservado(instalacion: InstalacionProveedorReservado): void {
      if (rutaFijada || proveedor) throw new Error('El proveedor de conexiones debe instalarse antes de cargar la base de datos.');
      proveedor = crearPoolReservado(instalacion);
    }
    
    export function fijarProveedorReservado(): Pool | undefined {
      rutaFijada = true;
      return proveedor;
    }
    
    export function crearPoolReservado(instalacion: InstalacionProveedorReservado): Pool {
      const { puertos, proposito } = instalacion;
      const contexto: ContextoOperaciones = Object.freeze({
        ...instalacion.contexto,
        destino: Object.freeze({ ...instalacion.contexto.destino }),
        ruta: Object.freeze({ ...instalacion.contexto.ruta }),
        capacidades: Object.freeze([...instalacion.contexto.capacidades]),
      });
      const sesion = puertos.sesion;
      const revocacion = new AbortController();
      const perdida = AbortSignal.any([sesion.perdida, revocacion.signal]);
      const prestamos = new Set<{ cerrar(): Promise<void> }>();
      let cerrado = false;
    
      function revocar(motivo: MotivoPerdida | 'conexion-incompatible'): void {
        if (revocacion.signal.aborted) return;
        revocacion.abort(motivo);
        sesion.invalidar(motivo);
      }
    
      const guarda = crearGuardaOperaciones(contexto, {
        sesion: {
          perdida,
          comprobar: solicitud => sesion.comprobar(solicitud),
          invalidar: revocar,
        },
        retenerBarrera: motivo => puertos.retenerBarrera(motivo),
        diagnosticar: codigo => puertos.diagnosticar(codigo),
      });
    
      function exigirVigencia(): void {
        if (cerrado || perdida.aborted) throw new Error('La reserva de pruebas ya no está vigente.');
      }
    
      async function acreditar(): Promise<void> {
        exigirVigencia();
        let acreditado: boolean;
        try {
          acreditado = await instalacion.acreditarParticipante(contexto);
        } catch {
          acreditado = false;
        }
        if (acreditado !== true) {
          try { revocar('canal'); } catch { /* La revocación local ya está registrada. */ }
          throw new Error('No se pudo acreditar el participante de pruebas.');
        }
        exigirVigencia();
        if (!contexto.capacidades.includes(proposito)) throw new Error('La operación no está autorizada en esta reserva.');
      }
    
      async function adquirir(via: FuenteConexionReservada['via']) {
        await acreditar();
        exigirVigencia();
        let efectivo: ClienteProveedorReservado;
        try {
          efectivo = await instalacion.adquirir();
        } catch {
          try { revocar('conexion-incompatible'); } catch { /* El proveedor sigue revocado. */ }
          throw new Error('No se pudo adquirir una conexión reservada.');
        }
    
        let envio: ((operacion: OperacionReservada) => Promise<void | RechazoSqlConfirmado>) | undefined;
        let turno = Promise.resolve();
        let activa = false;
        let cierreSolicitado = false;
        let descartarAlCerrar = false;
        let liberada = false;
        let requiereReversion = false;
    
        function liberarUnaVez(descartar: boolean): void {
          if (liberada) return;
          liberada = true;
          prestamos.delete(control);
          if (requiereReversion) {
            try {
              revocar('actividad');
              puertos.retenerBarrera('escritura-incierta');
            }
            finally { efectivo.liberar(true); }
            return;
          }
          efectivo.liberar(descartar || descartarAlCerrar || perdida.aborted);
        }
    
        function liberarDesdeFachada(): void {
          try {
            liberarUnaVez(false);
          } catch {
            try { revocar('actividad'); } catch { /* El proveedor sigue revocado. */ }
            try { puertos.retenerBarrera('cierre'); } catch { /* No se permite más trabajo aunque falle el aviso. */ }
            throw new Error('No se pudo devolver la conexión reservada.');
          }
        }
    
        function solicitarLiberacion(error?: boolean | Error): void {
          cierreSolicitado = true;
          descartarAlCerrar ||= !!error;
          if (!activa) liberarDesdeFachada();
        }
    
        const control = {
          async cerrar() {
            solicitarLiberacion(true);
            await turno;
          },
        };
    
        const adaptado: ConexionReservada = {
          identificar: () => efectivo.identificar(),
          query: (sql, parametros) => efectivo.consultarCatalogo(sql, parametros),
          async enviar(operacion) {
            if (!envio) throw new Error('No hay una operación reservada activa.');
            return envio(operacion);
          },
          async devolver(descartar) {
            if (descartar || via === 'pool-directo' || cierreSolicitado) liberarUnaVez(descartar);
          },
        };
    
        function query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []): Promise<QueryResult<Fila>> {
          if (typeof sql !== 'string' || !Array.isArray(parametros) || arguments.length > 2) {
            return Promise.reject(new Error('La conexión reservada requiere SQL y parámetros mediante promesas.'));
          }
          const valores = [...parametros];
          // No se entrelaza el catálogo de una consulta con el envío de otra del mismo préstamo.
          const pendiente = turno.then(async () => {
            if (liberada || cierreSolicitado) throw new Error('La conexión reservada ya fue devuelta.');
            activa = true;
            try {
              if (via !== 'pool-directo') await acreditar();
              exigirVigencia();
              let resultado: QueryResult<Fila> | undefined;
              let causa: unknown;
              envio = async operacion => {
                try { resultado = await efectivo.query<Fila>(operacion.sql, operacion.parametros); }
                catch (error) {
                  causa = error;
                  const rechazo = rechazoConfirmado(error);
                  if (rechazo) return rechazo;
                  throw error;
                }
              };
              const estado = await guarda.ejecutar({ proposito, sql, parametros: valores }, {
                via,
                async adquirir() { return adaptado; },
              });
              if (estado.estado === 'rechazo-sql-confirmado') {
                requiereReversion = true;
                throw estado.error;
              }
              if (estado.estado === 'incierta') throw new Error('No se pudo confirmar el resultado de la operación reservada.', { cause: causa });
              if (estado.estado !== 'confirmada' || resultado === undefined) throw new Error('La operación reservada fue rechazada.');
              requiereReversion = false;
              return resultado;
            } finally {
              envio = undefined;
              activa = false;
              if (!liberada && (via === 'pool-directo' || cierreSolicitado || perdida.aborted)) {
                descartarAlCerrar ||= perdida.aborted;
                liberarDesdeFachada();
              }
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
            throw new Error('La conexión reservada requiere SQL y parámetros mediante promesas.');
          }
          const valores = [...parametros];
          const prestado = await adquirir('pool-directo');
          return prestado.query<Fila>(sql, valores);
        },
        async connect() {
          if (arguments.length !== 0) throw new Error('La conexión reservada requiere préstamos mediante promesas.');
          return adquirir('prestamo');
        },
        async end() {
          cerrado = true;
          await Promise.all([...prestamos].map(prestamo => prestamo.cerrar()));
        },
      });
    
      // db.ts conserva el tipo histórico de pg. La fachada reservada solo ofrece los
      // métodos anteriores y el emisor local, sin exponer el cliente ni su transporte.
      return fachada as unknown as Pool;
    }
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\tasks.md:6:- [ ] 1.4 Coordinar con C los contratos de sesión, CSRF, hooks y ventanas exclusivas.
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\tasks.md:17:- [ ] 3.1 Registrar RED de las incompatibilidades de usuarios exclusivos y sesiones.
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\tasks.md:18:- [ ] 3.2 Implementar la adaptación revisada sin debilitar las guardas (CA-AM-3).
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\tasks.md:26:- [ ] 4.2 Verificar mediante RED y GREEN los caminos nuevos de fallo e incertidumbre (CA-AM-7).
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md:31:#### Scenario: CA-AM-3 Usuarios exclusivos
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md:79:- **AND** ante incertidumbre se mantiene la barrera persistente
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\proposal.md:40:contratos compartidos requieren revisión y acuerdo explícitos.
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md:69:un adaptador o contrato revisado, sin fabricar metadatos ni eliminar
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md:81:de una sesión, se conservará la barrera y se informará la incertidumbre.
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md:91:Se preservarán csrfPrevention y los contratos vigentes de sesión.
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md:179:de cierre y ausencia de incertidumbre pendiente.
    ✓ • 324ms

## Activity

    $ git status --short --branch
        git log -6 --format='%h %s'
        git log -1 --format='%H %s' -- tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        git ls-files --error-unmatch tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        rg -n '^##|\| 56 ' decisiones.md
        Get-Content -Encoding utf8 AGENTS.md
    ## feat/infra-reserva-compartida-impl...origin/dev [ahead 1]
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
    9c313a4 test: compatibilidad reservada de usuarios exclusivos (rojo)
    de9a042 Merge pull request #201 from AndresAguay0/docs/validacion-aislada-d-23-12
    8bcdc48 docs: registrar validación aislada del frontend del 23/12/2026
    be5dde9 Merge pull request #200 from AndresAguay0/feat/catalogo-variedades-verificacion-final
    42b00ae merge: integrar dev y conservar evidencias de los integrantes A y E
    1e3bab7 docs: documentar verificacion operativa de catalogo-variedades
    9c313a40b7f54c36b373a412ec537da1c71d1d64 test: compatibilidad reservada de usuarios exclusivos (rojo)
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
    60:| 56 | Base aislada, reset y seed para testing | Se utilizará una base PostgreSQL exclusiva de testing, con un usuario dedicado sin privilegios sobre las bases de desarrollo y producción. Las mutaciones `resetear` y `sembrar` se definirán en una extensión del SDL disponible exclusivamente con `NODE_ENV=test`, sin modificar el esquema de producción. Antes de ejecutar operaciones de escritura de reset o seed se comprobarán explícitamente la configuración y la identidad efectiva de la base y del usuario conectado. El reset limpiará los datos y las sesiones de prueba; el seed cargará datos reproducibles. El entorno de testing no deberá exponerse públicamente. Se mantendrá el aislamiento de Vitest y la compatibilidad con PostgreSQL local y Docker. | La consigna exige reset y seed antes de cada recorrido E2E y que las mutaciones no existan en producción. El aislamiento evita modificar accidentalmente datos reales y permite ejecutar pruebas reproducibles sin depender de la base de desarrollo. |
    62:## Notas para el README (Lo voy a agregar al readme cuando lo dejemos mas preparado)
    # AGENTS.md
    
    ## Proyecto
    API GraphQL de Cafetería Origen (TP final de Programación IV). Reemplaza la API REST del TP4 y mantiene sus correcciones de seguridad. El front (`public/`) tiene que seguir funcionando igual.
    
    ## Antes de empezar
    - Leer `decisiones.md`. Las decisiones ahí son obligatorias. Si una tarea las contradice, no implementar: avisar y pedir confirmación.
    - El esquema `src/graphql/schema.graphql` es la fuente de verdad. No cambiarlo sin una spec aprobada.
    
    ## Stack
    - Node 22, TypeScript con `"strict": true`.
    - Apollo Server 4 (`@apollo/server`) montado sobre Express con `expressMiddleware`, y `graphql` 16.
    - Zod para validar la entrada dentro de los resolvers de mutación.
    - DataLoader para evitar N+1. Los loaders se crean por request.
    - GraphQL Code Generator: los tipos salen del esquema.
    
    ## Comandos
    - `docker compose exec app npm test`: funcionales. Tienen que quedar en verde.
    - `docker compose exec app npm run test:seguridad`: batería de seguridad.
    - `docker compose exec app npm run check:security`: checklist. Tiene que terminar en ✔.
    
    ## Flujo obligatorio (SDD → TDD)
    1. La especificación está en `openspec/changes/<cambio>/`, con criterios CA-N en formato GIVEN / WHEN / THEN. No implementar sin spec aprobada.
    2. Cada criterio es un test. El nombre del test cita el criterio, por ejemplo `CA-3: rechaza cantidad 0 con BAD_USER_INPUT`.
    3. Commits en este orden: `spec: <funcionalidad>`, `test: <funcionalidad> (rojo)`, `feat: <funcionalidad> (verde)`, y `refactor:` si hace falta.
    
    ## Reglas de código
    - Sin `any`, tampoco en los resolvers.
    - Resolvers delgados: validan, controlan el rol y llaman a `services/`. La lógica de negocio no va en los resolvers.
    - Todo error esperado lleva `extensions.code`: `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS`, `INTERNAL_SERVER_ERROR`. Un error esperado nunca es `INTERNAL_SERVER_ERROR`. Mensajes en castellano.
    - SQL siempre parametrizado. Nunca concatenar valores del usuario.
    - El control de rol va en cada resolver sensible, no solo en la query raíz ni en el front.
    - Nunca mostrar stack traces ni SQL al cliente.
    
    ## Reglas para el agente
    - Nunca modificar un test para que pase. Si un test está mal, corregir primero la spec, en un commit propio.
    - No agregar dependencias fuera del stack sin preguntar.
    - No escribir contraseñas, claves ni URLs de base de datos en el código. Usar variables de entorno.
    - Correr `npm test` antes de dar una tarea por terminada.
    - Si una tarea toca validación, permisos o errores, indicarlo en el resumen para revisión.
    
    ## Alcance
    - No agregar funcionalidades fuera de la consigna y de `decisiones.md`.
    ✓ • 331ms

## Activity

    $ $env:OPENSPEC_TELEMETRY='0'
        $env:DO_NOT_TRACK='1'
        openspec.cmd list --json | ConvertFrom-Json | Select-Object -ExpandProperty root
        openspec.cmd status --change adopcion-reserva-migracion-funcional-tp4 --json | ConvertFrom-Json | Select-Object changeName,schemaName,isPlanningComplete
        openspec.cmd instructions apply --change adopcion-reserva-migracion-funcional-tp4 --json | ConvertFrom-Json | Select-Object changeName,state,progress,instruction,lifecycle,operationGuidance
        exit $LASTEXITCODE
    
    path                                                      source
    ----                                                      ------
    D:\Programas\Programas\Programacion VI\trabajo-practico-4 nearest
    
    
    ✓ • 1.83s

## Reasoning

**Evaluating provider closure**

## Activity

    $ Get-Content -Encoding utf8 src/testing/operaciones-reserva.ts
        rg -n 'end\(|cerr|concurr|liber|inciert' tests/vitest/reserva-proveedor-db.vitest.test.ts
        rg -n 'causa|evidencia|detalle|sanear|sanea' tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts scripts/testing/transporte-postgres-reservado.ts src/testing
    import { verificarPrivilegiosTesting, type ClienteTesting } from './aislamiento';
    import type { DestinoCanonico, RutaTesting } from './reserva-exclusiva';
    import { identificadorExplicito } from './reserva-exclusiva';
    
    export type PropositoOperacion = 'preparacion' | 'peticion' | 'persistencia' | 'limpieza' | 'commit' | 'reset' | 'seed';
    export type MotivoPerdida = 'canal' | 'bloqueo' | 'destino' | 'privilegios' | 'frontera' | 'actividad';
    
    export interface OperacionReservada {
      readonly proposito: PropositoOperacion;
      readonly sql: string;
      readonly parametros: readonly unknown[];
      readonly tokenReset?: string;
    }
    
    export interface EvidenciaConexion {
      readonly destino: DestinoCanonico;
      readonly ruta: RutaTesting;
    }
    
    export type RechazoSqlConfirmado = {
      readonly estado: 'rechazo-sql-confirmado';
      readonly transaccion: 'abortada';
      readonly error: unknown;
    };
    
    // El catálogo y el despacho pertenecen al mismo cliente efectivo.
    export interface ConexionReservada extends Pick<ClienteTesting, 'query'> {
      identificar(): Promise<EvidenciaConexion | undefined>;
      // Resolver significa que el cliente recibió una confirmación concluyente.
      enviar(operacion: OperacionReservada): Promise<void | RechazoSqlConfirmado>;
      devolver(descartar: boolean): Promise<void>;
    }
    
    export interface FuenteConexionReservada {
      readonly via: 'pool-directo' | 'prestamo' | 'directa';
      adquirir(): Promise<ConexionReservada>;
    }
    
    export interface ContextoOperaciones {
      readonly ejecucion: string;
      readonly participante: string;
      readonly destino: DestinoCanonico;
      readonly ruta: RutaTesting;
      readonly usuario: string;
      readonly capacidades: readonly PropositoOperacion[];
    }
    
    export interface SesionOperaciones {
      readonly perdida: AbortSignal;
      comprobar(solicitud: {
        readonly contexto: ContextoOperaciones;
        readonly cliente: ConexionReservada;
        readonly proposito: PropositoOperacion;
      }): Promise<'vigente' | 'no-registrado' | 'denegado'>;
      invalidar(motivo: MotivoPerdida | 'conexion-incompatible'): void;
    }
    
    export interface IdentidadRecurso {
      readonly id: string;
      readonly propietario: string;
    }
    
    export interface LimpiezaReservada {
      readonly esperado: IdentidadRecurso;
      // Un adaptador operativo debe hacer esta lectura por acceso acreditado de la guarda,
      // usando un cliente registrado. Este puerto no habilita conexiones por fuera de ella.
      identificar(): Promise<readonly IdentidadRecurso[]>;
      readonly operacion: OperacionReservada & { readonly proposito: 'limpieza' };
      readonly fuente: FuenteConexionReservada;
    }
    
    type MotivoRetencion = 'escritura-incierta' | 'propiedad-dudosa' | 'limpieza-pendiente' | 'cierre';
    type CausaCaso = 'caso' | 'reserva-perdida' | 'conexion-incompatible' | MotivoRetencion;
    type Causa = { readonly etapa: CausaCaso; readonly error?: unknown };
    
    export interface InformeCasoReservado {
      readonly codigoSalida: 0 | 1;
      // Uso interno. El puerto de diagnóstico solo recibe códigos.
      readonly causas: readonly { readonly etapa: CausaCaso; readonly error?: unknown }[];
    }
    
    export interface PuertosOperaciones {
      readonly sesion: SesionOperaciones;
      retenerBarrera(motivo: MotivoRetencion): void;
      diagnosticar(etapa: CausaCaso): void;
    }
    
    export type ResultadoOperacion =
      | { readonly estado: 'confirmada' }
      | RechazoSqlConfirmado
      | { readonly estado: 'rechazada'; readonly motivo: 'conexion' | 'capacidad' | 'no-registrado' | 'reserva' }
      | { readonly estado: 'incierta' };
    
    export interface GuardaOperacionesReservadas {
      ejecutar(operacion: OperacionReservada, fuente: FuenteConexionReservada): Promise<ResultadoOperacion>;
      terminarCaso(caso: {
        readonly errorOriginal?: unknown;
        readonly limpieza?: LimpiezaReservada;
      }): Promise<InformeCasoReservado>;
    }
    
    function coincideConexion(contexto: ContextoOperaciones, evidencia: EvidenciaConexion | undefined): boolean {
      const { destino, ruta } = contexto;
      return identificadorExplicito(destino.instancia) && identificadorExplicito(destino.base) &&
        identificadorExplicito(ruta.host) && typeof ruta.puerto === 'number' &&
        Number.isInteger(ruta.puerto) && ruta.puerto > 0 && ruta.puerto <= 65535 &&
        evidencia?.destino?.instancia === destino.instancia && evidencia.destino.base === destino.base &&
        evidencia.ruta?.host === ruta.host && evidencia.ruta.puerto === ruta.puerto;
    }
    
    function motivoObservable(razon: unknown): MotivoPerdida {
      switch (razon) {
        case 'canal': case 'bloqueo': case 'destino': case 'privilegios': case 'frontera': case 'actividad':
          return razon;
        default:
          return 'actividad';
      }
    }
    
    type ResultadoEnvio = { readonly confirmado: true; readonly rechazo?: RechazoSqlConfirmado } |
      { readonly confirmado: false; readonly error?: unknown };
    
    async function esperarEnvio(
      cliente: ConexionReservada, operacion: OperacionReservada, perdida: AbortSignal,
    ): Promise<ResultadoEnvio> {
      let turno: NodeJS.Immediate | undefined;
      let sinRespuesta: () => void = () => undefined;
      const desconexion = new Promise<ResultadoEnvio>(resolve => {
        // Conserva un error del transporte que llega junto con la señal. Si el transporte
        // sigue pendiente, la pérdida basta para dejar de esperar una confirmación.
        sinRespuesta = () => { turno = setImmediate(() => resolve({ confirmado: false })); };
      });
      perdida.addEventListener('abort', sinRespuesta, { once: true });
      try {
        const envio = cliente.enviar(operacion).then<ResultadoEnvio, ResultadoEnvio>(
          rechazo => ({ confirmado: true, rechazo: rechazo || undefined }), error => ({ confirmado: false, error }),
        );
        return await Promise.race([envio, desconexion]);
      } catch (error) {
        return { confirmado: false, error };
      } finally {
        perdida.removeEventListener('abort', sinRespuesta);
        if (turno !== undefined) clearImmediate(turno);
      }
    }
    
    export function crearGuardaOperaciones(
      acreditado: ContextoOperaciones,
      puertos: PuertosOperaciones,
    ): GuardaOperacionesReservadas {
      const contexto: ContextoOperaciones = Object.freeze({
        ...acreditado,
        destino: Object.freeze({ ...acreditado.destino }),
        ruta: Object.freeze({ ...acreditado.ruta }),
        capacidades: Object.freeze([...acreditado.capacidades]),
      });
      const { sesion } = puertos;
      const { perdida } = sesion;
      const rechazoReserva = { estado: 'rechazada', motivo: 'reserva' } as const;
      const fallosReserva: Causa[] = [];
      const fallosEscritura: Causa[] = [];
      const fallosCierre: Causa[] = [];
      let invalidada = false;
      let perdidaObservada = false;
      let barreraRetenida = false;
      const pendientesDeReversion = new WeakSet<ConexionReservada>();
    
      function invalidar(motivo: MotivoPerdida | 'conexion-incompatible'): void {
        if (invalidada) return;
        invalidada = true;
        try {
          sesion.invalidar(motivo);
        } catch (error) {
          fallosReserva.push({ etapa: 'reserva-perdida', error });
        }
      }
    
      function vigente(envioIncierto = false): boolean {
        if (perdida.aborted && !perdidaObservada) {
          perdidaObservada = true;
          if (!envioIncierto) fallosReserva.push({ etapa: 'reserva-perdida' });
          invalidar(motivoObservable(perdida.reason));
        }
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
          // El diagnóstico no altera la decisión ni reemplaza las causas originales.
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
            // En una transacción abortada el catálogo no admite consultas. La
            // excepción se limita a revertir el mismo cliente ya verificado.
            if (!reversion) {
              const evidencia = await cliente.identificar();
              if (!vigente()) return rechazoReserva;
              if (!coincideConexion(contexto, evidencia)) return conexionIncompatible();
              await verificarPrivilegiosTesting({
                query: (sql, parametros) => cliente.query(sql, parametros),
                release() { throw new Error('La devolución corresponde a la guarda de reserva.'); },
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
            if (autorizacion !== 'vigente') throw new Error('Resultado de autorización indeterminado.');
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
        try {
          observados = await plan.identificar();
        } catch (error) {
          vigente();
          fallosEscritura.push({ etapa: 'propiedad-dudosa', error });
          retener('propiedad-dudosa');
          return;
        }
        if (!vigente()) {
          retener('limpieza-pendiente');
          return;
        }
        if (!Array.isArray(observados) || observados.length !== 1 || !identificadorExplicito(plan.esperado.id) ||
            plan.esperado.propietario !== contexto.ejecucion ||
            observados[0]?.id !== plan.esperado.id || observados[0]?.propietario !== plan.esperado.propietario) {
          fallosEscritura.push({ etapa: 'propiedad-dudosa' });
          retener('propiedad-dudosa');
          return;
        }
    
        const resultado = await ejecutar(plan.operacion, plan.fuente);
        if (resultado.estado === 'rechazada') {
          if (resultado.motivo !== 'reserva') fallosEscritura.push({ etapa: 'limpieza-pendiente' });
          retener('limpieza-pendiente');
        }
      }
    
      return {
        ejecutar,
        async terminarCaso({ errorOriginal, limpieza }) {
          vigente();
          if (limpieza) await resolverLimpieza(limpieza);
          vigente();
          const causas: Causa[] = errorOriginal === undefined ? [] : [{ etapa: 'caso', error: errorOriginal }];
          causas.push(...fallosReserva, ...fallosEscritura, ...fallosCierre);
          for (const { etapa } of causas) {
            if (etapa !== 'conexion-incompatible') diagnosticar(etapa);
          }
          return { codigoSalida: causas.length === 0 ? 0 : 1, causas };
        },
      };
    }
    48:  const liberaciones: { id: string; descartar: boolean }[] = [];
    79:    async end() { habitual.push('cerrar'); }
    136:        liberar(descartar) {
    137:          eventos.push(`liberar:${id}`);
    138:          liberaciones.push({ id, descartar });
    152:    db, habitual, configuraciones, eventos, envios, liberaciones, clientes, respuestaHabitual, respuestaReservada,
    201:    'autorizar:cliente-1', 'enviar:cliente-1', 'liberar:cliente-1',
    203:  expect(caso.liberaciones).toEqual([{ id: 'cliente-1', descartar: false }]);
    229:  expect(caso.liberaciones).toEqual([]);
    231:  expect(caso.liberaciones).toEqual([{ id: 'cliente-1', descartar: false }]);
    261:  expect(caso.liberaciones).toEqual([{ id: 'cliente-1', descartar: true }]);
    271:  expect(caso.liberaciones).toEqual([{ id: 'cliente-1', descartar: true }]);
    scripts/testing/transporte-postgres-reservado.ts:41:        const evidencia = {
    scripts/testing/transporte-postgres-reservado.ts:44:        Object.defineProperty(error, 'evidencia', { value: evidencia });
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:38:// sin convertir un fallo de tipado en evidencia RED.
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:668:it('CA-22: sanea errores del driver durante alta y limpieza', async () => {
    tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts:693:it('CA-22: sanea el error del driver durante la baja', async () => {
    src/testing\proveedor-conexiones-reservadas.ts:23:  if (!(error instanceof Error) || !('evidencia' in error)) return undefined;
    src/testing\proveedor-conexiones-reservadas.ts:24:  const evidencia = error.evidencia;
    src/testing\proveedor-conexiones-reservadas.ts:25:  if (typeof evidencia === 'object' && evidencia !== null &&
    src/testing\proveedor-conexiones-reservadas.ts:26:    'estado' in evidencia && evidencia.estado === 'rechazo-sql-confirmado' &&
    src/testing\proveedor-conexiones-reservadas.ts:27:    'transaccion' in evidencia && evidencia.transaccion === 'abortada') {
    src/testing\proveedor-conexiones-reservadas.ts:187:          let causa: unknown;
    src/testing\proveedor-conexiones-reservadas.ts:191:              causa = error;
    src/testing\proveedor-conexiones-reservadas.ts:205:          if (estado.estado === 'incierta') throw new Error('No se pudo confirmar el resultado de la operación reservada.', { cause: causa });
    src/testing\operaciones-reserva.ts:79:  readonly causas: readonly { readonly etapa: CausaCaso; readonly error?: unknown }[];
    src/testing\operaciones-reserva.ts:102:function coincideConexion(contexto: ContextoOperaciones, evidencia: EvidenciaConexion | undefined): boolean {
    src/testing\operaciones-reserva.ts:107:    evidencia?.destino?.instancia === destino.instancia && evidencia.destino.base === destino.base &&
    src/testing\operaciones-reserva.ts:108:    evidencia.ruta?.host === ruta.host && evidencia.ruta.puerto === ruta.puerto;
    src/testing\operaciones-reserva.ts:201:      // El diagnóstico no altera la decisión ni reemplaza las causas originales.
    src/testing\operaciones-reserva.ts:241:          const evidencia = await cliente.identificar();
    src/testing\operaciones-reserva.ts:243:          if (!coincideConexion(contexto, evidencia)) return conexionIncompatible();
    src/testing\operaciones-reserva.ts:275:        const causa = envio.confirmado ? envio.rechazo?.error : envio.error;
    src/testing\operaciones-reserva.ts:276:        fallosEscritura.push({ etapa: 'escritura-incierta', error: causa });
    src/testing\operaciones-reserva.ts:339:      const causas: Causa[] = errorOriginal === undefined ? [] : [{ etapa: 'caso', error: errorOriginal }];
    src/testing\operaciones-reserva.ts:340:      causas.push(...fallosReserva, ...fallosEscritura, ...fallosCierre);
    src/testing\operaciones-reserva.ts:341:      for (const { etapa } of causas) {
    src/testing\operaciones-reserva.ts:344:      return { codigoSalida: causas.length === 0 ? 0 : 1, causas };
    src/testing\reserva-exclusiva.ts:84:function evidenciaComunCoincide(perfil: PerfilBase, evidencia: Partial<EvidenciaBase>): boolean {
    src/testing\reserva-exclusiva.ts:85:  return evidencia?.destino?.instancia === perfil.destino.instancia &&
    src/testing\reserva-exclusiva.ts:86:    evidencia.destino.base === perfil.destino.base && mismaRuta(perfil.ruta, evidencia.ruta) &&
    src/testing\reserva-exclusiva.ts:87:    evidencia.esquemaPreparado === true && evidencia.accesoRestringidoVigente === true;
    src/testing\reserva-exclusiva.ts:90:export function evidenciaLocalCoincide(perfil: PerfilBase & TopologiaLocal, evidencia: InventarioLocal): boolean {
    src/testing\reserva-exclusiva.ts:91:  return evidenciaComunCoincide(perfil, evidencia) &&
    src/testing\reserva-exclusiva.ts:92:    identificadorExplicito(perfil.servicio) && evidencia.servicio === perfil.servicio &&
    src/testing\reserva-exclusiva.ts:93:    identificadorExplicito(perfil.ambito) && evidencia.ambito === perfil.ambito &&
    src/testing\reserva-exclusiva.ts:94:    evidencia.accesoExternoObservable === false;
    src/testing\reserva-exclusiva.ts:114:export function evidenciaDockerCoincide(perfil: PerfilBase & TopologiaDocker, evidencia: InventarioDocker): boolean {
    src/testing\reserva-exclusiva.ts:115:  if (!evidenciaComunCoincide(perfil, evidencia) ||
    src/testing\reserva-exclusiva.ts:116:    typeof evidencia.direccionPostgres !== 'string' ||
    src/testing\reserva-exclusiva.ts:117:    isIP(evidencia.direccionPostgres) === 0 ||
    src/testing\reserva-exclusiva.ts:118:    evidencia.postgresPublicado !== false || evidencia.appPreexistenteActiva !== false ||
    src/testing\reserva-exclusiva.ts:119:    evidencia.compartidoConDesarrollo !== false || evidencia.contenedorDestinoEfectivo !== perfil.contenedor) {
    src/testing\reserva-exclusiva.ts:124:  if (!campos.every(campo => identificadorExplicito(perfil[campo]) && evidencia[campo] === perfil[campo]) ||
    src/testing\reserva-exclusiva.ts:125:    !Array.isArray(perfil.miembros) || !Array.isArray(evidencia.miembros) ||
    src/testing\reserva-exclusiva.ts:126:    !perfil.miembros.includes(perfil.contenedor) || !mismosIds(perfil.miembros, evidencia.miembros)) {
    src/testing\reserva-exclusiva.ts:131:  const efectivos = idsObservadoresDeLectura(evidencia.observadores);
    ✓ • 132ms

## Activity

    $ Get-Content -Encoding utf8 openspec/changes/adopcion-reserva-migracion-funcional-tp4/specs/migracion-tests-funcionales-tp4/spec.md | Select-Object -Skip 24 -First 21
        Get-Content -Encoding utf8 openspec/changes/fixtures-usuario-uuid-externo/specs/testing-infrastructure/spec.md
        Get-Content -Encoding utf8 openspec/changes/reserva-exclusiva-testing/specs/reserva-exclusiva-testing/spec.md | Select-Object -Skip 57 -First 34
        rg -n 'crearPoolReservado|fijarProveedorReservado|instalarProveedorReservado' src scripts tests -g '*.ts'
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
    ## ADDED Requirements
    
    ### Requirement: Identidad opcional en la fixture exclusiva de usuario
    
    `conUsuarioExclusivo` SHALL admitir `conUsuarioExclusivo(rol, caso, { uuid })` y distinguir ausencia de opciones de opciones inválidas. MUST validar la marca y la longitud del username antes de adquirir una conexión. El callback conserva el contrato `{ id, username, password }`.
    
    #### Scenario: CA-14 Llamada sin UUID retrocompatible
    
    - **GIVEN** la llamada de dos argumentos o el tercer argumento `undefined`
    - **WHEN** el auxiliar crea dos fixtures superpuestas con generación aleatoria controlada
    - **THEN** usa usernames distintos de 31 caracteres, con `fx_` y 28 dígitos hexadecimales en minúsculas
    - **AND** cada callback recibe la identidad y la contraseña de su propia invocación y cada cierre retira únicamente su fila.
    
    #### Scenario: CA-15 UUID externo válido y username exacto
    
    - **GIVEN** un objeto con un UUID v4 de 36 caracteres ASCII en minúsculas, bloques `8-4-4-4-12`, versión `4` y variante `8`, `9`, `a` o `b`
    - **WHEN** el auxiliar recibe `{ uuid }`
    - **THEN** usa como parámetro y devuelve al callback el username exacto `fx_` seguido del UUID completo, de 39 caracteres
    - **AND** crea el usuario con el rol solicitado, genera su contraseña independientemente de la marca, guarda el hash bcrypt y entrega el id retornado por el alta.
    
    #### Scenario: CA-16 Entrada inválida o longitud incompatible
    
    - **GIVEN** opciones presentes sin UUID válido, incluido objeto vacío, valor nulo, no cadena, longitud incorrecta, espacios, mayúsculas, llaves, formato compacto, versión o variante incorrecta
    - **WHEN** se invoca el auxiliar con cada entrada
    - **THEN** falla con un error local de validación, en castellano, antes de adquirir un cliente, consultar, escribir o invocar el callback
    - **AND** el error no refleja la entrada y el auxiliar no cambia la marca ni elige otro nombre.
    
    ### Requirement: Colisión y propiedad del usuario de prueba
    
    El auxiliar SHALL comprobar la ausencia del username exacto antes de insertar y MUST tratar como fallo una colisión confirmada por la restricción única durante el alta. La limpieza MUST acreditar propiedad por coincidencia única de username y hash propios y cotejar cualquier id devuelto por el alta. La baja MUST usar id, username y hash parametrizados.
    
    #### Scenario: CA-17 Colisión en la lectura previa o durante el alta
    
    - **GIVEN** por separado una fila preexistente con el username derivado del UUID y una fila rival que ocupa ese username entre la lectura previa y el `INSERT`, con rechazo de unicidad `23505`
    - **WHEN** se intenta crear el fixture con el mismo UUID
    - **THEN** el primer recorrido no intenta el alta y el segundo informa el rechazo del alta
    - **AND** ninguno modifica ni elimina la fila ajena, invoca el callback, reintenta el alta con otro nombre ni inicia una baja de recuperación.
    
    #### Scenario: CA-18 UUID conocido con propiedad insuficiente
    
    - **GIVEN** una limpieza con un candidato que coincide solo por username, con hash distinto, con id distinto del retornado o con identificación contradictoria
    - **WHEN** el auxiliar comprueba la propiedad del supuesto usuario
    - **THEN** no despacha un `DELETE`, mantiene las filas observadas e informa la falta de confirmación de propiedad.
    
    #### Scenario: CA-19 Recuperación de alta sin respuesta
    
    - **GIVEN** un `INSERT` intentado que pierde la respuesta sin confirmar una colisión
    - **WHEN** el auxiliar busca el usuario con el username y el hash de esa invocación
    - **THEN** si hay una coincidencia inequívoca con id válido, limpia por id, username y hash y confirma ausencia por id y username
    - **AND** si no hay coincidencia acreditada o hay múltiples candidatos, conserva las filas e informa que no pudo limpiar con certeza
    - **AND** en ambos caminos conserva el error del alta, con su saneamiento habitual cuando proviene del driver, y no invoca el callback.
    
    ### Requirement: Verificación de conexiones y cierre del fixture
    
    El auxiliar SHALL verificar entorno y destino del pool y de cada conexión antes de escribir y MUST verificar identidad y privilegios efectivos en cada cliente que ejecuta el alta o la baja. MUST liberar los clientes adquiridos y comprobar el efecto de la limpieza, preservando los fallos del caso y de cada etapa.
    
    #### Scenario: CA-20 Guardas antes del alta y de la baja
    
    - **GIVEN** un UUID válido y un entorno o destino incompatible, identidad o permisos incompatibles, o una revocación ocurrida después del alta
    - **WHEN** se intenta la operación afectada
    - **THEN** esa operación no escribe y se reporta el fallo; en particular la limpieza revalida el destino y los privilegios antes de borrar
    - **AND** se libera cada cliente adquirido, incluso si falla la guarda.
    
    #### Scenario: CA-21 Limpieza verificada tras éxito o fallo del callback
    
    - **GIVEN** una alta confirmada con UUID externo, con otras filas preexistentes y con el callback ya concluido con éxito o con un error ordinario
    - **WHEN** el auxiliar elimina el usuario cuya propiedad está confirmada
    - **THEN** exige una única fila afectada y comprueba que ya no exista por id ni por username, preservando las filas ajenas
    - **AND** comunica un fallo de limpieza si la baja no afecta exactamente una fila o si la relectura encuentra un residuo
    - **AND** si solo falló el callback, propaga ese mismo error después de limpiar.
    
    #### Scenario: CA-22 Conservación y saneamiento de errores del recorrido y el cierre
    
    - **GIVEN** un fallo previo del alta o del callback y otro fallo de recuperación, baja o verificación de residuos
    - **WHEN** el auxiliar termina el cierre
    - **THEN** el `AggregateError` conserva primero el fallo inicial y luego el de limpieza, sin perder la identidad del error ordinario del callback
    - **AND** los errores de PostgreSQL se informan por etapa sin revelar contraseña, hash, detalles de filas ni SQL.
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
    
    src\testing\proveedor-conexiones-reservadas.ts:45:export function instalarProveedorReservado(instalacion: InstalacionProveedorReservado): void {
    src\testing\proveedor-conexiones-reservadas.ts:47:  proveedor = crearPoolReservado(instalacion);
    src\testing\proveedor-conexiones-reservadas.ts:50:export function fijarProveedorReservado(): Pool | undefined {
    src\testing\proveedor-conexiones-reservadas.ts:55:export function crearPoolReservado(instalacion: InstalacionProveedorReservado): Pool {
    tests\vitest\usuario-exclusivo-reserva.vitest.test.ts:81:  const { instalarProveedorReservado } = await import('../../src/testing/proveedor-conexiones-reservadas');
    tests\vitest\usuario-exclusivo-reserva.vitest.test.ts:82:  instalarProveedorReservado({
    tests\vitest\reserva-transporte-postgres.vitest.test.ts:66:    return { ...real, instalarProveedorReservado: (config: InstalacionProveedorReservado) => { instalado = config; } };
    tests\vitest\reserva-transporte-postgres.vitest.test.ts:74:        const { crearPoolReservado } = await import('../../src/testing/proveedor-conexiones-reservadas');
    tests\vitest\reserva-transporte-postgres.vitest.test.ts:75:        const pool = crearPoolReservado({ ...instalado!, proposito: 'limpieza' });
    scripts\testing\caso-piloto-catalogo.ts:6:  crearPoolReservado, instalarProveedorReservado, type InstalacionProveedorReservado,
    scripts\testing\caso-piloto-catalogo.ts:102:      try { instalarProveedorReservado({ ...base, proposito: 'peticion' }); }
    scripts\testing\caso-piloto-catalogo.ts:109:        const preparacion = crearPoolReservado({ ...base, proposito: 'preparacion' });
    scripts\testing\caso-piloto-catalogo.ts:110:        const persistencia = crearPoolReservado({ ...base, proposito: 'persistencia' });
    scripts\testing\caso-piloto-catalogo.ts:111:        const limpieza = crearPoolReservado({ ...base, proposito: 'limpieza' });
    tests\vitest\adopcion-reserva-reversion-pedidos.vitest.test.ts:5:import { crearPoolReservado, type ClienteProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    tests\vitest\adopcion-reserva-reversion-pedidos.vitest.test.ts:39:  const pool = crearPoolReservado({
    tests\adopcion-reserva-pedidos.ts:3:  crearPoolReservado, instalarProveedorReservado, type InstalacionProveedorReservado,
    tests\adopcion-reserva-pedidos.ts:8:  preparacion?: ReturnType<typeof crearPoolReservado>;
    tests\adopcion-reserva-pedidos.ts:9:  persistencia: ReturnType<typeof crearPoolReservado>;
    tests\adopcion-reserva-pedidos.ts:10:  limpieza: ReturnType<typeof crearPoolReservado>;
    tests\adopcion-reserva-pedidos.ts:71:      instalarProveedorReservado({ ...base, proposito: 'peticion' });
    tests\adopcion-reserva-pedidos.ts:74:        preparacion: operativo ? crearPoolReservado({ ...base, proposito: 'preparacion' }) : undefined,
    tests\adopcion-reserva-pedidos.ts:75:        persistencia: crearPoolReservado({ ...base, proposito: 'persistencia' }),
    tests\adopcion-reserva-pedidos.ts:76:        limpieza: crearPoolReservado({ ...base, proposito: 'limpieza' }),
    tests\vitest\reserva-proveedor-db.vitest.test.ts:147:    const { instalarProveedorReservado } = await import('../../src/testing/proveedor-conexiones-reservadas');
    tests\vitest\reserva-proveedor-db.vitest.test.ts:148:    instalarProveedorReservado(proveedor);
    tests\vitest\reserva-preparacion-pedidos.vitest.test.ts:8:  crearPoolReservado: puertosPrueba.crear,
    tests\vitest\reserva-preparacion-pedidos.vitest.test.ts:9:  instalarProveedorReservado: puertosPrueba.instalar,
    src\db.ts:3:import { fijarProveedorReservado } from './testing/proveedor-conexiones-reservadas';
    src\db.ts:5:export const pool = fijarProveedorReservado() ?? new Pool({
    tests\vitest\fixtures\pedidos-runner.ts:159:      instalarProveedorReservado() {},
    tests\vitest\fixtures\pedidos-runner.ts:160:      crearPoolReservado: ({ proposito }: { proposito: string }) => ({
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:396:      const { fijarProveedorReservado } = exportados.get('proveedor') as typeof import('../../src/testing/proveedor-conexiones-reservadas');
    tests\vitest\correccion-limpieza-pedidos-test.vitest.test.ts:451:        const pool = fijarProveedorReservado();
    ✓ • 174ms

## Reasoning

**Scoping retention guard**

**Designing direct fixture helper**

## Reasoning

**Designing cleanup wrappers**

## Activity

    $ Get-Content -Encoding utf8 scripts/testing/transporte-postgres-reservado.ts
        rg -n -C 4 'async comprobar\(|acreditarParticipante\(' scripts/testing -g '*.ts' | Select-Object -First 115
        Get-Content -Encoding utf8 tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts | Select-Object -First 100
        Get-Content -Encoding utf8 tests/vitest/reserva-transporte-postgres.vitest.test.ts | Select-Object -First 100
    import { isIP } from 'node:net';
    import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
    import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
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
      // llegar después y es el que acredita el estado de esta misma conexión.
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
    
    // Se ejecuta dentro del participante, con inventario y canal proporcionados por
    // el supervisor. La única fachada que ve db.ts es la del proveedor reservado.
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
        throw new Error('El destino PostgreSQL del participante no está acreditado.');
      }
      const { Pool: PoolPg } = await import('pg');
      let transporte: InstanceType<typeof PoolPg> | undefined;
      function obtenerTransporte() {
        if (!transporte) {
          transporte = new PoolPg({
            host: direccion, port: 5432, database: contexto.destino.base, user: contexto.usuario,
            password, ssl: false, max: 2, connectionTimeoutMillis: 5000, query_timeout: 5000,
          });
          transporte.on('error', () => puertos.sesion.invalidar('actividad'));
        }
        return transporte;
      }
      const errores: unknown[] = [];
      try {
        await ejecutar({
          ...instalacion,
          async adquirir() {
            const cliente = await obtenerTransporte().connect();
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
      try { await transporte?.end(); } catch (error: unknown) {
        errores.push(error);
        try { puertos.retenerBarrera('cierre'); } catch (retencion: unknown) { errores.push(retencion); }
      }
      if (errores.length === 1) throw errores[0];
      if (errores.length > 1) throw new AggregateError(errores, 'Fallaron el participante y el drenaje de PostgreSQL.');
    }
    scripts/testing\control-piloto-docker.ts-114-    puertos: {
    scripts/testing\control-piloto-docker.ts-115-      sesion: {
    scripts/testing\control-piloto-docker.ts-116-        perdida: perdido.signal,
    scripts/testing\control-piloto-docker.ts-117-        invalidar: () => perdido.abort(),
    scripts/testing\control-piloto-docker.ts:118:        async comprobar({ proposito }) { return await autorizar(proposito) ? 'vigente' : 'denegado'; },
    scripts/testing\control-piloto-docker.ts-119-      },
    scripts/testing\control-piloto-docker.ts-120-      retenerBarrera: () => perdido.abort(),
    scripts/testing\control-piloto-docker.ts-121-      diagnosticar() { /* El resultado fallido se devuelve sin SQL, filas ni secretos. */ },
    scripts/testing\control-piloto-docker.ts-122-    },
    --
    scripts/testing\control-piloto-docker.ts-279-              const actual = await identidadLinux(identidad.pid);
    scripts/testing\control-piloto-docker.ts-280-              await control.verificarBloqueo();
    scripts/testing\control-piloto-docker.ts-281-              if (actual.inicio === identidad.inicio && !trabajoBloqueado && !control.perdida.aborted) {
    scripts/testing\control-piloto-docker.ts-282-                if (proposito === 'acreditar' && !registrado) {
    scripts/testing\control-piloto-docker.ts:283:                  autorizado = acreditarParticipante({
    scripts/testing\control-piloto-docker.ts-284-                    marcaPropia: true, bloqueoVigente: true, asignado: { ...solicitud, canal },
    scripts/testing\control-piloto-docker.ts-285-                  }, canal, solicitud, {
    scripts/testing\control-piloto-docker.ts-286-                    estado: () => 'activo',
    scripts/testing\control-piloto-docker.ts-287-                    registrar() { registrado = true; },
    --
    scripts/testing\bootstrap-reserva.ts-124-    capacidades: Object.freeze([...solicitud.capacidades]),
    scripts/testing\bootstrap-reserva.ts-125-  });
    scripts/testing\bootstrap-reserva.ts-126-}
    scripts/testing\bootstrap-reserva.ts-127-
    scripts/testing\bootstrap-reserva.ts:128:export function acreditarParticipante(
    scripts/testing\bootstrap-reserva.ts-129-  reserva: ReservaParticipantes,
    scripts/testing\bootstrap-reserva.ts-130-  canalObservado: IdentidadCanal,
    scripts/testing\bootstrap-reserva.ts-131-  solicitud: SolicitudParticipante,
    scripts/testing\bootstrap-reserva.ts-132-  registro: RegistroParticipantes,
    import { expect, it } from 'vitest';
    import type { QueryResult, QueryResultRow } from 'pg';
    import { acreditarParticipante, type SolicitudParticipante } from '../../scripts/testing/bootstrap-reserva';
    import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    import { crearPoolReservado, type ClienteProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    
    type EvidenciaTransporte =
      | { estado: 'rechazo-sql-confirmado'; transaccion: 'abortada' }
      | { estado: 'envio-incierto' };
    
    async function ejecutar(evidencia: EvidenciaTransporte, perder = false, fallaReversion = false) {
      const desconexion = new AbortController();
      const canal = { etiqueta: 'ipc-pedidos', desconexion: desconexion.signal };
      const destino = { instancia: 'destino-aislado', base: 'origen_test' };
      const ruta = { host: '127.0.0.1', puerto: 5432 };
      const solicitud: SolicitudParticipante = {
        ejecucion: 'pedidos-aislados', destino, modo: 'test', proceso: { pid: 42, inicio: '60' },
        seleccion: ['tests/pedidos.test.ts'], capacidades: ['leer'],
      };
      const catalogo: EstadoPrivilegiosTesting = {
        database: destino.base, username: 'origen_test_app', session_username: 'origen_test_app',
        superuser: false, createdb: false, createrole: false, replication: false, bypassrls: false,
        heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
      };
      // Evidencia emitida por el doble del transporte, sin inferir el resultado
      // a partir del mensaje, el código SQLSTATE ni el texto de la consulta.
      const errorDelete = Object.assign(new Error('Fallo original del DELETE'), { evidencia });
      const errorRollback = Object.assign(new Error('Fallo original del ROLLBACK'), {
        evidencia: { estado: 'envio-incierto' } satisfies EvidenciaTransporte,
      });
      const envios: { cliente: number; sql: string }[] = [];
      const autorizaciones: string[] = [];
      const descartes: boolean[] = [];
      const retenciones: string[] = [];
      let adquisiciones = 0;
      let registrado = false;
      let bloqueoVigente = true;
    
      const pool = crearPoolReservado({
        proposito: 'limpieza',
        contexto: { ejecucion: solicitud.ejecucion, participante: '42', destino, ruta,
          usuario: catalogo.username!, capacidades: ['limpieza'] },
        async acreditarParticipante() {
          return acreditarParticipante({
            marcaPropia: true, bloqueoVigente, asignado: { ...solicitud, canal },
          }, canal, solicitud, {
            estado: () => 'activo',
            registrar() { registrado = true; },
          }).aceptada;
        },
        puertos: {
          sesion: {
            perdida: desconexion.signal,
            async comprobar({ proposito }) {
              autorizaciones.push(proposito);
              return registrado && bloqueoVigente ? 'vigente' : 'denegado';
            },
            invalidar() { bloqueoVigente = false; desconexion.abort('actividad'); },
          },
          retenerBarrera(motivo) { retenciones.push(motivo); },
          diagnosticar() {},
        },
        async adquirir(): Promise<ClienteProveedorReservado> {
          const cliente = ++adquisiciones;
          return {
            async identificar() { return { destino, ruta }; },
            async consultarCatalogo() { return { rows: [catalogo] }; },
            async query<Fila extends QueryResultRow>(sql: string): Promise<QueryResult<Fila>> {
              envios.push({ cliente, sql });
              if (sql === 'DELETE FROM pedidos WHERE id = $1') {
                if (perder) { bloqueoVigente = false; desconexion.abort('bloqueo'); }
                throw errorDelete;
              }
              if (sql === 'ROLLBACK' && fallaReversion) throw errorRollback;
              return { rows: [], rowCount: null, fields: [], command: sql, oid: 0 };
            },
            liberar(descartar) { descartes.push(descartar); },
          };
        },
      });
      const cliente = await pool.connect();
      const errores: unknown[] = [];
      try {
        await cliente.query('BEGIN');
        await cliente.query('DELETE FROM pedidos WHERE id = $1', [101]);
      } catch (error) {
        errores.push(error);
        try { await cliente.query('ROLLBACK'); }
        catch (reversion) { errores.push(reversion); }
      } finally {
        cliente.release();
        await pool.end();
      }
      return { envios, autorizaciones, retenciones, descartes, errores, errorDelete, errorRollback, adquisiciones };
    }
    
    const confirmado = { estado: 'rechazo-sql-confirmado', transaccion: 'abortada' } as const;
    const incierto = { estado: 'envio-incierto' } as const;
    const sqlInicial = ['BEGIN', 'DELETE FROM pedidos WHERE id = $1'];
    
    import { EventEmitter } from 'node:events';
    import { afterEach, expect, it, vi } from 'vitest';
    import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
    import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    import type { EntradaParticipante } from '../../scripts/testing/bootstrap-reserva';
    
    const inventario = {
      destino: { instancia: 'instancia-piloto', base: 'origen_test' },
      ruta: { host: 'db-test', puerto: 5432 }, direccionPostgres: '172.28.0.2',
      postgresPublicado: false, compartidoConDesarrollo: false, appPreexistenteActiva: false,
      esquemaPreparado: true, accesoRestringidoVigente: true, daemon: 'daemon-uno', proyecto: 'piloto-uno',
      contenedor: 'postgres-uno', contenedorDestinoEfectivo: 'postgres-uno', red: 'red-uno', volumen: 'volumen-uno',
      miembros: ['postgres-uno', 'control-uno'], observadores: [],
    } satisfies InventarioDocker;
    const borrar = 'DELETE FROM pedidos WHERE id = $1';
    
    afterEach(() => {
      vi.doUnmock('pg');
      vi.doUnmock('../../scripts/testing/bootstrap-reserva');
      vi.doUnmock('../../src/testing/proveedor-conexiones-reservadas');
      vi.unstubAllEnvs();
      vi.resetModules();
    });
    
    it.each([
      { estado: 'E', respuestaServidor: true, revierte: true },
      { estado: 'I', respuestaServidor: true, revierte: false },
      { estado: 'E', respuestaServidor: false, revierte: false },
    ])('CA-9/CA-AD-2: estado $estado con ErrorResponse=$respuestaServidor', async ({ estado, respuestaServidor, revierte }) => {
      vi.resetModules();
      vi.stubEnv('NODE_ENV', 'test');
      const perdida = new AbortController();
      const retener = vi.fn();
      const error = Object.assign(new Error('Fallo simulado'), { code: '23503' });
      const catalogo = {
        database: inventario.destino.base, username: 'origen_test_app', session_username: 'origen_test_app',
        superuser: false, createdb: false, createrole: false, replication: false, bypassrls: false,
        heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
      };
      const cliente = Object.assign(new EventEmitter(), {
        connection: new EventEmitter(),
        release: vi.fn(),
        async query(sql: string) {
          if (sql === 'BEGIN' || sql === 'ROLLBACK') return { rows: [] };
          if (sql === borrar) {
            if (respuestaServidor) cliente.connection.emit('errorMessage', error);
            setImmediate(() => cliente.connection.emit('readyForQuery', { status: estado }));
            throw error;
          }
          if (sql.includes('inet_server_addr')) {
            return { rows: [{ ip: inventario.direccionPostgres, puerto: 5432, base: inventario.destino.base }] };
          }
          return { rows: [catalogo] };
        },
      });
      const query = vi.spyOn(cliente, 'query');
      const conectar = vi.fn(async () => cliente);
      vi.doMock('pg', () => ({ Pool: class extends EventEmitter {
        connect = conectar;
        async end() {}
      } }));
      let instalado: InstalacionProveedorReservado | undefined;
      const errores: unknown[] = [];
      vi.doMock('../../src/testing/proveedor-conexiones-reservadas', async importar => {
        const real = await importar<typeof import('../../src/testing/proveedor-conexiones-reservadas')>();
        return { ...real, instalarProveedorReservado: (config: InstalacionProveedorReservado) => { instalado = config; } };
      });
      vi.doMock('../../scripts/testing/bootstrap-reserva', async importar => {
        const real = await importar<typeof import('../../scripts/testing/bootstrap-reserva')>();
        type Arrancar = typeof real.arrancarParticipante;
        const arrancarParticipante: Arrancar = (entrada, efectos) => real.arrancarParticipante(entrada, {
          ...efectos,
          async cargarSuite() {
            const { crearPoolReservado } = await import('../../src/testing/proveedor-conexiones-reservadas');
            const pool = crearPoolReservado({ ...instalado!, proposito: 'limpieza' });
            const prestamo = await pool.connect();
            try {
              await prestamo.query('BEGIN');
              await prestamo.query(borrar, [101]);
            } catch (causa) {
              errores.push(causa);
              try { await prestamo.query('ROLLBACK'); } catch (reversion) { errores.push(reversion); }
            } finally {
              prestamo.release();
              await pool.end();
            }
          },
        });
        return { ...real, arrancarParticipante };
      });
      const { ejecutarParticipanteCatalogoPostgres } = await import('../../scripts/testing/caso-piloto-catalogo');
      const solicitud: EntradaParticipante['solicitud'] = {
        destino: inventario.destino, ejecucion: 'piloto-uno', proceso: { pid: 42, inicio: 'uno' }, modo: 'test',
        seleccion: ['tests/integration/catalogo-variedades.integration.test.ts'], capacidades: ['leer'],
      };
      await ejecutarParticipanteCatalogoPostgres({ solicitud, entorno: { NODE_ENV: 'test', DB_NAME: 'origen_test' } }, {
        desconexion: perdida.signal,
        async solicitar(participante) { return { aceptada: true, participante }; },
      }, inventario, 'ficticia', {
        contexto: { destino: inventario.destino, ruta: inventario.ruta,
    ✓ • 112ms

## Reasoning

**Implementing fixture error sanitization**

## Reasoning

**Refining shared credit helper**

## Activity

    $ rg -n 'usuario-exclusivo|proveedor-conexiones-reservadas' tests/vitest/fixtures/pedidos-runner.ts tests/vitest/reserva-preparacion-pedidos.vitest.test.ts tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts tests/pedidos.test.ts
        Get-Content -Encoding utf8 scripts/testing/control-piloto-docker.ts | Select-Object -Skip 75 -First 50
        Get-Content -Encoding utf8 tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts | Select-Object -Skip 645 -First 77
    tests/vitest/reserva-preparacion-pedidos.vitest.test.ts:4:import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    tests/vitest/reserva-preparacion-pedidos.vitest.test.ts:7:vi.mock('../../src/testing/proveedor-conexiones-reservadas', () => ({
    tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts:381:        '../src/testing/proveedor-conexiones-reservadas': 'proveedor',
    tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts:396:      const { fijarProveedorReservado } = exportados.get('proveedor') as typeof import('../../src/testing/proveedor-conexiones-reservadas');
    tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts:555:    ['proveedor', '../../src/testing/proveedor-conexiones-reservadas.ts', ['node:events', './operaciones-reserva', './aislamiento', 'pg']],
    tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts:556:    ['adopcion', '../adopcion-reserva-pedidos.ts', ['../scripts/testing/bootstrap-reserva', '../src/testing/proveedor-conexiones-reservadas']],
    tests/vitest/fixtures/pedidos-runner.ts:158:    sustituir('../../../src/testing/proveedor-conexiones-reservadas', {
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
      const entrada = { solicitud, entorno: process.env };
      const canal = {
        desconexion: perdido.signal,
        async solicitar() {
          return await autorizar('acreditar') ? { aceptada: true as const, participante: solicitud } : { aceptada: false as const };
        },
      };
      const instalacion: Parameters<typeof import('./caso-piloto-catalogo').ejecutarParticipanteCatalogoPostgres>[4] = {
        contexto: {
          ejecucion: solicitud.ejecucion, participante: String(process.pid),
          destino: solicitud.destino, ruta, usuario: 'origen_test_app',
        },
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
      };
      if (coincideSeleccionPiloto(seleccionPedidosDocker, solicitud.seleccion, solicitud.capacidades)) {
        const { ejecutarParticipantePedidosPostgres } = await import('./participante-pedidos');
        expect(s.filas.size).toBe(1);
      }
    );
    
    it('CA-22: conserva error ordinario y error de limpieza en orden', async () => {
      const s = escenario();
      const original = new Error('Error original.');
      const limpieza = new Error('Error de limpieza.');
      s.opciones.errorBaja = limpieza;
    
      const fallo = await ejecutarFixture('barista', async () => {
        throw original;
      }, { uuid }).catch(error => error);
    
      expect(fallo).toBeInstanceOf(AggregateError);
      const errores = (fallo as AggregateError).errors;
    
      expect(errores).toHaveLength(2);
      expect(errores[0]).toBe(original);
      expect(errores[1]).toBe(limpieza);
    });
    
    it('CA-22: sanea errores del driver durante alta y limpieza', async () => {
      const s = escenario();
    
      const errorDriver = Object.assign(
        new Error('SQL y datos sensibles sintéticos'),
        { code: 'XX000', detail: 'secreto-sintetico' }
      );
    
      s.opciones.errorAlta = errorDriver;
      const caso = casoVacio();
    
      const fallo = await ejecutarFixture('barista', caso, { uuid })
        .catch(error => error);
    
      expect(fallo).toBeInstanceOf(AggregateError);
      const errores = (fallo as AggregateError).errors;
    
      expect(errores[0].message).toBe(
        'Falló la operación de alta del usuario de prueba.'
      );
      expect(errores[1].message).toMatch(/propiedad/i);
      expect(JSON.stringify(errores)).not.toContain('secreto-sintetico');
      expect(caso).not.toHaveBeenCalled();
    });
    
    it('CA-22: sanea el error del driver durante la baja', async () => {
      const s = escenario();
    
      const original = new Error('Error original del caso.');
    
      s.opciones.errorBaja = Object.assign(
        new Error('Datos sensibles sintéticos'),
        {
          code: 'XX000',
          detail: 'secreto-sintetico',
        }
      );
    
      const fallo = await ejecutarFixture('barista', async () => {
        throw original;
      }, { uuid }).catch(error => error);
    
      expect(fallo).toBeInstanceOf(AggregateError);
    
      const errores = (fallo as AggregateError).errors;
    
      expect(errores).toHaveLength(2);
      expect(errores[0]).toBe(original);
      expect(errores[1].message).toBe(
        'Falló la operación de limpieza del usuario de prueba.'
      );
      expect(errores[1]).not.toHaveProperty('detail');
      expect(s.filas.size).toBe(1);
    });
    ✓ • 104ms

## Reasoning

**Ajusto la devolución directa**

**Ajusto el resultado confirmado**

## Reasoning

**Designing scoped operation API**

## Assistant

Verifiqué que `9c313a4` contiene el RED revisado. El acceso de la fixture quedará ligado al mismo pool que fija `db.ts`. Voy a reutilizar la ruta de consultas directas del proveedor para acreditar y devolver cada cliente sin dejar préstamos abiertos entre fases.

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\src\testing\proveedor-conexiones-reservadas.ts
    @@ -41,3 +41,20 @@
     
    -let proveedor: Pool | undefined;
    +type PropositoFixtureUsuario = 'preparacion' | 'limpieza';
    +type DestinoFixtureUsuario = { host: string; port: number; database: string; usuario: string };
    +type MotivoRetencion = Parameters<PuertosOperaciones['retenerBarrera']>[0];
    +
    +export interface ConexionFixtureUsuario {
    +  query<Fila extends QueryResultRow>(sql: string, parametros: unknown[]): Promise<QueryResult<Fila>>;
    +}
    +
    +interface AccesoFixtureUsuario {
    +  conConexion(
    +    proposito: PropositoFixtureUsuario,
    +    entorno: DestinoFixtureUsuario,
    +    operar: (cliente: ConexionFixtureUsuario) => Promise<void>,
    +  ): Promise<void>;
    +  retener(motivo: MotivoRetencion): void;
    +}
    +
    +let proveedor: { pool: Pool; fixtureUsuario: AccesoFixtureUsuario } | undefined;
     let rutaFijada = false;
    @@ -46,3 +63,3 @@
       if (rutaFijada || proveedor) throw new Error('El proveedor de conexiones debe instalarse antes de cargar la base de datos.');
    -  proveedor = crearPoolReservado(instalacion);
    +  proveedor = construirProveedorReservado(instalacion);
     }
    @@ -51,3 +68,9 @@
       rutaFijada = true;
    -  return proveedor;
    +  return proveedor?.pool;
    +}
    +
    +export function obtenerAccesoFixtureUsuario(pool: Pool): AccesoFixtureUsuario | undefined {
    +  if (!proveedor) return undefined;
    +  if (!rutaFijada || pool !== proveedor.pool) throw new Error('El pool no corresponde a la reserva de pruebas fijada.');
    +  return proveedor.fixtureUsuario;
     }
    @@ -55,2 +78,6 @@
     export function crearPoolReservado(instalacion: InstalacionProveedorReservado): Pool {
    +  return construirProveedorReservado(instalacion).pool;
    +}
    +
    +function construirProveedorReservado(instalacion: InstalacionProveedorReservado) {
       const { puertos, proposito } = instalacion;
    @@ -67,2 +94,3 @@
       let cerrado = false;
    +  let barreraRetenida = false;
     
    @@ -74,2 +102,7 @@
     
    +  function retenerBarrera(motivo: MotivoRetencion): void {
    +    puertos.retenerBarrera(motivo);
    +    barreraRetenida = true;
    +  }
    +
       const guarda = crearGuardaOperaciones(contexto, {
    @@ -80,3 +113,3 @@
         },
    -    retenerBarrera: motivo => puertos.retenerBarrera(motivo),
    +    retenerBarrera,
         diagnosticar: codigo => puertos.diagnosticar(codigo),
    @@ -88,3 +121,3 @@
     
    -  async function acreditar(): Promise<void> {
    +  async function acreditar(...propositos: PropositoOperacion[]): Promise<void> {
         exigirVigencia();
    @@ -101,7 +134,10 @@
         exigirVigencia();
    -    if (!contexto.capacidades.includes(proposito)) throw new Error('La operación no está autorizada en esta reserva.');
    +    if (propositos.some(operacion => !contexto.capacidades.includes(operacion))) {
    +      throw new Error('La operación no está autorizada en esta reserva.');
    +    }
       }
     
    -  async function adquirir(via: FuenteConexionReservada['via']) {
    -    await acreditar();
    +  async function adquirir(via: FuenteConexionReservada['via'], propositoFixture?: PropositoFixtureUsuario) {
    +    const finalidad = propositoFixture ?? proposito;
    +    await acreditar(finalidad);
         exigirVigencia();
    @@ -130,3 +166,3 @@
               revocar('actividad');
    -          puertos.retenerBarrera('escritura-incierta');
    +          retenerBarrera('escritura-incierta');
             }
    @@ -143,3 +179,3 @@
             try { revocar('actividad'); } catch { /* El proveedor sigue revocado. */ }
    -        try { puertos.retenerBarrera('cierre'); } catch { /* No se permite más trabajo aunque falle el aviso. */ }
    +        try { retenerBarrera('cierre'); } catch { /* No se permite más trabajo aunque falle el aviso. */ }
             throw new Error('No se pudo devolver la conexión reservada.');
    @@ -166,2 +202,3 @@
             if (!envio) throw new Error('No hay una operación reservada activa.');
    +        if (propositoFixture) exigirVigencia();
             return envio(operacion);
    @@ -183,3 +220,3 @@
             try {
    -          if (via !== 'pool-directo') await acreditar();
    +          if (via !== 'pool-directo') await acreditar(finalidad);
               exigirVigencia();
    @@ -196,3 +233,3 @@
               };
    -          const estado = await guarda.ejecutar({ proposito, sql, parametros: valores }, {
    +          const estado = await guarda.ejecutar({ proposito: finalidad, sql, parametros: valores }, {
                 via,
    @@ -229,2 +266,25 @@
     
    +  async function consultaDirecta<Fila extends QueryResultRow>(
    +    sql: string, parametros: readonly unknown[], propositoFixture?: PropositoFixtureUsuario,
    +  ): Promise<QueryResult<Fila>> {
    +    const valores = [...parametros];
    +    const prestado = await adquirir('pool-directo', propositoFixture);
    +    return prestado.query<Fila>(sql, valores);
    +  }
    +
    +  const fixtureUsuario: AccesoFixtureUsuario = {
    +    async conConexion(finalidad, entorno, operar) {
    +      await acreditar('preparacion', 'limpieza');
    +      if (entorno.host !== contexto.ruta.host || entorno.port !== contexto.ruta.puerto ||
    +          entorno.database !== contexto.destino.base || entorno.usuario !== contexto.usuario) {
    +        throw new Error('Destino de pruebas no autorizado.');
    +      }
    +      await operar({ query: (sql, parametros) => consultaDirecta(sql, parametros, finalidad) });
    +      exigirVigencia();
    +    },
    +    retener(motivo) {
    +      if (!barreraRetenida) retenerBarrera(motivo);
    +    },
    +  };
    +
       const fachada = Object.assign(new EventEmitter(), {
    @@ -234,5 +294,3 @@
           }
    -      const valores = [...parametros];
    -      const prestado = await adquirir('pool-directo');
    -      return prestado.query<Fila>(sql, valores);
    +      return consultaDirecta<Fila>(sql, parametros);
         },
    @@ -250,3 +308,3 @@
       // métodos anteriores y el emisor local, sin exponer el cliente ni su transporte.
    -  return fachada as unknown as Pool;
    +  return { pool: fachada as unknown as Pool, fixtureUsuario };
     }

## Reasoning

**Validating retention handling**

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\usuario-exclusivo.ts
    @@ -6,2 +6,3 @@
     import { verificarPrivilegiosTesting } from '../src/testing/aislamiento';
    +import { obtenerAccesoFixtureUsuario, type ConexionFixtureUsuario } from '../src/testing/proveedor-conexiones-reservadas';
     import type { Rol } from '../src/tipos';
    @@ -35,4 +36,5 @@
     // Los errores de PostgreSQL pueden incluir la fila completa en detail.
    -function errorDeFixture(error: unknown, etapa: string): unknown {
    -  return error instanceof Error && ('code' in error || 'detail' in error)
    +function errorDeFixture(error: unknown, etapa: string, reservado: boolean): unknown {
    +  const esErrorDelDriver = (causa: unknown) => causa instanceof Error && ('code' in causa || 'detail' in causa);
    +  return esErrorDelDriver(error) || (reservado && error instanceof Error && esErrorDelDriver(error.cause))
         ? new Error(`Falló la operación de ${etapa} del usuario de prueba.`)
    @@ -74,2 +76,3 @@
       const hash = await bcrypt.hash(password, 12);
    +  const reserva = obtenerAccesoFixtureUsuario(pool);
       const errores: unknown[] = [];
    @@ -77,4 +80,22 @@
       let altaIntentada = false;
    +  let altaSinIdentidad = false;
    +  let motivoLimpieza: 'limpieza-pendiente' | 'propiedad-dudosa' = 'limpieza-pendiente';
    +
    +  async function ejecutarFase(
    +    finalidad: 'preparacion' | 'limpieza', operar: (cliente: ConexionFixtureUsuario) => Promise<void>,
    +  ) {
    +    if (!reserva) return conConexionVerificada(operar);
    +    const entorno = validarEntornoTesting(process.env);
    +    await reserva.conConexion(finalidad, { ...entorno, port: Number(process.env.DB_PORT) }, operar);
    +  }
     
    -  async function crear(cliente: PoolClient) {
    +  function retener(motivo: 'escritura-incierta' | typeof motivoLimpieza) {
    +    try {
    +      reserva?.retener(motivo);
    +    } catch {
    +      errores.push(new Error('No se pudo confirmar la retención de la reserva de pruebas.'));
    +    }
    +  }
    +
    +  async function crear(cliente: ConexionFixtureUsuario) {
         const previa = await cliente.query('SELECT id FROM usuarios WHERE username = $1', [username]);
    @@ -88,3 +109,4 @@
         );
    -    if (alta.rows.length !== 1 || !Number.isSafeInteger(alta.rows[0].id)) {
    +    if (alta.rows.length !== 1 || !Number.isSafeInteger(alta.rows[0]?.id)) {
    +      altaSinIdentidad = true;
           throw new Error('Alta sin identificador inequívoco.');
    @@ -94,5 +116,4 @@
     
    -  async function limpiar(cliente: PoolClient) {
    -    // Si se perdió la respuesta, el hash con sal propia distingue el alta de una
    -    // inserción concurrente. Nunca se recupera por nombre solamente.
    +  async function limpiar(cliente: ConexionFixtureUsuario) {
    +    // En la recuperación histórica el hash con sal propia distingue el alta de una inserción concurrente.
         const { rows } = await cliente.query<Identidad>(
    @@ -102,4 +123,5 @@
         const propia = rows[0];
    -    if (rows.length !== 1 || !Number.isSafeInteger(propia.id) ||
    +    if (rows.length !== 1 || !propia || !Number.isSafeInteger(propia.id) ||
             propia.username !== username || (id !== undefined && propia.id !== id)) {
    +      motivoLimpieza = 'propiedad-dudosa';
           throw new Error('No se pudo confirmar la propiedad del usuario de prueba.');
    @@ -120,9 +142,10 @@
         try {
    -      await conConexionVerificada(crear);
    +      await ejecutarFase('preparacion', crear);
         } catch (error) {
           // Una violación de unicidad confirma que el INSERT no creó una fila.
    -      if (error instanceof Error && 'code' in error && error.code === '23505') {
    +      if (!reserva && error instanceof Error && 'code' in error && error.code === '23505') {
             altaIntentada = false;
           }
    -      errores.push(errorDeFixture(error, 'alta'));
    +      errores.push(errorDeFixture(error, 'alta', reserva !== undefined));
    +      if (altaSinIdentidad) retener('escritura-incierta');
         }
    @@ -132,7 +155,8 @@
       } finally {
    -    if (altaIntentada) {
    +    if (reserva ? id !== undefined : altaIntentada) {
           try {
    -        await conConexionVerificada(limpiar);
    +        await ejecutarFase('limpieza', limpiar);
           } catch (error) {
    -        errores.push(errorDeFixture(error, 'limpieza'));
    +        errores.push(errorDeFixture(error, 'limpieza', reserva !== undefined));
    +        retener(motivoLimpieza);
           }

## Reasoning

**Reviewing motif type**

## Reasoning

**Preparo script de validación aislada.**

## Activity

    file changes: Completed · 2 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\src\testing\proveedor-conexiones-reservadas.ts
    @@ -50,3 +50,3 @@
     interface AccesoFixtureUsuario {
    -  conConexion(
    +  conConsultas(
         proposito: PropositoFixtureUsuario,
    @@ -275,3 +275,3 @@
       const fixtureUsuario: AccesoFixtureUsuario = {
    -    async conConexion(finalidad, entorno, operar) {
    +    async conConsultas(finalidad, entorno, operar) {
           await acreditar('preparacion', 'limpieza');
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\usuario-exclusivo.ts
    @@ -87,4 +87,4 @@
         if (!reserva) return conConexionVerificada(operar);
    -    const entorno = validarEntornoTesting(process.env);
    -    await reserva.conConexion(finalidad, { ...entorno, port: Number(process.env.DB_PORT) }, operar);
    +    const { host, database, usuario } = validarEntornoTesting(process.env);
    +    await reserva.conConsultas(finalidad, { host, database, usuario, port: Number(process.env.DB_PORT) }, operar);
       }

## Activity

    $ git -c core.safecrlf=false diff --check
        $espacios = $LASTEXITCODE
        Write-Output "diff --check: $espacios"
        git diff --stat
        exit $espacios
    diff --check: 0
     src/testing/proveedor-conexiones-reservadas.ts | 90 +++++++++++++++++++++-----
     tests/usuario-exclusivo.ts                     | 52 +++++++++++----
     2 files changed, 112 insertions(+), 30 deletions(-)
    ✓ • 624ms

## Activity

    $ @'
        
        for (const key of Object.keys(process.env)) {
          if (/^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$)/i.test(key)) delete process.env[key];
        }
        process.env.NODE_ENV = 'test';
        const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
        const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
        await import(preload);
        const { startVitest } = await import('vitest/node');
        await startVitest('test', process.argv.slice(2), {
          run: true, watch: false, pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
        }, { envFile: false, server: { ws: false, hmr: false } });
        
        '@ | node --input-type=module - tests/vitest/usuario-exclusivo-reserva.vitest.test.ts tests/vitest/usuario-exclusivo.vitest.test.ts tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts tests/vitest/reserva-proveedor-db.vitest.test.ts tests/vitest/reserva-operaciones.vitest.test.ts tests/vitest/reserva-guardas.vitest.test.ts tests/vitest/reserva-pg-guard.vitest.test.ts tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts tests/vitest/reserva-transporte-postgres.vitest.test.ts
        exit $LASTEXITCODE
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
    
     Test Files  9 passed (9)
          Tests  116 passed (116)
       Start at  01:53:00
       Duration  7.28s (tests 74%, import 17%, setup 4%, transform 2%, worker 2%)
    
        Isolate  9 workers spawned · ~203ms startup each (spawn + environment, per file)
                 at least ~1.62s faster with isolate: false — reuses workers across files instead of one per file
    
    ✓ • 8.69s

## Activity

    $ node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
        $principal = $LASTEXITCODE
        Write-Output "tsconfig.json: $principal"
        node node_modules/typescript/bin/tsc --noEmit -p tsconfig.vitest.json
        $focalizado = $LASTEXITCODE
        Write-Output "tsconfig.vitest.json: $focalizado"
        exit ($principal -bor $focalizado)
    tsconfig.json: 0
    tsconfig.vitest.json: 0
    ✓ • 13.14s

## Reasoning

**Conservo la validación actual**

## Activity

    $ git diff -- src/testing/proveedor-conexiones-reservadas.ts tests/usuario-exclusivo.ts
        rg -n '^it\b' tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts tests/vitest/reserva-transporte-postgres.vitest.test.ts
        rg -n 'obtenerAccesoFixtureUsuario|const fixtureUsuario|function errorDeFixture|async function ejecutarFase|reserva \? id' src/testing/proveedor-conexiones-reservadas.ts tests/usuario-exclusivo.ts
    diff --git a/src/testing/proveedor-conexiones-reservadas.ts b/src/testing/proveedor-conexiones-reservadas.ts
    index 0cd272d..15c659a 100644
    --- a/src/testing/proveedor-conexiones-reservadas.ts
    +++ b/src/testing/proveedor-conexiones-reservadas.ts
    @@ -39,20 +39,47 @@ export interface InstalacionProveedorReservado {
       adquirir(): Promise<ClienteProveedorReservado>;
     }
    
    -let proveedor: Pool | undefined;
    +type PropositoFixtureUsuario = 'preparacion' | 'limpieza';
    +type DestinoFixtureUsuario = { host: string; port: number; database: string; usuario: string };
    +type MotivoRetencion = Parameters<PuertosOperaciones['retenerBarrera']>[0];
    +
    +export interface ConexionFixtureUsuario {
    +  query<Fila extends QueryResultRow>(sql: string, parametros: unknown[]): Promise<QueryResult<Fila>>;
    +}
    +
    +interface AccesoFixtureUsuario {
    +  conConsultas(
    +    proposito: PropositoFixtureUsuario,
    +    entorno: DestinoFixtureUsuario,
    +    operar: (cliente: ConexionFixtureUsuario) => Promise<void>,
    +  ): Promise<void>;
    +  retener(motivo: MotivoRetencion): void;
    +}
    +
    +let proveedor: { pool: Pool; fixtureUsuario: AccesoFixtureUsuario } | undefined;
     let rutaFijada = false;
    
     export function instalarProveedorReservado(instalacion: InstalacionProveedorReservado): void {
       if (rutaFijada || proveedor) throw new Error('El proveedor de conexiones debe instalarse antes de cargar la base de datos.');
    -  proveedor = crearPoolReservado(instalacion);
    +  proveedor = construirProveedorReservado(instalacion);
     }
    
     export function fijarProveedorReservado(): Pool | undefined {
       rutaFijada = true;
    -  return proveedor;
    +  return proveedor?.pool;
    +}
    +
    +export function obtenerAccesoFixtureUsuario(pool: Pool): AccesoFixtureUsuario | undefined {
    +  if (!proveedor) return undefined;
    +  if (!rutaFijada || pool !== proveedor.pool) throw new Error('El pool no corresponde a la reserva de pruebas fijada.');
    +  return proveedor.fixtureUsuario;
     }
    
     export function crearPoolReservado(instalacion: InstalacionProveedorReservado): Pool {
    +  return construirProveedorReservado(instalacion).pool;
    +}
    +
    +function construirProveedorReservado(instalacion: InstalacionProveedorReservado) {
       const { puertos, proposito } = instalacion;
       const contexto: ContextoOperaciones = Object.freeze({
         ...instalacion.contexto,
    @@ -65,6 +92,7 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
       const perdida = AbortSignal.any([sesion.perdida, revocacion.signal]);
       const prestamos = new Set<{ cerrar(): Promise<void> }>();
       let cerrado = false;
    +  let barreraRetenida = false;
    
       function revocar(motivo: MotivoPerdida | 'conexion-incompatible'): void {
         if (revocacion.signal.aborted) return;
    @@ -72,13 +100,18 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
         sesion.invalidar(motivo);
       }
    
    +  function retenerBarrera(motivo: MotivoRetencion): void {
    +    puertos.retenerBarrera(motivo);
    +    barreraRetenida = true;
    +  }
    +
       const guarda = crearGuardaOperaciones(contexto, {
         sesion: {
           perdida,
           comprobar: solicitud => sesion.comprobar(solicitud),
           invalidar: revocar,
         },
    -    retenerBarrera: motivo => puertos.retenerBarrera(motivo),
    +    retenerBarrera,
         diagnosticar: codigo => puertos.diagnosticar(codigo),
       });
    
    @@ -86,7 +119,7 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
         if (cerrado || perdida.aborted) throw new Error('La reserva de pruebas ya no está vigente.');
       }
    
    -  async function acreditar(): Promise<void> {
    +  async function acreditar(...propositos: PropositoOperacion[]): Promise<void> {
         exigirVigencia();
         let acreditado: boolean;
         try {
    @@ -99,11 +132,14 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
           throw new Error('No se pudo acreditar el participante de pruebas.');
         }
         exigirVigencia();
    -    if (!contexto.capacidades.includes(proposito)) throw new Error('La operación no está autorizada en esta reserva.');
    +    if (propositos.some(operacion => !contexto.capacidades.includes(operacion))) {
    +      throw new Error('La operación no está autorizada en esta reserva.');
    +    }
       }
    
    -  async function adquirir(via: FuenteConexionReservada['via']) {
    -    await acreditar();
    +  async function adquirir(via: FuenteConexionReservada['via'], propositoFixture?: PropositoFixtureUsuario) {
    +    const finalidad = propositoFixture ?? proposito;
    +    await acreditar(finalidad);
         exigirVigencia();
         let efectivo: ClienteProveedorReservado;
         try {
    @@ -128,7 +164,7 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
           if (requiereReversion) {
             try {
               revocar('actividad');
    -          puertos.retenerBarrera('escritura-incierta');
    +          retenerBarrera('escritura-incierta');
             }
             finally { efectivo.liberar(true); }
             return;
    @@ -141,7 +177,7 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
             liberarUnaVez(false);
           } catch {
             try { revocar('actividad'); } catch { /* El proveedor sigue revocado. */ }
    -        try { puertos.retenerBarrera('cierre'); } catch { /* No se permite más trabajo aunque falle el aviso. */ }
    +        try { retenerBarrera('cierre'); } catch { /* No se permite más trabajo aunque falle el aviso. */ }
             throw new Error('No se pudo devolver la conexión reservada.');
           }
         }
    @@ -164,6 +200,7 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
           query: (sql, parametros) => efectivo.consultarCatalogo(sql, parametros),
           async enviar(operacion) {
             if (!envio) throw new Error('No hay una operación reservada activa.');
    +        if (propositoFixture) exigirVigencia();
             return envio(operacion);
           },
           async devolver(descartar) {
    @@ -181,7 +218,7 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
             if (liberada || cierreSolicitado) throw new Error('La conexión reservada ya fue devuelta.');
             activa = true;
             try {
    -          if (via !== 'pool-directo') await acreditar();
    +          if (via !== 'pool-directo') await acreditar(finalidad);
               exigirVigencia();
               let resultado: QueryResult<Fila> | undefined;
               let causa: unknown;
    @@ -194,7 +231,7 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
                   throw error;
                 }
               };
    -          const estado = await guarda.ejecutar({ proposito, sql, parametros: valores }, {
    +          const estado = await guarda.ejecutar({ proposito: finalidad, sql, parametros: valores }, {
                 via,
                 async adquirir() { return adaptado; },
               });
    @@ -227,14 +264,35 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
         return Object.freeze({ query, release: solicitarLiberacion });
       }
    
    +  async function consultaDirecta<Fila extends QueryResultRow>(
    +    sql: string, parametros: readonly unknown[], propositoFixture?: PropositoFixtureUsuario,
    +  ): Promise<QueryResult<Fila>> {
    +    const valores = [...parametros];
    +    const prestado = await adquirir('pool-directo', propositoFixture);
    +    return prestado.query<Fila>(sql, valores);
    +  }
    +
    +  const fixtureUsuario: AccesoFixtureUsuario = {
    +    async conConsultas(finalidad, entorno, operar) {
    +      await acreditar('preparacion', 'limpieza');
    +      if (entorno.host !== contexto.ruta.host || entorno.port !== contexto.ruta.puerto ||
    +          entorno.database !== contexto.destino.base || entorno.usuario !== contexto.usuario) {
    +        throw new Error('Destino de pruebas no autorizado.');
    +      }
    +      await operar({ query: (sql, parametros) => consultaDirecta(sql, parametros, finalidad) });
    +      exigirVigencia();
    +    },
    +    retener(motivo) {
    +      if (!barreraRetenida) retenerBarrera(motivo);
    +    },
    +  };
    +
       const fachada = Object.assign(new EventEmitter(), {
         async query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []): Promise<QueryResult<Fila>> {
           if (typeof sql !== 'string' || !Array.isArray(parametros) || arguments.length > 2) {
             throw new Error('La conexión reservada requiere SQL y parámetros mediante promesas.');
           }
    -      const valores = [...parametros];
    -      const prestado = await adquirir('pool-directo');
    -      return prestado.query<Fila>(sql, valores);
    +      return consultaDirecta<Fila>(sql, parametros);
         },
         async connect() {
           if (arguments.length !== 0) throw new Error('La conexión reservada requiere préstamos mediante promesas.');
    @@ -248,5 +306,5 @@ export function crearPoolReservado(instalacion: InstalacionProveedorReservado):
    
       // db.ts conserva el tipo histórico de pg. La fachada reservada solo ofrece los
       // métodos anteriores y el emisor local, sin exponer el cliente ni su transporte.
    -  return fachada as unknown as Pool;
    +  return { pool: fachada as unknown as Pool, fixtureUsuario };
     }
    diff --git a/tests/usuario-exclusivo.ts b/tests/usuario-exclusivo.ts
    index 509634b..4e2b680 100644
    --- a/tests/usuario-exclusivo.ts
    +++ b/tests/usuario-exclusivo.ts
    @@ -4,6 +4,7 @@ import type { PoolClient, PoolConfig } from 'pg';
     import { pool } from '../src/db';
     import { validarEntornoTesting } from '../src/testing/arranque';
     import { verificarPrivilegiosTesting } from '../src/testing/aislamiento';
    +import { obtenerAccesoFixtureUsuario, type ConexionFixtureUsuario } from '../src/testing/proveedor-conexiones-reservadas';
     import type { Rol } from '../src/tipos';
    
     type Identidad = { id: number; username: string };
    @@ -33,8 +34,9 @@ async function conConexionVerificada(operacion: (cliente: PoolClient) => Promise
     }
    
     // Los errores de PostgreSQL pueden incluir la fila completa en detail.
    -function errorDeFixture(error: unknown, etapa: string): unknown {
    -  return error instanceof Error && ('code' in error || 'detail' in error)
    +function errorDeFixture(error: unknown, etapa: string, reservado: boolean): unknown {
    +  const esErrorDelDriver = (causa: unknown) => causa instanceof Error && ('code' in causa || 'detail' in causa);
    +  return esErrorDelDriver(error) || (reservado && error instanceof Error && esErrorDelDriver(error.cause))
         ? new Error(`Falló la operación de ${etapa} del usuario de prueba.`)
         : error;
     }
    @@ -72,11 +74,30 @@ export async function conUsuarioExclusivo(
       }
       const password = randomBytes(24).toString('base64url');
       const hash = await bcrypt.hash(password, 12);
    +  const reserva = obtenerAccesoFixtureUsuario(pool);
       const errores: unknown[] = [];
       let id: number | undefined;
       let altaIntentada = false;
    +  let altaSinIdentidad = false;
    +  let motivoLimpieza: 'limpieza-pendiente' | 'propiedad-dudosa' = 'limpieza-pendiente';
    
    -  async function crear(cliente: PoolClient) {
    +  async function ejecutarFase(
    +    finalidad: 'preparacion' | 'limpieza', operar: (cliente: ConexionFixtureUsuario) => Promise<void>,
    +  ) {
    +    if (!reserva) return conConexionVerificada(operar);
    +    const { host, database, usuario } = validarEntornoTesting(process.env);
    +    await reserva.conConsultas(finalidad, { host, database, usuario, port: Number(process.env.DB_PORT) }, operar);
    +  }
    +
    +  function retener(motivo: 'escritura-incierta' | typeof motivoLimpieza) {
    +    try {
    +      reserva?.retener(motivo);
    +    } catch {
    +      errores.push(new Error('No se pudo confirmar la retención de la reserva de pruebas.'));
    +    }
    +  }
    +
    +  async function crear(cliente: ConexionFixtureUsuario) {
         const previa = await cliente.query('SELECT id FROM usuarios WHERE username = $1', [username]);
         if (previa.rows.length) throw new Error('Nombre de prueba ocupado.');
    
    @@ -86,22 +107,23 @@ export async function conUsuarioExclusivo(
            VALUES ($1, $2, $3, $4) RETURNING id`,
           [username, hash, rol, 'Usuario de prueba']
         );
    -    if (alta.rows.length !== 1 || !Number.isSafeInteger(alta.rows[0].id)) {
    +    if (alta.rows.length !== 1 || !Number.isSafeInteger(alta.rows[0]?.id)) {
    +      altaSinIdentidad = true;
           throw new Error('Alta sin identificador inequívoco.');
         }
         id = alta.rows[0].id;
       }
    
    -  async function limpiar(cliente: PoolClient) {
    -    // Si se perdió la respuesta, el hash con sal propia distingue el alta de una
    -    // inserción concurrente. Nunca se recupera por nombre solamente.
    +  async function limpiar(cliente: ConexionFixtureUsuario) {
    +    // En la recuperación histórica el hash con sal propia distingue el alta de una inserción concurrente.
         const { rows } = await cliente.query<Identidad>(
           'SELECT id, username FROM usuarios WHERE username = $1 AND password = $2',
           [username, hash]
         );
         const propia = rows[0];
    -    if (rows.length !== 1 || !Number.isSafeInteger(propia.id) ||
    +    if (rows.length !== 1 || !propia || !Number.isSafeInteger(propia.id) ||
             propia.username !== username || (id !== undefined && propia.id !== id)) {
    +      motivoLimpieza = 'propiedad-dudosa';
           throw new Error('No se pudo confirmar la propiedad del usuario de prueba.');
         }
         const baja = await cliente.query(
    @@ -118,23 +140,25 @@ export async function conUsuarioExclusivo(
    
       try {
         try {
    -      await conConexionVerificada(crear);
    +      await ejecutarFase('preparacion', crear);
         } catch (error) {
           // Una violación de unicidad confirma que el INSERT no creó una fila.
    -      if (error instanceof Error && 'code' in error && error.code === '23505') {
    +      if (!reserva && error instanceof Error && 'code' in error && error.code === '23505') {
             altaIntentada = false;
           }
    -      errores.push(errorDeFixture(error, 'alta'));
    +      errores.push(errorDeFixture(error, 'alta', reserva !== undefined));
    +      if (altaSinIdentidad) retener('escritura-incierta');
         }
         if (id !== undefined && !errores.length) await caso({ id, username, password });
       } catch (error) {
         errores.push(error);
       } finally {
    -    if (altaIntentada) {
    +    if (reserva ? id !== undefined : altaIntentada) {
           try {
    -        await conConexionVerificada(limpiar);
    +        await ejecutarFase('limpieza', limpiar);
           } catch (error) {
    -        errores.push(errorDeFixture(error, 'limpieza'));
    +        errores.push(errorDeFixture(error, 'limpieza', reserva !== undefined));
    +        retener(motivoLimpieza);
           }
         }
       }
    tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts:101:it('CA-9/CA-AD-2: un rechazo SQL confirmado permite ROLLBACK acreditado en el mismo cliente', async () => {
    tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts:112:it.each([
    tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts:123:it('CA-9/CA-AD-3: preserva el error original de un envío incierto como causa', async () => {
    tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts:128:it('CA-9/CA-AD-3: conserva por separado el rechazo confirmado y el fallo incierto de ROLLBACK', async () => {
    tests/vitest/reserva-transporte-postgres.vitest.test.ts:25:it.each([
    tests/usuario-exclusivo.ts:7:import { obtenerAccesoFixtureUsuario, type ConexionFixtureUsuario } from '../src/testing/proveedor-conexiones-reservadas';
    tests/usuario-exclusivo.ts:37:function errorDeFixture(error: unknown, etapa: string, reservado: boolean): unknown {
    tests/usuario-exclusivo.ts:77:  const reserva = obtenerAccesoFixtureUsuario(pool);
    tests/usuario-exclusivo.ts:84:  async function ejecutarFase(
    tests/usuario-exclusivo.ts:156:    if (reserva ? id !== undefined : altaIntentada) {
    src/testing/proveedor-conexiones-reservadas.ts:72:export function obtenerAccesoFixtureUsuario(pool: Pool): AccesoFixtureUsuario | undefined {
    src/testing/proveedor-conexiones-reservadas.ts:275:  const fixtureUsuario: AccesoFixtureUsuario = {
    ✓ • 69ms

## Reasoning

**Preparing edge-case probe**

**Checking cleanup retention**

## Assistant

Pasaron las 116 pruebas focalizadas. Incluyen las 9 de CA-AM-3, las 99 históricas y 8 de reversión y transporte con puertos simulados, porque esos recorridos comparten el proveedor. Los dos chequeos de tipos también pasaron. Estoy verificando el diff final y que el commit RED siga intacto.

## Activity

    $ git rev-parse --short HEAD
        git diff --name-only
        git diff --quiet HEAD -- tests/vitest openspec src/db.ts src/testing/operaciones-reserva.ts package.json vitest.config.ts
        $alcance = $LASTEXITCODE
        Write-Output "Áreas fuera del alcance: $alcance"
        git diff --check
        $espacios = $LASTEXITCODE
        Write-Output "git diff --check: $espacios"
        exit ($alcance -bor $espacios)
    9c313a4
    src/testing/proveedor-conexiones-reservadas.ts
    tests/usuario-exclusivo.ts
    Áreas fuera del alcance: 0
    git diff --check: 0
    ✓ • 210ms

## Activity

    $ $env:OPENSPEC_TELEMETRY='0'
        $env:DO_NOT_TRACK='1'
        $resultado = openspec.cmd instructions apply --change adopcion-reserva-migracion-funcional-tp4 --json
        $codigo = $LASTEXITCODE
        $resultado | ConvertFrom-Json | Select-Object changeName,state,progress | ConvertTo-Json -Depth 4
        exit $codigo
    {
        "changeName":  "adopcion-reserva-migracion-funcional-tp4",
        "state":  "ready",
        "progress":  {
                         "total":  24,
                         "complete":  0,
                         "remaining":  24
                     }
    }
    ✓ • 582ms

## Assistant

**GREEN confirmado para usuarios exclusivos de CA-AM-3.** Pasaron **116 pruebas y fallaron 0**. Verifiqué el commit RED `9c313a4` antes de editar. Sigue siendo `HEAD`.

- El proveedor expone `obtenerAccesoFixtureUsuario(pool)`, ligado por identidad al pool fijado por `db.ts`. El recorrido histórico solo se elige cuando no hay una instalación reservada. Con una instalación presente, un pool incompatible o una reserva inválida, revocada o cerrada producen un rechazo. [proveedor-conexiones-reservadas.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/src/testing/proveedor-conexiones-reservadas.ts:72>)
- La fixture conserva `conUsuarioExclusivo(rol, caso, opciones?)`, el UUID externo exacto, la generación aleatoria, el hash y la verificación de residuos. Antes del alta valida el entorno, el destino, la acreditación y ambas capacidades. Cada consulta usa `preparacion` o `limpieza` según su fase y pasa por la guarda del cliente efectivo. La ruta directa del proveedor devuelve o descarta cada conexión. [usuario-exclusivo.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/tests/usuario-exclusivo.ts:84>)
- La baja exige propiedad por ID, username y hash. Ante propiedad dudosa, pérdida de vigencia o escritura incierta, la fixture usa la retención existente. Un alta reservada sin confirmación queda fuera de la recuperación histórica. Si fallan el caso y la limpieza, el `AggregateError` conserva ambos en ese orden y los errores del driver se sanean por etapa, incluso cuando llegan como causa del proveedor. [usuario-exclusivo.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/tests/usuario-exclusivo.ts:117>)

| Comando | Salida | Resultado |
|---|---:|---|
| `node --input-type=module` con `startVitest` y selección explícita | `0` | 9 de CA-AM-3, 99 históricas y 8 adicionales de reversión y transporte del proveedor. **116 aprobadas, 0 fallidas** |
| `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` | `0` | Tipos correctos |
| `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.vitest.json` | `0` | Tipos correctos |
| `git diff --check` | `0` | Diff limpio |
| `openspec instructions apply --change adopcion-reserva-migracion-funcional-tp4 --json` | `0` | Estado `ready`, 0 de 24 tareas marcadas |

La validación usó `envFile: false`, entorno saneado, bloqueo de red y guarda de PostgreSQL. La evidencia es aislada y cubre únicamente usuarios exclusivos. Queda pendiente la revisión humana del GREEN antes del commit.

## User

La revisión humana del GREEN es favorable salvo
una observación puntual sobre conConsultas().

Comprueba si el objeto ConexionFixtureUsuario entregado
al callback puede conservarse y utilizarse después de
finalizar la fase autorizada.

Revisa si las guardas existentes impiden efectivamente
ese uso posterior.

Si ya está impedido, identifica el mecanismo concreto
y no modifiques código ni repitas pruebas.

Si no está impedido, informa la incompatibilidad y
propón la corrección mínima y su regresión focalizada.

No implementes cambios todavía.

No amplíes el alcance, no rediseñes el proveedor,
no ejecutes baterías generales y no hagas commits.

Limita la revisión exclusivamente a esta observación.

## Assistant

Voy a seguir el objeto que `conConsultas()` entrega al callback y revisar qué guardas se ejecutan si alguien lo conserva después de la fase.

## Activity

    $ rg -n -C 7 'fixtureUsuario|consultaDirecta|exigirVigencia|function adquirir|async enviar|solicitarLiberacion' src/testing/proveedor-conexiones-reservadas.ts
        rg -n -C 4 'conConsultas|ejecutarFase' tests/usuario-exclusivo.ts
    52-    proposito: PropositoFixtureUsuario,
    53-    entorno: DestinoFixtureUsuario,
    54-    operar: (cliente: ConexionFixtureUsuario) => Promise<void>,
    55-  ): Promise<void>;
    56-  retener(motivo: MotivoRetencion): void;
    57-}
    58-
    59:let proveedor: { pool: Pool; fixtureUsuario: AccesoFixtureUsuario } | undefined;
    60-let rutaFijada = false;
    61-
    62-export function instalarProveedorReservado(instalacion: InstalacionProveedorReservado): void {
    63-  if (rutaFijada || proveedor) throw new Error('El proveedor de conexiones debe instalarse antes de cargar la base de datos.');
    64-  proveedor = construirProveedorReservado(instalacion);
    65-}
    66-
    --
    68-  rutaFijada = true;
    69-  return proveedor?.pool;
    70-}
    71-
    72-export function obtenerAccesoFixtureUsuario(pool: Pool): AccesoFixtureUsuario | undefined {
    73-  if (!proveedor) return undefined;
    74-  if (!rutaFijada || pool !== proveedor.pool) throw new Error('El pool no corresponde a la reserva de pruebas fijada.');
    75:  return proveedor.fixtureUsuario;
    76-}
    77-
    78-export function crearPoolReservado(instalacion: InstalacionProveedorReservado): Pool {
    79-  return construirProveedorReservado(instalacion).pool;
    80-}
    81-
    82-function construirProveedorReservado(instalacion: InstalacionProveedorReservado) {
    --
    111-      comprobar: solicitud => sesion.comprobar(solicitud),
    112-      invalidar: revocar,
    113-    },
    114-    retenerBarrera,
    115-    diagnosticar: codigo => puertos.diagnosticar(codigo),
    116-  });
    117-
    118:  function exigirVigencia(): void {
    119-    if (cerrado || perdida.aborted) throw new Error('La reserva de pruebas ya no está vigente.');
    120-  }
    121-
    122-  async function acreditar(...propositos: PropositoOperacion[]): Promise<void> {
    123:    exigirVigencia();
    124-    let acreditado: boolean;
    125-    try {
    126-      acreditado = await instalacion.acreditarParticipante(contexto);
    127-    } catch {
    128-      acreditado = false;
    129-    }
    130-    if (acreditado !== true) {
    131-      try { revocar('canal'); } catch { /* La revocación local ya está registrada. */ }
    132-      throw new Error('No se pudo acreditar el participante de pruebas.');
    133-    }
    134:    exigirVigencia();
    135-    if (propositos.some(operacion => !contexto.capacidades.includes(operacion))) {
    136-      throw new Error('La operación no está autorizada en esta reserva.');
    137-    }
    138-  }
    139-
    140:  async function adquirir(via: FuenteConexionReservada['via'], propositoFixture?: PropositoFixtureUsuario) {
    141-    const finalidad = propositoFixture ?? proposito;
    142-    await acreditar(finalidad);
    143:    exigirVigencia();
    144-    let efectivo: ClienteProveedorReservado;
    145-    try {
    146-      efectivo = await instalacion.adquirir();
    147-    } catch {
    148-      try { revocar('conexion-incompatible'); } catch { /* El proveedor sigue revocado. */ }
    149-      throw new Error('No se pudo adquirir una conexión reservada.');
    150-    }
    --
    178-      } catch {
    179-        try { revocar('actividad'); } catch { /* El proveedor sigue revocado. */ }
    180-        try { retenerBarrera('cierre'); } catch { /* No se permite más trabajo aunque falle el aviso. */ }
    181-        throw new Error('No se pudo devolver la conexión reservada.');
    182-      }
    183-    }
    184-
    185:    function solicitarLiberacion(error?: boolean | Error): void {
    186-      cierreSolicitado = true;
    187-      descartarAlCerrar ||= !!error;
    188-      if (!activa) liberarDesdeFachada();
    189-    }
    190-
    191-    const control = {
    192-      async cerrar() {
    193:        solicitarLiberacion(true);
    194-        await turno;
    195-      },
    196-    };
    197-
    198-    const adaptado: ConexionReservada = {
    199-      identificar: () => efectivo.identificar(),
    200-      query: (sql, parametros) => efectivo.consultarCatalogo(sql, parametros),
    201:      async enviar(operacion) {
    202-        if (!envio) throw new Error('No hay una operación reservada activa.');
    203:        if (propositoFixture) exigirVigencia();
    204-        return envio(operacion);
    205-      },
    206-      async devolver(descartar) {
    207-        if (descartar || via === 'pool-directo' || cierreSolicitado) liberarUnaVez(descartar);
    208-      },
    209-    };
    210-
    --
    215-      const valores = [...parametros];
    216-      // No se entrelaza el catálogo de una consulta con el envío de otra del mismo préstamo.
    217-      const pendiente = turno.then(async () => {
    218-        if (liberada || cierreSolicitado) throw new Error('La conexión reservada ya fue devuelta.');
    219-        activa = true;
    220-        try {
    221-          if (via !== 'pool-directo') await acreditar(finalidad);
    222:          exigirVigencia();
    223-          let resultado: QueryResult<Fila> | undefined;
    224-          let causa: unknown;
    225-          envio = async operacion => {
    226-            try { resultado = await efectivo.query<Fila>(operacion.sql, operacion.parametros); }
    227-            catch (error) {
    228-              causa = error;
    229-              const rechazo = rechazoConfirmado(error);
    --
    254-      });
    255-      turno = pendiente.then(() => undefined, () => undefined);
    256-      return pendiente;
    257-    }
    258-
    259-    prestamos.add(control);
    260-    if (cerrado || perdida.aborted) {
    261:      solicitarLiberacion(true);
    262:      exigirVigencia();
    263-    }
    264:    return Object.freeze({ query, release: solicitarLiberacion });
    265-  }
    266-
    267:  async function consultaDirecta<Fila extends QueryResultRow>(
    268-    sql: string, parametros: readonly unknown[], propositoFixture?: PropositoFixtureUsuario,
    269-  ): Promise<QueryResult<Fila>> {
    270-    const valores = [...parametros];
    271-    const prestado = await adquirir('pool-directo', propositoFixture);
    272-    return prestado.query<Fila>(sql, valores);
    273-  }
    274-
    275:  const fixtureUsuario: AccesoFixtureUsuario = {
    276-    async conConsultas(finalidad, entorno, operar) {
    277-      await acreditar('preparacion', 'limpieza');
    278-      if (entorno.host !== contexto.ruta.host || entorno.port !== contexto.ruta.puerto ||
    279-          entorno.database !== contexto.destino.base || entorno.usuario !== contexto.usuario) {
    280-        throw new Error('Destino de pruebas no autorizado.');
    281-      }
    282:      await operar({ query: (sql, parametros) => consultaDirecta(sql, parametros, finalidad) });
    283:      exigirVigencia();
    284-    },
    285-    retener(motivo) {
    286-      if (!barreraRetenida) retenerBarrera(motivo);
    287-    },
    288-  };
    289-
    290-  const fachada = Object.assign(new EventEmitter(), {
    291-    async query<Fila extends QueryResultRow>(sql: string, parametros: readonly unknown[] = []): Promise<QueryResult<Fila>> {
    292-      if (typeof sql !== 'string' || !Array.isArray(parametros) || arguments.length > 2) {
    293-        throw new Error('La conexión reservada requiere SQL y parámetros mediante promesas.');
    294-      }
    295:      return consultaDirecta<Fila>(sql, parametros);
    296-    },
    297-    async connect() {
    298-      if (arguments.length !== 0) throw new Error('La conexión reservada requiere préstamos mediante promesas.');
    299-      return adquirir('prestamo');
    300-    },
    301-    async end() {
    302-      cerrado = true;
    303-      await Promise.all([...prestamos].map(prestamo => prestamo.cerrar()));
    304-    },
    305-  });
    306-
    307-  // db.ts conserva el tipo histórico de pg. La fachada reservada solo ofrece los
    308-  // métodos anteriores y el emisor local, sin exponer el cliente ni su transporte.
    309:  return { pool: fachada as unknown as Pool, fixtureUsuario };
    310-}
    80-  let altaIntentada = false;
    81-  let altaSinIdentidad = false;
    82-  let motivoLimpieza: 'limpieza-pendiente' | 'propiedad-dudosa' = 'limpieza-pendiente';
    83-
    84:  async function ejecutarFase(
    85-    finalidad: 'preparacion' | 'limpieza', operar: (cliente: ConexionFixtureUsuario) => Promise<void>,
    86-  ) {
    87-    if (!reserva) return conConexionVerificada(operar);
    88-    const { host, database, usuario } = validarEntornoTesting(process.env);
    89:    await reserva.conConsultas(finalidad, { host, database, usuario, port: Number(process.env.DB_PORT) }, operar);
    90-  }
    91-
    92-  function retener(motivo: 'escritura-incierta' | typeof motivoLimpieza) {
    93-    try {
    --
    139-  }
    140-
    141-  try {
    142-    try {
    143:      await ejecutarFase('preparacion', crear);
    144-    } catch (error) {
    145-      // Una violación de unicidad confirma que el INSERT no creó una fila.
    146-      if (!reserva && error instanceof Error && 'code' in error && error.code === '23505') {
    147-        altaIntentada = false;
    --
    154-    errores.push(error);
    155-  } finally {
    156-    if (reserva ? id !== undefined : altaIntentada) {
    157-      try {
    158:        await ejecutarFase('limpieza', limpiar);
    159-      } catch (error) {
    160-        errores.push(errorDeFixture(error, 'limpieza', reserva !== undefined));
    161-        retener(motivoLimpieza);
    162-      }
    ✓ • 50ms

## Activity

    $ rg -n -C 2 'sesion\.comprobar|esperarEnvio|function vigente|async function ejecutar' src/testing/operaciones-reserva.ts
        rg -n '^it\b|acreditarParticipante|async comprobar' tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        git status --short -- src/testing/proveedor-conexiones-reservadas.ts tests/usuario-exclusivo.ts tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
    121-  { readonly confirmado: false; readonly error?: unknown };
    122-
    123:async function esperarEnvio(
    124-  cliente: ConexionReservada, operacion: OperacionReservada, perdida: AbortSignal,
    125-): Promise<ResultadoEnvio> {
    --
    176-  }
    177-
    178:  function vigente(envioIncierto = false): boolean {
    179-    if (perdida.aborted && !perdidaObservada) {
    180-      perdidaObservada = true;
    --
    214-  }
    215-
    216:  async function ejecutar(solicitada: OperacionReservada, fuente: FuenteConexionReservada): Promise<ResultadoOperacion> {
    217-    if (!vigente()) return rechazoReserva;
    218-    const operacion = Object.freeze({ ...solicitada, parametros: Object.freeze([...solicitada.parametros]) });
    --
    253-      if (!vigente()) return rechazoReserva;
    254-      try {
    255:        const autorizacion = await sesion.comprobar({ contexto, cliente, proposito: operacion.proposito });
    256-        if (!vigente()) return rechazoReserva;
    257-        if (autorizacion === 'no-registrado') return { estado: 'rechazada', motivo: 'no-registrado' };
    --
    265-      }
    266-
    267:      const envio = await esperarEnvio(cliente, operacion, perdida);
    268-      if (envio.confirmado && envio.rechazo && !reversion && fuente.via === 'prestamo' &&
    269-          operacion.proposito === 'limpieza' && !perdida.aborted && vigente()) {
    73:  const acreditarParticipante = vi.fn(async (solicitado: ContextoOperaciones) =>
    83:    contexto, proposito: 'peticion', acreditarParticipante,
    87:        async comprobar({ contexto: solicitado, cliente, proposito }) {
    90:          if (efectivo === undefined || !await acreditarParticipante(solicitado)) return 'no-registrado';
    153:    conUsuarioExclusivo, filas, anterior, envios, identificar, acreditarParticipante, retenerBarrera, liberaciones,
    159:it('CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas', async () => {
    195:it.each([
    208:  if ('otraAcreditacion' in opciones) expect(reserva.acreditarParticipante).toHaveBeenCalled();
    214:it('CA-AM-3: perder la reserva después del alta impide la baja y retiene la barrera', async () => {
    226:it('CA-AM-3: un hash distinto conserva la fila y retiene la barrera sin enviar la baja', async () => {
    239:it('CA-AM-3: un alta enviada sin respuesta retiene la barrera sin recuperar por el camino histórico', async () => {
    254:it('CA-AM-3: conserva el error del caso y el de una baja incierta', async () => {
     M src/testing/proveedor-conexiones-reservadas.ts
     M tests/usuario-exclusivo.ts
    ✓ • 90ms

## Assistant

**Sí. `ConexionFixtureUsuario` puede conservarse y reutilizarse después de que termine `conConsultas()`.** Su método `query` captura el propósito de la fase y llama a `consultaDirecta`, que adquiere un cliente nuevo en cada invocación. La comprobación al salir del callback verifica la vigencia de la reserva, pero no invalida el objeto entregado. [proveedor-conexiones-reservadas.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/src/testing/proveedor-conexiones-reservadas.ts:267>)

Las guardas verifican la reserva, el propósito y el cliente efectivo. Si esas comprobaciones siguen pasando, una invocación posterior puede despachar SQL. La devolución del cliente anterior tampoco lo impide, porque la siguiente consulta adquiere otro. [operaciones-reserva.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/src/testing/operaciones-reserva.ts:216>)

**Corrección mínima propuesta.** Mantener un indicador de fase activa por invocación de `conConsultas()`, desactivarlo en un `finally` al salir del callback y hacer que `query` rechace si la fase terminó, antes de llamar a `consultaDirecta`.

**Regresión focalizada.** Con el proveedor real y puertos simulados, ejecutar una consulta dentro de la fase y guardar el objeto. Con la reserva todavía vigente, intentar usarlo tras la salida del callback, tanto normal como por error. Comprobar que rechaza y que los contadores de adquisición y despacho no aumentan.

La revisión fue estática. No modifiqué código ni ejecuté pruebas.

## User

Se aprueba la corrección mínima propuesta en la
revisión del acceso ConexionFixtureUsuario.

Avanza exclusivamente con el RED focalizado.

Implementa dos regresiones utilizando el proveedor
real y puertos simulados:

1. Conservar ConexionFixtureUsuario después de una
   salida normal del callback de conConsultas().

2. Conservar ConexionFixtureUsuario después de una
   salida por error del callback de conConsultas().

En ambos casos:

- Ejecutar una consulta válida dentro de la fase.
- Mantener vigente la reserva.
- Intentar reutilizar el acceso después de finalizar
  el callback.
- Exigir que el acceso sea rechazado.
- Comprobar que no aumenten los contadores de
  adquisición ni despacho.
- Preservar el error original del callback cuando
  corresponda.

Reutiliza las pruebas y mecanismos existentes.
No crees infraestructura adicional.

No modifiques todavía la implementación del proveedor
ni de la fixture.

Ejecuta únicamente las regresiones focalizadas con
las garantías de aislamiento anteriores.

No repitas las 116 pruebas en esta fase.
No ejecutes PostgreSQL, Docker ni red real.
No hagas commits ni marques tareas OpenSpec.

Informa los archivos modificados, comandos, códigos
de salida y resultados exactos.

Detente antes de GREEN para revisión humana.

## Assistant

Voy a agregar los dos casos al archivo de regresiones de usuarios reservados, reutilizando el proveedor real y los puertos simulados. Ejecutaré únicamente esos casos.

## Activity

    $ rg -n 'conConsultas|obtenerAccesoFixtureUsuario' src/testing/proveedor-conexiones-reservadas.ts
        rg -n '56|CA-AM-3|3\.1|3\.2' decisiones.md openspec/changes/adopcion-reserva-migracion-funcional-tp4 -g '*.md'
        Get-Content -Encoding utf8 vitest.config.ts
    51:  conConsultas(
    72:export function obtenerAccesoFixtureUsuario(pool: Pool): AccesoFixtureUsuario | undefined {
    276:    async conConsultas(finalidad, entorno, operar) {
    decisiones.md:60:| 56 | Base aislada, reset y seed para testing | Se utilizará una base PostgreSQL exclusiva de testing, con un usuario dedicado sin privilegios sobre las bases de desarrollo y producción. Las mutaciones `resetear` y `sembrar` se definirán en una extensión del SDL disponible exclusivamente con `NODE_ENV=test`, sin modificar el esquema de producción. Antes de ejecutar operaciones de escritura de reset o seed se comprobarán explícitamente la configuración y la identidad efectiva de la base y del usuario conectado. El reset limpiará los datos y las sesiones de prueba; el seed cargará datos reproducibles. El entorno de testing no deberá exponerse públicamente. Se mantendrá el aislamiento de Vitest y la compatibilidad con PostgreSQL local y Docker. | La consigna exige reset y seed antes de cada recorrido E2E y que las mutaciones no existan en producción. El aislamiento evita modificar accidentalmente datos reales y permite ejecutar pruebas reproducibles sin depender de la base de desarrollo. |
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\tasks.md:17:- [ ] 3.1 Registrar RED de las incompatibilidades de usuarios exclusivos y sesiones.
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\tasks.md:18:- [ ] 3.2 Implementar la adaptación revisada sin debilitar las guardas (CA-AM-3).
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\design.md:45:la decisión 56, base-testing y reserva-exclusiva-testing.
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md:31:#### Scenario: CA-AM-3 Usuarios exclusivos
    import { defineConfig } from 'vitest/config';
    import { resolve } from 'node:path';
    
    export default defineConfig({
      test: {
        include: ['tests/vitest/**/*.vitest.test.{ts,js}'],
        environment: 'node',
        setupFiles: [
          resolve(__dirname, 'scripts/vitest-pg-guard.ts'),
          resolve(__dirname, 'scripts/vitest-state-setup.ts'),
        ],
        sequence: { setupFiles: 'list' },
      },
    });
    ✓ • 153ms

## Activity

    $ git status --short -- src/testing/proveedor-conexiones-reservadas.ts tests/usuario-exclusivo.ts tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        Get-Content -Encoding utf8 tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
     M src/testing/proveedor-conexiones-reservadas.ts
     M tests/usuario-exclusivo.ts
    import { randomBytes } from 'node:crypto';
    import { Socket } from 'node:net';
    import { isDeepStrictEqual } from 'node:util';
    import bcrypt from 'bcryptjs';
    import type { QueryResult, QueryResultRow } from 'pg';
    import { afterEach, beforeEach, expect, it, vi } from 'vitest';
    import type { EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
    import type { ConexionReservada, ContextoOperaciones, PropositoOperacion } from '../../src/testing/operaciones-reserva';
    import type { ClienteProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    
    const uuid = '7f13e1c2-9a44-4b52-8a35-d07f8d5dbe91';
    const username = `fx_${uuid}`;
    const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
    const ruta = { host: '127.0.0.1', puerto: 15432 };
    const usuario = 'origen_test_app';
    const catalogo: EstadoPrivilegiosTesting = {
      database: destino.base, username: usuario, session_username: usuario, superuser: false,
      createdb: false, createrole: false, replication: false, bypassrls: false,
      heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
    };
    
    let bloquearRed: ReturnType<typeof vi.spyOn>;
    
    beforeEach(() => {
      vi.resetModules();
      for (const nombre of Object.keys(process.env)) {
        if (/^(DB_|PG|TEST_|SESSION_|NODE_ENV$)/i.test(nombre)) vi.stubEnv(nombre, undefined);
      }
      vi.stubEnv('NODE_ENV', 'test');
      vi.stubEnv('DB_HOST', ruta.host);
      vi.stubEnv('DB_PORT', String(ruta.puerto));
      vi.stubEnv('DB_NAME', destino.base);
      vi.stubEnv('DB_USER', usuario);
      for (const nombre of ['DB_PASSWORD', 'SESSION_SECRET', 'TEST_RESET_TOKEN', 'TEST_CLIENT_PASSWORD', 'TEST_BARISTA_PASSWORD']) {
        vi.stubEnv(nombre, randomBytes(32).toString('hex'));
      }
      bloquearRed = vi.spyOn(Socket.prototype, 'connect').mockImplementation(() => {
        throw new Error('Acceso real de red bloqueado.');
      });
    });
    
    afterEach(() => {
      try {
        expect(bloquearRed).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllEnvs();
      }
    });
    
    type Fila = { id: number; username: string; password: string; rol: string };
    type Envio = { cliente: number; proposito?: PropositoOperacion; sql: string; parametros: readonly unknown[] };
    
    async function preparar(opciones: {
      otraAcreditacion?: boolean;
      otroDestino?: boolean;
      capacidades?: readonly PropositoOperacion[];
      errorAlta?: Error;
      errorBaja?: Error;
    } = {}) {
      const contexto: ContextoOperaciones = {
        ejecucion: 'ejecucion-simulada', participante: 'participante-simulado', destino, ruta, usuario,
        capacidades: opciones.capacidades ?? ['peticion', 'preparacion', 'limpieza'],
      };
      const acreditado = opciones.otraAcreditacion ? { ...contexto, ejecucion: 'otra-ejecucion' } : contexto;
      const anterior: Fila = { id: 3, username: 'usuario-anterior', password: 'hash-anterior', rol: 'cliente' };
      const filas = new Map([[anterior.id, anterior]]);
      const envios: Envio[] = [];
      const perdida = new AbortController();
      const retenerBarrera = vi.fn();
      const identificar = vi.fn(async () => ({
        destino: opciones.otroDestino ? { ...destino, instancia: 'otra-instancia' } : destino, ruta,
      }));
      const acreditarParticipante = vi.fn(async (solicitado: ContextoOperaciones) =>
        !perdida.signal.aborted && isDeepStrictEqual(solicitado, acreditado));
      const autorizaciones = new Map<number, PropositoOperacion>();
      const registrados = new WeakMap<ConexionReservada, number>();
      const liberaciones: number[] = [];
      let clienteDeCatalogo: number | undefined;
      let serial = 0;
    
      const { instalarProveedorReservado } = await import('../../src/testing/proveedor-conexiones-reservadas');
      instalarProveedorReservado({
        contexto, proposito: 'peticion', acreditarParticipante,
        puertos: {
          sesion: {
            perdida: perdida.signal,
            async comprobar({ contexto: solicitado, cliente, proposito }) {
              const efectivo = clienteDeCatalogo;
              clienteDeCatalogo = undefined;
              if (efectivo === undefined || !await acreditarParticipante(solicitado)) return 'no-registrado';
              if (registrados.has(cliente) && registrados.get(cliente) !== efectivo) return 'no-registrado';
              registrados.set(cliente, efectivo);
              if (!acreditado.capacidades.includes(proposito)) return 'denegado';
              autorizaciones.set(efectivo, proposito);
              return 'vigente';
            },
            invalidar: motivo => perdida.abort(motivo),
          },
          retenerBarrera,
          diagnosticar() {},
        },
        async adquirir(): Promise<ClienteProveedorReservado> {
          const cliente = ++serial;
          return {
            identificar,
            async consultarCatalogo() {
              clienteDeCatalogo = cliente;
              return { rows: [catalogo] };
            },
            async query<R extends QueryResultRow>(texto: string, parametros: readonly unknown[]): Promise<QueryResult<R>> {
              const sql = texto.trim().replace(/\s+/g, ' ').toLowerCase();
              const proposito = autorizaciones.get(cliente);
              autorizaciones.delete(cliente);
              envios.push({ cliente, proposito, sql, parametros });
              if (perdida.signal.aborted || proposito === undefined) throw new Error('Envío sin autorización del cliente efectivo.');
    
              const comando = sql.split(' ', 1)[0];
              let rows: Fila[];
              if (comando === 'insert' && sql.startsWith('insert into usuarios ')) {
                const [nombre, hash, rol] = parametros;
                if (typeof nombre !== 'string' || typeof hash !== 'string' || typeof rol !== 'string') {
                  throw new Error('Faltan los parámetros del alta.');
                }
                const fila = { id: 7, username: nombre, password: hash, rol };
                filas.set(fila.id, fila);
                if (opciones.errorAlta) throw opciones.errorAlta;
                rows = [fila];
              } else if (/^(select .+ from|delete from) usuarios where /.test(sql)) {
                const condiciones = [...sql.matchAll(/\b(id|username|password)\s*=\s*\$(\d+)/g)];
                if (!condiciones.length) throw new Error('Consulta sin identidad parametrizada.');
                rows = [...filas.values()].filter(fila => {
                  const coincidencias = condiciones.map(([, campo, indice]) =>
                    fila[campo as 'id' | 'username' | 'password'] === parametros[Number(indice) - 1]);
                  return sql.includes(' or ') ? coincidencias.some(Boolean) : coincidencias.every(Boolean);
                });
                if (comando === 'delete') {
                  if (opciones.errorBaja) throw opciones.errorBaja;
                  for (const fila of rows) filas.delete(fila.id);
                }
              } else {
                throw new Error(`Operación fuera del puerto simulado: ${comando}.`);
              }
              // Las filas simuladas contienen los campos que necesita la fixture.
              return { rows: rows as unknown as R[], rowCount: rows.length, command: comando, oid: 0, fields: [] };
            },
            liberar() { liberaciones.push(cliente); },
          };
        },
      });
    
      const { conUsuarioExclusivo } = await import('../usuario-exclusivo');
      return {
        conUsuarioExclusivo, filas, anterior, envios, identificar, acreditarParticipante, retenerBarrera, liberaciones,
        escrituras: () => envios.filter(({ sql }) => /^(insert|delete) /.test(sql)),
        perder: () => perdida.abort('canal'),
      };
    }
    
    it('CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas', async () => {
      const reserva = await preparar();
      const caso = vi.fn(async (identidad: { id: number; username: string; password: string }) => {
        expect(identidad).toMatchObject({ id: 7, username });
        const efectiva = reserva.filas.get(identidad.id);
        expect(efectiva).toMatchObject({ id: identidad.id, username, rol: 'barista' });
        expect(await bcrypt.compare(identidad.password, efectiva?.password ?? '')).toBe(true);
      });
    
      await reserva.conUsuarioExclusivo('barista', caso, { uuid });
    
      expect(caso).toHaveBeenCalledTimes(1);
      const [alta, baja] = reserva.escrituras();
      expect(reserva.escrituras()).toHaveLength(2);
      expect(alta).toMatchObject({ proposito: 'preparacion', sql: expect.stringMatching(/returning\s+id/) });
      expect(baja).toMatchObject({ proposito: 'limpieza', parametros: [7, username, alta.parametros[1]] });
      expect(baja.sql).toMatch(/where id\s*=\s*\$1 and username\s*=\s*\$2 and password\s*=\s*\$3$/);
      const indiceAlta = reserva.envios.indexOf(alta);
      const indiceBaja = reserva.envios.indexOf(baja);
      const lectura = expect.stringMatching(/^select /);
      expect(reserva.envios.slice(0, indiceAlta)).toContainEqual(expect.objectContaining({
        proposito: 'preparacion', sql: lectura, parametros: [username],
      }));
      expect(reserva.envios.slice(indiceAlta + 1, indiceBaja)).toContainEqual(expect.objectContaining({
        proposito: 'limpieza', sql: lectura, parametros: [username, alta.parametros[1]],
      }));
      expect(reserva.envios.slice(indiceBaja + 1)).toContainEqual(expect.objectContaining({
        proposito: 'limpieza', sql: lectura, parametros: [7, username],
      }));
      expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
      expect(reserva.retenerBarrera).not.toHaveBeenCalled();
      for (const cliente of new Set(reserva.envios.map(envio => envio.cliente))) {
        expect(reserva.liberaciones.filter(liberado => liberado === cliente)).toHaveLength(1);
      }
    });
    
    it.each([
      ['con acreditación ajena', { otraAcreditacion: true }],
      ['con destino efectivo incompatible', { otroDestino: true }],
      ['sin capacidad de preparación', { capacidades: ['peticion', 'limpieza'] as const }],
      ['sin capacidad de limpieza', { capacidades: ['peticion', 'preparacion'] as const }],
    ] as const)('CA-AM-3: rechaza antes de escribir %s', async (_, opciones) => {
      const reserva = await preparar(opciones);
      const caso = vi.fn(async () => {});
      const fallo: unknown = await reserva.conUsuarioExclusivo('barista', caso, { uuid }).catch(error => error);
    
      expect(caso).not.toHaveBeenCalled();
      expect(reserva.escrituras()).toEqual([]);
      expect([...reserva.filas.values()]).toEqual([reserva.anterior]);
      if ('otraAcreditacion' in opciones) expect(reserva.acreditarParticipante).toHaveBeenCalled();
      else if ('otroDestino' in opciones) expect(reserva.identificar).toHaveBeenCalled();
      else expect(fallo).toHaveProperty('message', expect.stringMatching(/capacidad|autorizaci[oó]n|autorizad[ao]/i));
      expect(fallo).toBeInstanceOf(Error);
    });
    
    it('CA-AM-3: perder la reserva después del alta impide la baja y retiene la barrera', async () => {
      const reserva = await preparar();
      const caso = vi.fn(async () => { reserva.perder(); });
    
      await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();
    
      expect(caso).toHaveBeenCalledTimes(1);
      expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion']);
      expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('limpieza-pendiente');
    });
    
    it('CA-AM-3: un hash distinto conserva la fila y retiene la barrera sin enviar la baja', async () => {
      const reserva = await preparar();
      const ajena: Fila = { id: 7, username, password: 'hash-ajeno', rol: 'barista' };
      const caso = vi.fn(async () => { reserva.filas.set(ajena.id, ajena); });
    
      await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();
    
      expect(caso).toHaveBeenCalledTimes(1);
      expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion']);
      expect([...reserva.filas.values()]).toEqual([reserva.anterior, ajena]);
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('propiedad-dudosa');
    });
    
    it('CA-AM-3: un alta enviada sin respuesta retiene la barrera sin recuperar por el camino histórico', async () => {
      const reserva = await preparar({ errorAlta: new Error('Se perdió la respuesta del alta.') });
      const caso = vi.fn(async () => {});
    
      await expect(reserva.conUsuarioExclusivo('barista', caso, { uuid })).rejects.toThrow();
    
      expect(caso).not.toHaveBeenCalled();
      const [alta] = reserva.escrituras();
      expect(reserva.escrituras()).toHaveLength(1);
      expect(alta.proposito).toBe('preparacion');
      expect(reserva.envios.at(-1)).toBe(alta);
      expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('escritura-incierta');
    });
    
    it('CA-AM-3: conserva el error del caso y el de una baja incierta', async () => {
      const errorCaso = new Error('Falló el caso simulado.');
      const errorBaja = new Error('Se perdió la respuesta de la baja.');
      const reserva = await preparar({ errorBaja });
    
      const fallo: unknown = await reserva.conUsuarioExclusivo('barista', async () => { throw errorCaso; }, { uuid })
        .catch(error => error);
    
      expect(fallo).toBeInstanceOf(AggregateError);
      if (fallo instanceof AggregateError) {
        expect(fallo.errors).toHaveLength(2);
        expect(fallo.errors[0]).toBe(errorCaso);
        const limpieza: unknown = fallo.errors[1];
        expect(limpieza instanceof Error && limpieza.cause !== undefined ? limpieza.cause : limpieza).toBe(errorBaja);
      }
      expect(reserva.escrituras().map(({ proposito }) => proposito)).toEqual(['preparacion', 'limpieza']);
      expect(reserva.envios.at(-1)).toBe(reserva.escrituras().at(-1));
      expect(reserva.filas.get(7)).toMatchObject({ id: 7, username });
      expect(reserva.retenerBarrera).toHaveBeenCalledWith('escritura-incierta');
    });
    ✓ • 187ms

## Reasoning

**Implement parameterized test harness**

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\tests\vitest\usuario-exclusivo-reserva.vitest.test.ts
    @@ -8,3 +8,3 @@
     import type { ConexionReservada, ContextoOperaciones, PropositoOperacion } from '../../src/testing/operaciones-reserva';
    -import type { ClienteProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
    +import type { ClienteProveedorReservado, ConexionFixtureUsuario } from '../../src/testing/proveedor-conexiones-reservadas';
     
    @@ -153,3 +153,5 @@
         conUsuarioExclusivo, filas, anterior, envios, identificar, acreditarParticipante, retenerBarrera, liberaciones,
    +    adquisiciones: () => serial,
         escrituras: () => envios.filter(({ sql }) => /^(insert|delete) /.test(sql)),
    +    perdida: perdida.signal,
         perder: () => perdida.abort('canal'),
    @@ -158,2 +160,38 @@
     
    +it.each([
    +  ['normal', undefined],
    +  ['por error', new Error('Falló el callback de la fase simulada.')],
    +] as const)('CA-AM-3: rechaza el acceso a la fase después de la salida %s', async (_, errorOriginal) => {
    +  const reserva = await preparar();
    +  const { pool } = await import('../../src/db');
    +  const { obtenerAccesoFixtureUsuario } = await import('../../src/testing/proveedor-conexiones-reservadas');
    +  const acceso = obtenerAccesoFixtureUsuario(pool);
    +  if (!acceso) throw new Error('Falta el acceso de la fixture al proveedor instalado.');
    +
    +  const sql = 'SELECT id FROM usuarios WHERE username = $1';
    +  const parametros = [reserva.anterior.username];
    +  const operar = vi.fn(async (cliente: ConexionFixtureUsuario) => {
    +    const resultado = await cliente.query<{ id: number }>(sql, parametros);
    +    expect(resultado.rows.map(fila => fila.id)).toEqual([reserva.anterior.id]);
    +    if (errorOriginal) throw errorOriginal;
    +  });
    +  const fase = acceso.conConsultas('preparacion', {
    +    host: ruta.host, port: ruta.puerto, database: destino.base, usuario,
    +  }, operar);
    +  if (errorOriginal) await expect(fase).rejects.toBe(errorOriginal);
    +  else await expect(fase).resolves.toBeUndefined();
    +
    +  expect(reserva.perdida.aborted).toBe(false);
    +  expect(reserva.adquisiciones()).toBe(1);
    +  expect(reserva.envios).toHaveLength(1);
    +  expect(reserva.envios[0].proposito).toBe('preparacion');
    +
    +  const [[conservado]] = operar.mock.calls;
    +  const [reutilizacion] = await Promise.allSettled([conservado.query(sql, parametros)]);
    +
    +  expect.soft(reutilizacion.status, 'La consulta fuera de fase debe rechazarse').toBe('rejected');
    +  expect.soft(reserva.adquisiciones(), 'Adquisiciones después de la fase').toBe(1);
    +  expect(reserva.envios, 'Despachos después de la fase').toHaveLength(1);
    +});
    +
     it('CA-AM-3: conserva UUID, propiedad y residuos usando preparación y limpieza acreditadas', async () => {

## Activity

    $ git diff --check -- tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        $codigo = $LASTEXITCODE
        git diff --stat -- tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        rg -n 'rechaza el acceso a la fase' tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        exit $codigo
    warning: in the working copy of 'tests/vitest/usuario-exclusivo-reserva.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
    warning: in the working copy of 'tests/vitest/usuario-exclusivo-reserva.vitest.test.ts', LF will be replaced by CRLF the next time Git touches it
     .../usuario-exclusivo-reserva.vitest.test.ts       | 40 +++++++++++++++++++++-
     1 file changed, 39 insertions(+), 1 deletion(-)
    164:] as const)('CA-AM-3: rechaza el acceso a la fase después de la salida %s', async (_, errorOriginal) => {
    ✓ • 111ms

## Activity

    $ @'
        
        for (const key of Object.keys(process.env)) {
          if (/^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$)/i.test(key)) delete process.env[key];
        }
        process.env.NODE_ENV = 'test';
        const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
        const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
        await import(preload);
        const { startVitest } = await import('vitest/node');
        await startVitest('test', process.argv.slice(2), {
          run: true, watch: false, testNamePattern: 'CA-AM-3: rechaza el acceso a la fase después de la salida', pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
        }, { envFile: false, server: { ws: false, hmr: false } });
        
        '@ | node --input-type=module - tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        exit $LASTEXITCODE
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
    
     Test Files  1 skipped (1)
          Tests  11 skipped (11)
       Start at  01:57:19
       Duration  337ms (transform 45%, setup 35%, import 16%, worker 4%)
    
    ✓ • 1.00s

## Activity

    $ @'
        
        for (const key of Object.keys(process.env)) {
          if (/^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$)/i.test(key)) delete process.env[key];
        }
        process.env.NODE_ENV = 'test';
        const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
        const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
        await import(preload);
        const { startVitest } = await import('vitest/node');
        await startVitest('test', process.argv.slice(2), {
          run: true, watch: false, testNamePattern: 'CA-AM-3: rechaza el acceso a la fase', pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
        }, { envFile: false, server: { ws: false, hmr: false } });
        
        '@ | node --input-type=module - tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        exit $LASTEXITCODE
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts (11 tests | 2 failed | 9 skipped) 222ms
       × CA-AM-3: rechaza el acceso a la fase después de la salida normal 216ms
       × CA-AM-3: rechaza el acceso a la fase después de la salida por error 5ms
    
    ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida normal
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida por error
    AssertionError: La consulta fuera de fase debe rechazarse: expected 'fulfilled' to be 'rejected' // Object.is equality
    
    Expected: "rejected"
    Received: "fulfilled"
    
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:192:82
        190|   const [reutilizacion] = await Promise.allSettled([conservado.query(s…
        191|
        192|   expect.soft(reutilizacion.status, 'La consulta fuera de fase debe re…
           |                                                                                  ^
        193|   expect.soft(reserva.adquisiciones(), 'Adquisiciones después de la fa…
        194|   expect(reserva.envios, 'Despachos después de la fase').toHaveLength(…
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/6]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida normal
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida por error
    AssertionError: Adquisiciones después de la fase: expected 2 to be 1 // Object.is equality
    
    - Expected
    + Received
    
    - 1
    + 2
    
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:193:76
        191|
        192|   expect.soft(reutilizacion.status, 'La consulta fuera de fase debe re…
        193|   expect.soft(reserva.adquisiciones(), 'Adquisiciones después de la fa…
           |                                                                            ^
        194|   expect(reserva.envios, 'Despachos después de la fase').toHaveLength(…
        195| });
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/6]⎯
    
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida normal
     FAIL  tests/vitest/usuario-exclusivo-reserva.vitest.test.ts > CA-AM-3: rechaza el acceso a la fase después de la salida por error
    AssertionError: Despachos después de la fase: expected [ { cliente: 1, …(3) }, …(1) ] to have a length of 1 but got 2
    
    - Expected
    + Received
    
    - 1
    + 2
    
     ❯ tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:194:58
        192|   expect.soft(reutilizacion.status, 'La consulta fuera de fase debe re…
        193|   expect.soft(reserva.adquisiciones(), 'Adquisiciones después de la fa…
        194|   expect(reserva.envios, 'Despachos después de la fase').toHaveLength(…
           |                                                          ^
        195| });
        196|
    
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/6]⎯
    
    
     Test Files  1 failed (1)
          Tests  2 failed | 9 skipped (11)
       Start at  01:57:31
       Duration  500ms (tests 79%, setup 7%, import 6%, transform 5%, worker 3%)
    
    ✗ (1) • 1.09s

## Assistant

**RED confirmado.** Agregué dos regresiones en [usuario-exclusivo-reserva.vitest.test.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:161>), una para la salida normal y otra para la salida por error de `conConsultas()`.

En ambos casos, la consulta dentro de la fase fue válida y la reserva seguía vigente. El caso de error también conservó el error original del callback por identidad. El RED aparece al reutilizar el acceso fuera de la fase. La consulta se completa y los contadores de adquisición y despacho pasan de **1 a 2**.

| Comando | Salida | Resultado |
|---|---:|---|
| `node --input-type=module` con `startVitest` y filtro inicial | `0` | El filtro no coincidió. 11 omitidas |
| Mismo comando con filtro `CA-AM-3: rechaza el acceso a la fase` | `1` | **0 aprobadas, 2 fallidas, 9 omitidas** |
| `git diff --check -- tests/vitest/usuario-exclusivo-reserva.vitest.test.ts` | `0` | Sin errores de espacios |

La ejecución mantuvo `envFile: false`, entorno saneado, bloqueo de red y guarda de PostgreSQL. El único cambio de esta etapa está en el archivo de regresiones. Queda pendiente la revisión humana antes de GREEN.

## User

La revisión humana de las dos regresiones
focalizadas es favorable.

La integrante E registró por separado el GREEN
original y el RED focalizado.

Verifica ambos commits antes de modificar código.

Avanza exclusivamente a GREEN de la vigencia del
acceso ConexionFixtureUsuario.

Implementa la corrección mínima acordada:

- Indicador de fase activa independiente por cada
  invocación de conConsultas().
- Invalidación mediante finally al finalizar el
  callback, tanto normalmente como por error.
- Rechazo de consultas posteriores a la fase antes
  de adquirir conexiones o despachar SQL.
- Preservación del error original del callback.

Mantener las verificaciones existentes de vigencia,
acreditación, propósito y cliente efectivo.

No modificar las regresiones.
No modificar el contrato público de la fixture.
No introducir nuevas abstracciones innecesarias.
No ampliar el alcance a sesiones, HTTP ni CSRF.

Ejecutar primero las dos regresiones focalizadas.

Si pasan, ejecutar la selección conjunta de las
116 pruebas anteriores y las dos nuevas.

Resultado esperado: 118 aprobadas, 0 fallidas.

Mantener envFile: false, entorno saneado, bloqueo
de red y guarda de PostgreSQL.

Ejecutar los chequeos de tipos correspondientes
y git diff --check.

No ejecutar PostgreSQL, Docker, aplicación real
ni baterías generales.

No hacer commits ni marcar tareas OpenSpec.

Informar archivos modificados, solución aplicada,
comandos, códigos de salida, resultados exactos
y limitaciones.

Detenerse para revisión humana.

## Assistant

Voy a verificar los dos commits y aplicar el cierre del acceso por fase. Primero ejecutaré las dos regresiones focalizadas y, si pasan, correré la selección conjunta de 118 pruebas con el mismo aislamiento.

## Activity

    $ Get-Content -Encoding utf8 AGENTS.md | Select-Object -First 31
        rg -n '\| 56 |CA-AM-3' decisiones.md openspec/changes/adopcion-reserva-migracion-funcional-tp4 -g '*.md'
        rg -n -C 7 'const fixtureUsuario|async conConsultas|rechaza el acceso a la fase|function exigirVigencia' src/testing/proveedor-conexiones-reservadas.ts tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
    # AGENTS.md
    
    ## Proyecto
    API GraphQL de Cafetería Origen (TP final de Programación IV). Reemplaza la API REST del TP4 y mantiene sus correcciones de seguridad. El front (`public/`) tiene que seguir funcionando igual.
    
    ## Antes de empezar
    - Leer `decisiones.md`. Las decisiones ahí son obligatorias. Si una tarea las contradice, no implementar: avisar y pedir confirmación.
    - El esquema `src/graphql/schema.graphql` es la fuente de verdad. No cambiarlo sin una spec aprobada.
    
    ## Stack
    - Node 22, TypeScript con `"strict": true`.
    - Apollo Server 4 (`@apollo/server`) montado sobre Express con `expressMiddleware`, y `graphql` 16.
    - Zod para validar la entrada dentro de los resolvers de mutación.
    - DataLoader para evitar N+1. Los loaders se crean por request.
    - GraphQL Code Generator: los tipos salen del esquema.
    
    ## Comandos
    - `docker compose exec app npm test`: funcionales. Tienen que quedar en verde.
    - `docker compose exec app npm run test:seguridad`: batería de seguridad.
    - `docker compose exec app npm run check:security`: checklist. Tiene que terminar en ✔.
    
    ## Flujo obligatorio (SDD → TDD)
    1. La especificación está en `openspec/changes/<cambio>/`, con criterios CA-N en formato GIVEN / WHEN / THEN. No implementar sin spec aprobada.
    2. Cada criterio es un test. El nombre del test cita el criterio, por ejemplo `CA-3: rechaza cantidad 0 con BAD_USER_INPUT`.
    3. Commits en este orden: `spec: <funcionalidad>`, `test: <funcionalidad> (rojo)`, `feat: <funcionalidad> (verde)`, y `refactor:` si hace falta.
    
    ## Reglas de código
    - Sin `any`, tampoco en los resolvers.
    - Resolvers delgados: validan, controlan el rol y llaman a `services/`. La lógica de negocio no va en los resolvers.
    - Todo error esperado lleva `extensions.code`: `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS`, `INTERNAL_SERVER_ERROR`. Un error esperado nunca es `INTERNAL_SERVER_ERROR`. Mensajes en castellano.
    - SQL siempre parametrizado. Nunca concatenar valores del usuario.
    decisiones.md:60:| 56 | Base aislada, reset y seed para testing | Se utilizará una base PostgreSQL exclusiva de testing, con un usuario dedicado sin privilegios sobre las bases de desarrollo y producción. Las mutaciones `resetear` y `sembrar` se definirán en una extensión del SDL disponible exclusivamente con `NODE_ENV=test`, sin modificar el esquema de producción. Antes de ejecutar operaciones de escritura de reset o seed se comprobarán explícitamente la configuración y la identidad efectiva de la base y del usuario conectado. El reset limpiará los datos y las sesiones de prueba; el seed cargará datos reproducibles. El entorno de testing no deberá exponerse públicamente. Se mantendrá el aislamiento de Vitest y la compatibilidad con PostgreSQL local y Docker. | La consigna exige reset y seed antes de cada recorrido E2E y que las mutaciones no existan en producción. El aislamiento evita modificar accidentalmente datos reales y permite ejecutar pruebas reproducibles sin depender de la base de desarrollo. |
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\tasks.md:18:- [ ] 3.2 Implementar la adaptación revisada sin debilitar las guardas (CA-AM-3).
    openspec/changes/adopcion-reserva-migracion-funcional-tp4\specs\migracion-tests-funcionales-tp4\spec.md:31:#### Scenario: CA-AM-3 Usuarios exclusivos
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-157-    perder: () => perdida.abort('canal'),
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-158-  };
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-159-}
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-160-
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-161-it.each([
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-162-  ['normal', undefined],
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-163-  ['por error', new Error('Falló el callback de la fase simulada.')],
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts:164:] as const)('CA-AM-3: rechaza el acceso a la fase después de la salida %s', async (_, errorOriginal) => {
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-165-  const reserva = await preparar();
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-166-  const { pool } = await import('../../src/db');
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-167-  const { obtenerAccesoFixtureUsuario } = await import('../../src/testing/proveedor-conexiones-reservadas');
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-168-  const acceso = obtenerAccesoFixtureUsuario(pool);
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-169-  if (!acceso) throw new Error('Falta el acceso de la fixture al proveedor instalado.');
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-170-
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts-171-  const sql = 'SELECT id FROM usuarios WHERE username = $1';
    --
    src/testing/proveedor-conexiones-reservadas.ts-111-      comprobar: solicitud => sesion.comprobar(solicitud),
    src/testing/proveedor-conexiones-reservadas.ts-112-      invalidar: revocar,
    src/testing/proveedor-conexiones-reservadas.ts-113-    },
    src/testing/proveedor-conexiones-reservadas.ts-114-    retenerBarrera,
    src/testing/proveedor-conexiones-reservadas.ts-115-    diagnosticar: codigo => puertos.diagnosticar(codigo),
    src/testing/proveedor-conexiones-reservadas.ts-116-  });
    src/testing/proveedor-conexiones-reservadas.ts-117-
    src/testing/proveedor-conexiones-reservadas.ts:118:  function exigirVigencia(): void {
    src/testing/proveedor-conexiones-reservadas.ts-119-    if (cerrado || perdida.aborted) throw new Error('La reserva de pruebas ya no está vigente.');
    src/testing/proveedor-conexiones-reservadas.ts-120-  }
    src/testing/proveedor-conexiones-reservadas.ts-121-
    src/testing/proveedor-conexiones-reservadas.ts-122-  async function acreditar(...propositos: PropositoOperacion[]): Promise<void> {
    src/testing/proveedor-conexiones-reservadas.ts-123-    exigirVigencia();
    src/testing/proveedor-conexiones-reservadas.ts-124-    let acreditado: boolean;
    src/testing/proveedor-conexiones-reservadas.ts-125-    try {
    --
    src/testing/proveedor-conexiones-reservadas.ts-268-    sql: string, parametros: readonly unknown[], propositoFixture?: PropositoFixtureUsuario,
    src/testing/proveedor-conexiones-reservadas.ts-269-  ): Promise<QueryResult<Fila>> {
    src/testing/proveedor-conexiones-reservadas.ts-270-    const valores = [...parametros];
    src/testing/proveedor-conexiones-reservadas.ts-271-    const prestado = await adquirir('pool-directo', propositoFixture);
    src/testing/proveedor-conexiones-reservadas.ts-272-    return prestado.query<Fila>(sql, valores);
    src/testing/proveedor-conexiones-reservadas.ts-273-  }
    src/testing/proveedor-conexiones-reservadas.ts-274-
    src/testing/proveedor-conexiones-reservadas.ts:275:  const fixtureUsuario: AccesoFixtureUsuario = {
    src/testing/proveedor-conexiones-reservadas.ts:276:    async conConsultas(finalidad, entorno, operar) {
    src/testing/proveedor-conexiones-reservadas.ts-277-      await acreditar('preparacion', 'limpieza');
    src/testing/proveedor-conexiones-reservadas.ts-278-      if (entorno.host !== contexto.ruta.host || entorno.port !== contexto.ruta.puerto ||
    src/testing/proveedor-conexiones-reservadas.ts-279-          entorno.database !== contexto.destino.base || entorno.usuario !== contexto.usuario) {
    src/testing/proveedor-conexiones-reservadas.ts-280-        throw new Error('Destino de pruebas no autorizado.');
    src/testing/proveedor-conexiones-reservadas.ts-281-      }
    src/testing/proveedor-conexiones-reservadas.ts-282-      await operar({ query: (sql, parametros) => consultaDirecta(sql, parametros, finalidad) });
    src/testing/proveedor-conexiones-reservadas.ts-283-      exigirVigencia();
    ✓ • 162ms

## Activity

    $ git status --short --branch
        git log -5 --format='%h %s'
        git log -3 --format='%H %s' -- src/testing/proveedor-conexiones-reservadas.ts tests/usuario-exclusivo.ts tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        git show --format='%h %s' --name-only HEAD
        git show --format='%h %s' --name-only HEAD~1
    ## feat/infra-reserva-compartida-impl...origin/dev [ahead 3]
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
    f189e68 test: impedir reutilizacion de consultas fuera de fase (rojo)
    8fc8e61 feat: adaptar usuarios exclusivos al proveedor reservado (verde)
    9c313a4 test: compatibilidad reservada de usuarios exclusivos (rojo)
    de9a042 Merge pull request #201 from AndresAguay0/docs/validacion-aislada-d-23-12
    8bcdc48 docs: registrar validación aislada del frontend del 23/12/2026
    f189e6801094f4441f61fa417f1bde1a7c25632b test: impedir reutilizacion de consultas fuera de fase (rojo)
    8fc8e61857a5759a5e26a84cc8251131251cda9c feat: adaptar usuarios exclusivos al proveedor reservado (verde)
    9c313a40b7f54c36b373a412ec537da1c71d1d64 test: compatibilidad reservada de usuarios exclusivos (rojo)
    f189e68 test: impedir reutilizacion de consultas fuera de fase (rojo)
    
    tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
    8fc8e61 feat: adaptar usuarios exclusivos al proveedor reservado (verde)
    
    src/testing/proveedor-conexiones-reservadas.ts
    tests/usuario-exclusivo.ts
    ✓ • 205ms

## Activity

    file changes: Completed · 1 changes
    Update { move_path: None }: D:\Programas\Programas\Programacion VI\trabajo-practico-4\src\testing\proveedor-conexiones-reservadas.ts
    @@ -281,3 +281,13 @@
           }
    -      await operar({ query: (sql, parametros) => consultaDirecta(sql, parametros, finalidad) });
    +      let faseActiva = true;
    +      try {
    +        await operar({
    +          async query<Fila extends QueryResultRow>(sql: string, parametros: unknown[]) {
    +            if (!faseActiva) throw new Error('La fase de consultas del usuario de prueba ya finalizó.');
    +            return consultaDirecta<Fila>(sql, parametros, finalidad);
    +          },
    +        });
    +      } finally {
    +        faseActiva = false;
    +      }
           exigirVigencia();

## Activity

    $ @'
        
        for (const key of Object.keys(process.env)) {
          if (/^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$)/i.test(key)) delete process.env[key];
        }
        process.env.NODE_ENV = 'test';
        const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
        const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
        await import(preload);
        const { startVitest } = await import('vitest/node');
        await startVitest('test', process.argv.slice(2), {
          run: true, watch: false, testNamePattern: 'CA-AM-3: rechaza el acceso a la fase', pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
        }, { envFile: false, server: { ws: false, hmr: false } });
        
        '@ | node --input-type=module - tests/vitest/usuario-exclusivo-reserva.vitest.test.ts
        exit $LASTEXITCODE
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
    
     Test Files  1 passed (1)
          Tests  2 passed | 9 skipped (11)
       Start at  01:59:32
       Duration  494ms (tests 83%, setup 6%, import 5%, transform 4%, worker 2%)
    
    ✓ • 1.13s

## Activity

    $ git diff --check
        $espacios = $LASTEXITCODE
        Write-Output "git diff --check: $espacios"
        git diff --name-only
        git diff -- src/testing/proveedor-conexiones-reservadas.ts
        git rev-parse --short HEAD
        exit $espacios
    git diff --check: 0
    src/testing/proveedor-conexiones-reservadas.ts
    diff --git a/src/testing/proveedor-conexiones-reservadas.ts b/src/testing/proveedor-conexiones-reservadas.ts
    index 15c659a..80b8e00 100644
    --- a/src/testing/proveedor-conexiones-reservadas.ts
    +++ b/src/testing/proveedor-conexiones-reservadas.ts
    @@ -279,7 +279,17 @@ function construirProveedorReservado(instalacion: InstalacionProveedorReservado)
               entorno.database !== contexto.destino.base || entorno.usuario !== contexto.usuario) {
             throw new Error('Destino de pruebas no autorizado.');
           }
    -      await operar({ query: (sql, parametros) => consultaDirecta(sql, parametros, finalidad) });
    +      let faseActiva = true;
    +      try {
    +        await operar({
    +          async query<Fila extends QueryResultRow>(sql: string, parametros: unknown[]) {
    +            if (!faseActiva) throw new Error('La fase de consultas del usuario de prueba ya finalizó.');
    +            return consultaDirecta<Fila>(sql, parametros, finalidad);
    +          },
    +        });
    +      } finally {
    +        faseActiva = false;
    +      }
           exigirVigencia();
         },
         retener(motivo) {
    f189e68
    ✓ • 285ms

## Activity

    $ @'
        
        for (const key of Object.keys(process.env)) {
          if (/^(DB_|PG|TEST_|SESSION_|VITE_|VITEST_|NODE_OPTIONS$)/i.test(key)) delete process.env[key];
        }
        process.env.NODE_ENV = 'test';
        const bloqueo = "import { Socket, Server } from 'node:net'; Socket.prototype.connect = Server.prototype.listen = () => { throw new Error('Red bloqueada en la validación focalizada.'); };";
        const preload = 'data:text/javascript,' + encodeURIComponent(bloqueo);
        await import(preload);
        const { startVitest } = await import('vitest/node');
        await startVitest('test', process.argv.slice(2), {
          run: true, watch: false, pool: 'threads', maxWorkers: 1, execArgv: ['--import=' + preload],
        }, { envFile: false, server: { ws: false, hmr: false } });
        
        '@ | node --input-type=module - tests/vitest/usuario-exclusivo-reserva.vitest.test.ts tests/vitest/usuario-exclusivo.vitest.test.ts tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts tests/vitest/reserva-proveedor-db.vitest.test.ts tests/vitest/reserva-operaciones.vitest.test.ts tests/vitest/reserva-guardas.vitest.test.ts tests/vitest/reserva-pg-guard.vitest.test.ts tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts tests/vitest/reserva-transporte-postgres.vitest.test.ts
        exit $LASTEXITCODE
    
     RUN  v5.0.5 D:/Programas/Programas/Programacion VI/trabajo-practico-4
    
    
     Test Files  9 passed (9)
          Tests  118 passed (118)
       Start at  01:59:44
       Duration  6.37s (tests 79%, import 15%, setup 4%, worker 2%, transform 1%)
    
        Isolate  9 workers spawned · ~175ms startup each (spawn + environment, per file)
                 at least ~1.40s faster with isolate: false — reuses workers across files instead of one per file
    
    ✓ • 7.20s

## Activity

    $ node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
        $principal = $LASTEXITCODE
        Write-Output "tsconfig.json: $principal"
        node node_modules/typescript/bin/tsc --noEmit -p tsconfig.vitest.json
        $focalizado = $LASTEXITCODE
        Write-Output "tsconfig.vitest.json: $focalizado"
        exit ($principal -bor $focalizado)
    tsconfig.json: 0
    tsconfig.vitest.json: 0
    ✓ • 11.42s

## Assistant

**GREEN confirmado.** Las dos regresiones focalizadas pasaron primero. La selección conjunta terminó con **118 aprobadas y 0 fallidas**. Antes de editar, verifiqué los commits `8fc8e61` del GREEN original y `f189e68` del RED focalizado.

El único archivo modificado fue [proveedor-conexiones-reservadas.ts](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/src/testing/proveedor-conexiones-reservadas.ts:276>). Cada invocación de `conConsultas()` tiene un indicador propio que se desactiva en `finally`, tanto al completar el callback como al fallar. Una consulta posterior se rechaza antes de adquirir un cliente o despachar SQL. El error original del callback se propaga por identidad y las consultas dentro de la fase conservan las guardas existentes.

| Comando | Salida | Resultado |
|---|---:|---|
| `startVitest` con filtro de vigencia de fase | `0` | 2 aprobadas, 0 fallidas, 9 omitidas |
| `startVitest` sobre los 9 archivos de la selección conjunta | `0` | 118 aprobadas, 0 fallidas |
| `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` | `0` | Tipos correctos |
| `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.vitest.json` | `0` | Tipos correctos |
| `git diff --check` | `0` | Diff limpio |

La validación fue aislada, con `envFile: false`, entorno saneado, bloqueo de red y guarda de PostgreSQL. El cambio cubre consultas iniciadas después del cierre de la fase. Las operaciones ya iniciadas siguen bajo las guardas existentes. `HEAD` sigue en `f189e68` y el cambio queda listo para revisión humana.
