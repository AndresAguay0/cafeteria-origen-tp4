]633;E;{   git show origin/feat/reserva-exclusiva-testing-impl:USO-DE-IA.md | sed -n '1,872p'\x3b   git show HEAD:USO-DE-IA.md | sed -n '852,951p'\x3b   git show origin/feat/reserva-exclusiva-testing-impl:USO-DE-IA.md | sed -n '873,$p'\x3b } > USO-DE-IA.md;6a70004d-abd4-4940-9ad7-2a626ac36031]633;C]633;E;{   git show origin/dev:USO-DE-IA.md | sed -n '1,792p'\x3b   git show HEAD:USO-DE-IA.md | sed -n '722,801p'\x3b   git show origin/dev:USO-DE-IA.md | sed -n '793,$p'\x3b } > USO-DE-IA.md;6a70004d-abd4-4940-9ad7-2a626ac36031]633;C# Uso de IA — Bitácora del equipo

## Integrante A — Alesio Fabián Cragno

### 2026-12-17 · Implementación TDD de `catalogo-productos`

**Herramienta utilizada** — OpenAI Codex con OpenSpec.

**Problema detectado** — JavaScript considera `2147483648` un entero seguro, pero PostgreSQL `INTEGER` admite hasta `2147483647`. Al probar ese ID en Docker, el servicio llegó a la base y PostgreSQL devolvió el error `22003`. CA-22 no cubría ese caso.

**Propuesta del agente** — Ampliar CA-22 para validar el rango de la columna antes de ejecutar SQL.

**Intervención humana** — El integrante A pidió revisar la compatibilidad de los rangos, eligió corregir la especificación antes de implementar el detalle y aprobó los ajustes al criterio, el diseño y las tareas.

**Decisión adoptada** — Tras la conversión con `Number(id)`, el detalle público de GraphQL solo acepta enteros entre 1 y 2147483647 inclusive. Los demás valores devuelven `null` sin errores ni consultas SQL. Se preservó el comportamiento REST.

**Resultado verificado** — En RED, CA-22 ya pasaba porque faltaba el resolver y el campo admitía `null`. La prueba de detalle activo y la de parametrización fallaban. En GREEN pasaron los 23 criterios, incluidos los siete casos de CA-22 sin consultas SQL. Verificar también los IDs válidos permitió distinguir la validación efectiva de una respuesta siempre nula.

**Evidencia** — [Sesión abreviada](docs/sesiones/2026-12-17-implementacion-tdd-catalogo-productos-abreviada.md) · [PR #77 — Corrección SDD de CA-22](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/77)

---

### 2026-12-18 · Implementación TDD de `crear-pedido`

**Herramienta utilizada** — OpenAI Codex con OpenSpec.

**Problema detectado** — El test RED de CA-22 confirmó que un fallo durante la segunda inserción de ítems dejaba una cabecera y un ítem parcialmente persistidos. Al incorporar una transacción, CA-17 dejó de funcionar porque la conexión dedicada no podía acceder a los cambios sin confirmar realizados desde la conexión del fixture.

**Propuesta del agente** — Implementar la creación del pedido mediante una única conexión transaccional y adaptar los tres helpers de pruebas afectados para utilizar datos temporales visibles entre conexiones.

**Intervención humana** — El integrante A revisó el fallo de atomicidad, autorizó la adaptación de los tres helpers y exigió conservar los escenarios, las aserciones, los criterios de aceptación y el test CA-22 sin modificaciones.

**Decisión adoptada** — Ejecutar la lectura de productos y las escrituras mediante una única conexión, utilizando `BEGIN`, `COMMIT` y `ROLLBACK`, con liberación garantizada mediante `finally`. Adaptar el aislamiento de los fixtures mediante datos temporales confirmados y limpieza individual. Se preservó el comportamiento REST.

**Resultado verificado** — En RED, CA-22 detectó una cabecera y un ítem parciales. En GREEN, una conexión independiente confirmó cero escrituras parciales. GraphQL devolvió `INTERNAL_SERVER_ERROR` con el mensaje «Error interno.», sin exponer SQL ni trazas. Se aprobaron los 22 criterios de aceptación, las 28 tareas de OpenSpec, las 610 pruebas de la suite integral y los 37 controles críticos de seguridad.

**Evidencia** — [Sesión abreviada](docs/sesiones/2026-12-18-implementacion-tdd-crear-pedido-abreviada.md)

---

### 2026-12-19 · Implementación TDD de consulta-pedido y listado compartido de gestion-pedidos

**Herramienta utilizada** — OpenAI Codex con OpenSpec.

**Problema detectado** — El test HTTP de CA-17 conservaba un RED histórico: antes de conectar el listado compartido, las seis combinaciones de dos mesas y tres roles autorizados devolvían el historial vacío.

**Decisión humana** — El integrante A aprobó separar el trabajo en ramas para adelantar el listado real de gestion-pedidos, integrarlo luego en consulta-pedido y preservar el test HTTP y su evidencia RED. También autorizó solo el refactor mínimo para habilitar inyección tipada en pruebas.

**Resolución** — Query.pedidos y Mesa.pedidos reutilizan el listado real compartido. CA-17 pasó por HTTP para BARISTA, MOZO y ADMIN en ambas mesas. El RED histórico de 8c8f085 se conserva como referencia.

**Problema experimental** — En CA-13, el fixture capturaba conexion.query.bind(conexion) antes de instalar el espía en Client.prototype.query. La comparación experimental devolvió la misma fila desde PostgreSQL, pero el espía detectó cero consultas con bind y una con redirección dinámica; el control aislado verificó el parámetro 2001.

**Corrección** — Se cambió únicamente la redirección del fixture para llamar dinámicamente a conexion.query, preservando escenarios y aserciones.

**Resultado verificado** — Consulta-pedido completó 13/13 tareas; gestion-pedidos quedó parcial, con 7/18. Las verificaciones finales aprobaron 218 pruebas Node, 300 Vitest, 160 de seguridad y los 37/37 controles críticos.

**Evidencia** — [Sesión abreviada](docs/sesiones/2026-12-19-implementacion-tdd-consulta-y-gestion-pedidos-abreviada.md)

---

### 2026-12-19 · Implementación parcial de `cola-barra`

**Herramienta utilizada** — OpenAI Codex con OpenSpec.

**Decisión humana** — Para desbloquear el trabajo de D, el integrante A autorizó adelantar las secciones 2 y 3 de `cola-barra` sin esperar a D ni a DataLoader, dejando pendiente la coordinación de la selección de campos de CA-6. Se confirmaron integrados los PR #61 de `cola-barra` y #63 de los ajustes contractuales de `gestion-pedidos`.

**Ciclo RED/GREEN del contrato GraphQL** — En RED, CA-1 identificó la falta de `orden` en el SDL; CA-2 verificó el rechazo de valores inválidos; y CA-7 confirmó permisos y ausencia de llamadas al servicio para accesos no autorizados. En GREEN se agregó `OrdenPedido` con `ASC` y `DESC` solo a `Query.pedidos`, se regeneraron los tipos con GraphQL Code Generator, se normalizaron omisión y `null` a `DESC` y se propagó el valor al contrato del servicio. Se conservó `requerirRol` antes de delegar y `Mesa.pedidos` sin el argumento.

**Ciclo RED/GREEN del ordenamiento SQL** — En RED, CA-3 y CA-4 observaron resultados incorrectos para `ASC`, y CA-5 confirmó la dirección descendente fija existente. En GREEN, el servicio selecciona consultas SQL constantes con `ORDER BY id ASC` o `ORDER BY id DESC`; nunca interpola la entrada. Mesa conserva `DESC`. Los filtros de mesa y estado y el límite siguen parametrizados, aplicados antes del corte, y la autorización y compatibilidad REST se conservaron.

**Resultado verificado** — En PostgreSQL aislado con Docker pasaron 247 pruebas Node, 300 Vitest y 160 de seguridad. El checklist cerró con 37/37 controles críticos. También pasaron `typecheck` y `codegen:check`. `cola-barra` quedó en 7/12 tareas.

**Pendiente** — Coordinar con D la integración de CA-6, incorporar y medir DataLoader y completar la sección 4.

**Evidencia** — [Sesión abreviada](docs/sesiones/2026-12-19-implementacion-tdd-cola-barra-orden-abreviada.md)

---

### 2026-12-19 · Implementación TDD de `gestion-pedidos-transiciones`

**Herramienta utilizada** — OpenAI Codex con OpenSpec.

**Alcance autorizado** — El integrante A aprobó por separado las tareas 4.1 RED, 4.2 GREEN y las tareas 5.1 a 5.5, además de las verificaciones de integración 6.1 a 6.4. Se respetó el límite de cada aprobación y se detuvo el trabajo para revisión al completar cada tramo.

**Autorización y validación** — `cambiarEstadoPedido` usa los tipos generados, aplica `requerirRol` para BARISTA y ADMIN antes de validar el ID con Zod y delegar, y reutiliza el mapeo bidireccional de estados. Las pruebas de GREEN verificaron la delegación con un doble tipado y un control positivo. No se habilitaron escrituras simuladas en producción.

**Ciclos RED/GREEN de transiciones** — RED probó el pedido ausente, los cuatro cambios permitidos, los 21 pares rechazados, estados de origen desconocidos y la conservación del detalle e importes históricos. GREEN conectó la mutación al servicio real: transacción, `SELECT FOR UPDATE` e identificadores/estados parametrizados, validación antes de escribir, actualización solo del estado, carga del detalle con la misma conexión, `COMMIT` al completar y `ROLLBACK` ante fallos, con liberación segura de la conexión.

**Concurrencia y rollback** — CA-24 lanzó dos solicitudes GraphQL reales, con sesiones y conexiones independientes, sobre el mismo pedido. PostgreSQL observó ambas conexiones esperando simultáneamente por el bloqueo de la fila; hubo exactamente un éxito y un `BAD_USER_INPUT`, y persistió solo el estado ganador. CA-25 y CA-26 verificaron con el servicio real la parametrización, el rollback observado desde otra conexión, liberación del bloqueo y conexión, y errores saneados. En RED se distinguió que el servicio aún no ejecutaba SQL, sin atribuirle un rollback real.

**Diagnóstico del entorno PostgreSQL** — Una corrida falló porque los permisos se habían concedido a `origen_test` en lugar del usuario dedicado existente `origen_test_runner`. El diagnóstico repitió la preparación aislada, comprobó identidad y permisos efectivos antes de las suites y confirmó que el usuario solo accedía a `origen_test`. Con esa preparación, `npm test` aprobó; el problema anterior era de infraestructura de permisos, no una regresión confirmada.

**Resultado verificado** — OpenSpec strict validó el cambio con **18/18 tareas completas**. Las verificaciones finales registraron **298 pruebas Node**, **300 Vitest**, **160 de seguridad** y **37/37 controles críticos**. El typecheck previamente aprobado seguía vigente. No se hicieron commits ni push.

**Riesgo REST pendiente** — GET REST puede exponer datos de clientes y PATCH puede eludir la autorización y las transiciones de GraphQL. El riesgo quedó documentado para revisión y corrección o retiro por separado.

**Evidencia** — [Sesión abreviada](docs/sesiones/2026-12-19-implementacion-tdd-gestion-pedidos-transiciones-abreviada.md) · [Tareas OpenSpec](openspec/changes/archive/2026-12-19-gestion-pedidos/tasks.md)

---

### 2026-12-20 · Implementación TDD de `dataloader-pedidos`

**Herramienta utilizada** — OpenAI Codex con OpenSpec.

**Decisiones humanas** — Alesio Fabián Cragno autorizó cada fase RED/GREEN por separado, aprobó incorporar DataLoader como dependencia de producción y exigió conservar las aserciones, el SDL y las especificaciones aprobadas. Pidió registrar los comportamientos existentes como regresiones verdes, sin fabricar fallos, y verificar con PostgreSQL aislado y usuario dedicado conforme a la decisión 56. Ante la cobertura faltante de invalidación al crear pedidos con mesa, se detuvo 7.1; luego autorizó la regresión adicional, revisó su resultado y aprobó retomar las verificaciones finales.

**Ciclos RED/GREEN y regresiones** — CA-1 y CA-2 expusieron la ausencia de cargadores por solicitud. CA-3 y CA-4 detectaron lecturas por clave en lugar de lotes; CA-5 conservó la derivación de mesa y el retiro sin SQL adicional. Para CA-8 a CA-12 se mantuvieron las regresiones de autorización, privacidad, validación y saneamiento, y se corrigió el producto histórico inexistente mediante un `Error` individual en su posición, conservando los resultados válidos y el rechazo general ante fallas de lectura. Los tres RED de CA-6 y CA-7 pasaron al agrupar pedidos por mesa. CA-13 ya pasó como regresión verde. CA-14 detectó listas obsoletas tras el segundo cambio de estado y pasó después de implementar la invalidación selectiva.

**Agrupamiento SQL y caché** — Se incorporó DataLoader con tres cargadores tipados creados en `crearContexto` para cada solicitud, sin instancias ni cachés globales o por sesión. Los servicios comparten consultas parametrizadas por lote para ítems y productos históricos, respetando claves repetidas, orden y huecos. `Mesa.pedidos` usa una clave compuesta por mesa, estado y límite efectivos y agrupa mesas con iguales filtros y límites, con límite independiente por partición y orden numérico descendente. Se reutilizan los datos del padre y se conservan importes históricos, productos inactivos en pedidos, catálogo público de activos, contratos REST y transacciones.

**Autorización e invalidación** — Los resolvers conservan autorización y validación antes de cargar, incluso con caché precargada, y la privacidad de `Pedido.cliente`. Los errores mantienen códigos, mensajes saneados y propagación de `null`. Tras confirmar `COMMIT`, se invalidan exclusivamente las variantes afectadas de `pedidosPorMesa` en la solicitud actual: todos sus límites, sin filtro y con los estados anterior y nuevo. El estado anterior proviene de la fila bloqueada, sin consulta adicional. Se conservan otras mesas y estados, la caché ante rechazo o rollback y las respuestas ya resueltas. CA-14 confirmó la recarga de nueve claves y la segunda respuesta actualizada en una operación con dos mutaciones. La regresión adicional de creación con mesa verificó el resolver real, la invalidación tras confirmar, la recarga de listas generales y `PENDIENTE` y la conservación de claves ajenas.

**Resultado verificado** — Se completaron **15/15 tareas** y los 14 criterios. Pasaron **307 pruebas Node**, **390 Vitest**, **175 pruebas de seguridad** y **37/37 controles críticos**, además de `typecheck`, `codegen:check` y `openspec validate dataloader-pedidos --strict`. La operación `MedirPedidos` devolvió la respuesta completa de **20 pedidos y 60 ítems en exactamente tres consultas SQL**: pedidos, ítems y productos, sin lecturas por fila. El contador se calibró antes de medir y no se excluyeron sentencias durante la solicitud. Los logs se conservaron fuera del repositorio y se verificó la limpieza de los recursos temporales.

**Evidencia** — [Sesión abreviada](docs/sesiones/2026-12-20-implementacion-tdd-dataloader-pedidos-abreviada.md).

---

### 2026-12-20 · Implementación TDD de `cola-barra`

**Herramienta utilizada** — OpenAI Codex con OpenSpec.

**Decisiones humanas y contrato** — Se respetaron las autorizaciones humanas por tarea y se dejó 1.2 pendiente hasta recibir la confirmación explícita de D. D confirmó el contrato de frontend-barra en el PR #124: alias `pendientes` y `enPreparacion`, orden `ASC`, límite de 50 pedidos por estado y selección de ID, estado, mesa, ítems y nombre de producto. No se requirieron cambios contractuales.

**Integración CA-6** — La operación real `ConsultarBarra` se ejecutó por HTTP con 51 pedidos `PENDIENTE` y 51 `EN_PREPARACION`. Cada alias devolvió los 50 pedidos más antiguos de su estado en orden numérico ascendente y con las relaciones seleccionadas correctas.

**Ciclo RED/GREEN de rendimiento** — RED registró seis sentencias SQL frente al objetivo de cuatro. GREEN coordinó las lecturas de cabeceras por solicitud y redujo el total a cuatro: dos de cabeceras, una tanda de ítems para ambos alias y una tanda de productos. CA-13 de DataLoader conservó tres sentencias SQL.

**Regresiones y seguridad** — Se agregó la regresión de dos lecturas en la misma tanda, una exitosa y otra fallida, verificando que cada una conserve su resultado o error original. Se conservaron permisos, validaciones, filtros y errores independientes, resolución bajo demanda, límites, invalidación de DataLoader después del `COMMIT` y regresiones de gestión y consulta. CA-11 verificó dos alias, profundidad 4 y costo 802.

**Resultado verificado** — `npm test` aprobó 308 pruebas Node y 391 Vitest; la batería de seguridad aprobó 207 pruebas; el checklist registró 37/37 controles críticos. Pasaron `typecheck` y `codegen:check`. Quedaron pendientes tres controles recomendados: `AUTH-13`, `AUTH-15` y `CFG-05`. OpenSpec validó `cola-barra` con 12/12 tareas completas.

**Aislamiento de pruebas** — Las verificaciones se ejecutaron en Docker con PostgreSQL aislado y usuario dedicado según la decisión 56. Los recursos Docker temporales propios se retiraron y los logs quedaron fuera del repositorio.

**Evidencia** — [Sesión abreviada](docs/sesiones/2026-12-20-implementacion-tdd-cola-barra-integracion-abreviada.md)

---

### 2026-12-20 · Refactorización de `Pedido.mesa`

**Herramienta utilizada** — OpenAI Codex.

**Solicitud y diagnóstico** — El integrante B solicitó incorporar un resolver explícito para `Pedido.mesa`. El diagnóstico comprobó que `cabeceraAGraphQL` ya construye `mesa` y `null` para retiro, `pedidoAGraphQL` conserva esa cabecera y `Mutation.crearPedido` entrega la mesa en el padre. El contrato aprobado de DataLoader CA-5 exige conservar el número de mesa y `null` para retiro sin SQL adicional ni cargas.

**Decisión humana y cambio** — Tras revisar el diagnóstico y la línea de base GREEN, se aprobó una refactorización bajo el contrato existente, sin provocar RED artificial. En `Pedido` se incorporó el resolver explícito en cuatro líneas, devolviendo `padre.mesa` mediante el `PedidoAdaptado` existente. Se conservaron el comportamiento, SDL, contratos, adaptadores y pruebas existentes.

**Comparación y resultado verificado** — La línea de base y las verificaciones posteriores conservaron 308 pruebas Node y 391 Vitest aprobadas. Después del cambio pasaron 207 pruebas de seguridad, los controles críticos quedaron en 37/37, y `typecheck` y `codegen:check` fueron aprobados. CA-5 mantuvo cero SQL adicional y cero cargas de DataLoader; CA-13 ejecutó tres consultas SQL y CA-6 de cola-barra, cuatro. Las regresiones de creación, gestión, autorización anidada e invalidación de DataLoader permanecieron en verde.

**Aislamiento de pruebas** — La línea de base y las verificaciones posteriores usaron PostgreSQL temporal aislado, base `origen_test` y rol dedicado `origen_test_runner`, verificados antes de ejecutar las suites conforme a la decisión 56. Se retiraron únicamente los recursos Docker temporales propios.

**Evidencia** — [Sesión abreviada](docs/sesiones/2026-12-20-refactor-pedido-mesa-resolver-abreviada.md)

---

### 2026-12-20 · Auditoría de adaptación de pruebas del frontend

**Herramienta utilizada** — OpenAI Codex.

**Solicitud y metodología** — A solicitud del integrante B se revisaron los commits de pruebas `de440f4`, `bbfe31a`, `0dd68d6` y `da287bf`. La auditoría inspeccionó los diffs y archivos afectados, reconstruyó mediante el historial Git los contratos OpenSpec vigentes antes de cada cambio y contrastó las modificaciones de mocks, aserciones y transporte con las evidencias disponibles. Se distinguieron los contratos previos de las aclaraciones posteriores.

**Clasificaciones** — `de440f4`: justificado parcialmente. `bbfe31a`: justificado. `0dd68d6`: justificado parcialmente. `da287bf`: justificado.

**Observaciones contractuales y de cobertura** — `de440f4` adapta mocks a `ObtenerCatalogo`; se recomendó aclarar documentalmente qué aserciones de publicación se consideraron preservadas, sin modificar commits históricos. `bbfe31a` acota la comprobación de no publicación automática de CA-24 a la ruta REST y al campo GraphQL de publicación, conforme al contrato. `0dd68d6` habilita la publicación GraphQL expresa respaldada por CA-8, CA-11 y CA-12 de `frontend-resenas`, pero CA-17 de `frontend-sesion` aún conservaba la condición “hasta el relevo”. `da287bf` alinea las expectativas de recuperación del borrador con CA-20, aclarado previamente en `97c5b5f`.

**Estado documental posterior** — La revisión del historial encontró `f319ca6`, que aclaró la integración con `frontend-admin` y modificó CA-16; CA-17 permaneció sin sincronizar y conserva el texto del bloqueo REST. Esa evidencia posterior se distinguió del contrato vigente al tiempo de `0dd68d6`.

**Trazabilidad y resultado** — La inspección no aportó evidencia suficiente para concluir que los cambios de pruebas se hicieran exclusivamente para hacerlas pasar. Las adaptaciones de mocks y transporte se evaluaron según sus contratos y no se trataron por sí solas como incumplimiento de TDD. El equipo aprobó documentar los hallazgos. No se encontró evidencia específica de aprobación humana para cada uno de los cuatro commits.

**Alcance** — Trabajo exclusivamente documental: no se modificaron código, pruebas ni especificaciones y no se ejecutaron tests. No se realizaron commits ni push.

**Evidencia** — [Informe de auditoría](docs/auditoria-adaptacion-tests-frontend.md) · [Sesión abreviada](docs/sesiones/2026-12-20-auditoria-adaptacion-tests-frontend-abreviada.md)

---

## Integrante B — Andrés Aguayo

### 2026-12-19 · Implementación TDD de `limpieza-pedidos-test`

**Herramienta utilizada** — Claude Code con OpenSpec.

**Problema detectado** — Las suites funcionales `pedidos.test.ts` y `reportes.test.ts` dejaban en la base los pedidos que creaban. Durante la implementación apareció un segundo problema: CA-1 pasó en verde sin ejecutar nada. La suite corría en un proceso hijo que heredaba `NODE_TEST_CONTEXT`. Con esa variable, `node --test` avisa «skipping running files» y termina con código 0, y la guarda basada en el código de salida no lo detectó.

**Propuesta del agente** — Claude detuvo la tarea sin marcar 1.3 y señaló que el verde era sospechoso. Propuso ajustar primero `design.md`, punto 5: quitar `NODE_TEST_CONTEXT` del entorno del hijo y exigir en la salida TAP `# tests` mayor que 0 y `# fail 0`. Sugirió como opcional fijar `--test-reporter=tap`.

**Intervención humana** — El integrante B prohibió diagnosticar con `pedidos.test.ts`, porque deja pedidos en la base, y pidió un test trivial dentro del contenedor y fuera del repo. Exigió el cambio de diseño en un commit propio antes de tocar el test. Sumó `--test-reporter=tap` y eligió copiar `process.env` y borrar la clave en lugar de desestructurarla. En la tarea 1.6 eligió borrar los 10 pedidos de prueba de las corridas del change, con backup previo.

**Decisión adoptada** — `correrSuite` pasa al hijo una copia del entorno sin `NODE_TEST_CONTEXT`, con `--test-reporter=tap`, y `assertSuiteEnVerde` exige `# tests` mayor que 0 y `# fail 0`. Las dos suites registran los ids que crean y los borran por id en un `after`, con SQL parametrizado, sin cambiar aserciones ni datos enviados. CA-3 queda como guarda contra una limpieza por cliente o mesa.

**Resultado verificado** — El test trivial confirmó la hipótesis: con la variable, sin salida TAP y código 0; sin ella, `# tests 1`. En rojo (`f877798`), CA-1 y CA-2 fallaron en `assertMismosIds` por pedidos nuevos. CA-3 pasaba desde el rojo porque hoy no se borra nada. En verde (`34854fa`), tras integrar `dev`, pasaron 221 tests de Node en 14 suites, 300 de Vitest en 25 archivos, 160 de seguridad y 37/37 controles críticos, con `typecheck` sin errores. La foto de ids antes y después de `npm test` dio 392 pedidos y 470 ítems, sin filas nuevas ni faltantes.

**Evidencia** — [Sesión de especificación](docs/sesiones/2026-12-18-sdd-limpieza-pedidos-test.txt) · [Sesión de implementación TDD](docs/sesiones/2026-12-19-implementacion-tdd-limpieza-pedidos-test.txt) (PR #114) · [PR #98 — Especificación](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/98) · [PR #113 — Implementación](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/113) · Especificación `9264688`, ajuste de diseño `3a66795`, rojo `f877798`, verde `34854fa`.

---

## Integrante C — Fabricio Maida

> Se recuperaron las sesiones originales de Codex CLI del integrante C. Las versiones abreviadas distinguen mensajes, ejecuciones históricas y resúmenes editoriales. Las fechas corresponden a hitos de Git y el estado de tareas se revisó en `8cb4338`. Las sesiones de documentación S12 y S13 se conservan localmente.

### Auditoría inicial de las fallas GraphQL 25 a 32

**Herramienta utilizada** — OpenAI Codex.

**Problema detectado** — Para planificar la revisión de las ocho fallas había que distinguir qué controles existían, cuáles tenían pruebas y de cuáles se conservaban resultados.

**Propuesta del agente** — Codex inspeccionó el código, las especificaciones de OpenSpec y los tests. Preparó una primera clasificación de las protecciones y los trabajos pendientes.

**Intervención humana** — El integrante C contrastó la clasificación con los archivos incluidos en `test:seguridad`. Según su revisión de la consigna, cada falla nueva requería al menos un test dentro de esa batería. Encontrar un control en el código dejaba abierta la pregunta de cómo comprobarlo.

**Decisión adoptada** — Priorizar las fallas 32, 25, 28 y 30, en ese orden, y coordinar las verificaciones que dependían de implementaciones de otros integrantes.

**Resultado verificado** — La auditoría produjo un plan de trabajo sin cambios en producción. C confirmó la priorización y el alcance de la sesión.

**Evidencia** — [Auditoría y SDD](docs/sesiones/2026-12-18-sdd-limite-body-graphql-abreviada.md) · [Selección de pruebas](package.json) · [Servidor GraphQL archivado](openspec/changes/archive/2026-12-17-servidor-graphql/specs/servidor-graphql/spec.md) · [Síntesis posterior de las ocho fallas](SEGURIDAD-GRAPHQL.md)

---

### 2026-12-18 · Falla 32 · Límite del cuerpo HTTP en `POST /graphql`

**Herramienta utilizada** — OpenAI Codex con OpenSpec.

**Problema detectado** — El servidor ya rechazaba cuerpos JSON de más de 100 KiB con HTTP 413, pero exponía el mensaje del parser en un campo `error`. Comprobar solo el estado HTTP habría ocultado el problema.

**Propuesta del agente** — Codex elaboró `limite-body-graphql`, propuso CA-18 a CA-24 de `servidor-graphql` y escribió pruebas con 102399, 102400 y 102401 bytes. Tras identificar la respuesta anterior, implementó un middleware específico para GraphQL.

**Intervención humana** — C fijó el límite inclusivo en 102400 bytes y exigió conservar REST. Pidió registrar el rojo real en un commit separado y mantener las aserciones durante la corrección.

**Decisión adoptada** — Por encima del límite, devolver HTTP 413 con `BAD_USER_INPUT` y el mensaje «Los datos enviados no son válidos.» sin ejecutar resolvers.

**Resultado verificado** — En rojo pasaron 17/21 pruebas específicas y 137/141 de seguridad. Fallaron CA-20 a CA-23 por el contrato de error. El contador de `Query.yo` ya demostraba que el rechazo impedía la ejecución. En verde pasaron 21/21 específicas, 141/141 de seguridad, 472/472 funcionales y 37/37 controles críticos, con `typecheck` sin errores.

**Evidencia** — [Auditoría y SDD](docs/sesiones/2026-12-18-sdd-limite-body-graphql-abreviada.md) · [TDD del límite HTTP](docs/sesiones/2026-12-18-implementacion-tdd-limite-body-graphql-abreviada.md) · [Criterios](openspec/changes/archive/2026-12-18-limite-body-graphql/specs/servidor-graphql/spec.md) · [Registro rojo y verde](openspec/changes/archive/2026-12-18-limite-body-graphql/tasks.md) · Especificación `660b684`, rojo `5c219eb`, verde `ba3cd1c` e integración por PR #96 (`7d02376`).

---

### 2026-12-18 · Falla 25 · Regresión de introspección en producción

**Herramienta utilizada** — OpenAI Codex con OpenSpec.

**Problema detectado** — Apollo ya deshabilitaba la introspección en producción. Faltaba demostrar que la configuración cambiaba según el entorno y que el servidor seguía atendiendo consultas ordinarias.

**Propuesta del agente** — Codex revisó la configuración, elaboró `introspeccion-produccion` e implementó CA-25 a CA-28. Propuso iniciar un proceso Node por caso para fijar el entorno antes de importar la aplicación y evitar reutilizar una configuración anterior.

**Intervención humana** — C exigió comprobar el rechazo de `__schema` y `__type` en producción, la introspección estándar en desarrollo y una consulta ordinaria válida en producción. El grupo aprobó la excepción de verde inicial.

**Decisión adoptada** — Registrar la regresión tal como se observó, sin desactivar la protección para fabricar un rojo ni crear un commit `feat` vacío.

**Resultado verificado** — Los cuatro casos pasaron desde la primera ejecución con la imagen actualizada. Pasaron 25/25 pruebas específicas, 160/160 de seguridad, 481/481 funcionales y 37/37 controles críticos. `typecheck` terminó sin errores.

**Evidencia** — [Introspección y Docker](docs/sesiones/2026-12-18-seguridad-introspeccion-produccion-abreviada.md) · [Pruebas](tests/seguridad-graphql.test.ts) · [Registro de ejecución](openspec/changes/archive/2026-12-18-introspeccion-produccion/tasks.md) · Especificación `b3bc0c7` por PR #99 y regresión `4c96a19` por PR #101 (`d497732`).

---

### 2026-12-18 · Diagnóstico de la imagen Docker antes de probar introspección

**Herramienta utilizada** — OpenAI Codex.

**Problema detectado** — Antes de agregar los cuatro casos de introspección fallaron siete pruebas de Vitest. La selección de Node dentro del contenedor también omitía dos archivos.

**Propuesta del agente** — Codex comparó los scripts de `package.json` locales con los del contenedor y atribuyó la discrepancia a una imagen desactualizada.

**Intervención humana** — C confirmó la diferencia, autorizó reconstruir solo la aplicación y pidió repetir la línea base antes de editar las pruebas.

**Decisión adoptada** — Ejecutar `docker compose up -d --build --no-deps app` y conservar los volúmenes y los datos.

**Resultado verificado** — En `c98de81` pasaron 156/156 pruebas de seguridad y 481/481 funcionales (181 de Node y 300 de Vitest). Los siete fallos dejaron de reproducirse al actualizar la imagen. Esto permitió continuar con la regresión de introspección sin modificar las protecciones GraphQL.

**Evidencia** — [Introspección y Docker](docs/sesiones/2026-12-18-seguridad-introspeccion-produccion-abreviada.md) · [Línea base antes y después de actualizar la imagen](openspec/changes/archive/2026-12-18-introspeccion-produccion/tasks.md). C comunicó la actualización de la imagen y confirmó el comando utilizado y el alcance de la reconstrucción. La sesión no registra la reconstrucción como comando ejecutado por Codex.

---

### Falla 28 · Auditoría de costo y paginación

**Herramienta utilizada** — OpenAI Codex.

**Problema detectado** — Que una operación respete el presupuesto de costo deja pendiente comprobar cuántas filas recupera cada colección.

**Propuesta del agente** — Codex revisó el cálculo con límites, variables, fragmentos e introspección. Identificó `LIMIT` parametrizado en productos y reseñas, y señaló las rutas de pedidos que aún dependían de resolvers provisionales.

**Intervención humana** — C revisó qué demostraban los tests con resolvers de prueba. Permitían observar el cálculo de costo, pero faltaba contrastarlo con las consultas SQL reales de pedidos.

**Decisión adoptada** — Reutilizar la especificación de límites y reservar la verificación final para después de la integración de pedidos y DataLoader, a cargo del integrante A.

**Resultado verificado** — Las salidas recuperadas de S08 registran 16/16 pruebas específicas, 160/160 de seguridad, 481/481 funcionales, 37/37 controles críticos y `typecheck` sin errores durante la auditoría. Al corte, [crear pedido](openspec/changes/archive/2026-12-18-crear-pedido/) ya estaba archivado. Seguían pendientes [consulta](openspec/changes/archive/2026-12-19-consulta-pedido/tasks.md), [gestión](openspec/changes/archive/2026-12-19-gestion-pedidos/tasks.md) y [DataLoader](openspec/changes/archive/2026-12-20-dataloader-pedidos/tasks.md). La verificación integral sigue abierta.

**Evidencia** — [Auditoría de costo](docs/sesiones/2026-12-18-auditoria-costo-graphql-abreviada.md) · [Límites de consulta](openspec/changes/archive/2026-12-17-limites-consulta/specs/limites-consulta/spec.md) · [Pruebas de límites](tests/seguridad-limites-consulta.test.ts) · [Informe de seguridad](SEGURIDAD-GRAPHQL.md).

---

### 2026-12-18 · Falla 30 · Autorización por campo y aislamiento de PostgreSQL

**Herramienta utilizada** — OpenAI Codex con OpenSpec.

**Problema detectado** — Faltaba probar por HTTP `Pedido.cliente` y `Mesa.pedidos` al crear un pedido sin sesión y con los roles CLIENTE, MOZO, BARISTA y ADMIN.

**Propuesta del agente** — Codex revisó los controles existentes y redactó `verificacion-autorizacion-campos`. Distribuyó diez escenarios individuales entre CA-24 y CA-29 de `autorizacion`, propuso limpiar solo los registros propios y comprobó la identidad de la conexión mediante consultas de solo lectura.

**Intervención humana** — C exigió sesiones, contexto, SDL y resolvers reales, además de verificar la persistencia y que la respuesta no expusiera datos restringidos. Descartó helpers que pudieran sobrescribir usuarios o borrar registros ajenos y pidió detenerse si faltaba acreditar el aislamiento de la decisión 56.

**Decisión adoptada** — El grupo aprobó la especificación. La comprobación de solo lectura realizada por Codex determinó que el pool apuntaba a la base de desarrollo y tenía permisos efectivos de escritura sobre ella. Se suspendió la implementación hasta que el integrante E acreditara una base y un rol exclusivos de testing.

**Resultado verificado** — Las ejecuciones originales de la auditoría previa (S09) registran 20/20 pruebas de autorización, 160/160 de seguridad, 481/481 funcionales, 37/37 controles críticos y typecheck correcto. Durante el intento bloqueado no se implementaron los nuevos tests, no se ejecutaron baterías ni se efectuaron escrituras. C confirmó después de la sesión que el grupo también había aprobado la excepción de verde inicial. Esa confirmación es personal y no implica que se hayan ejecutado los casos.

**Evidencia** — [Autorización y aislamiento](docs/sesiones/2026-12-18-autorizacion-campos-aislamiento-abreviada.md) · [Criterios](openspec/changes/archive/2026-12-28-verificacion-autorizacion-campos/specs/autorizacion/spec.md) integrados por PR #102 (`adaa0ef`, merge `b22f007`) · [Decisión 56](decisiones.md) · Al corte seguían pendientes las 22 tareas de [verificación](openspec/changes/archive/2026-12-28-verificacion-autorizacion-campos/tasks.md) y las 32 de [base-testing](openspec/changes/archive/2026-12-29-base-testing/tasks.md).

---

### 2026-12-18 · Elaboración y revisión de `SEGURIDAD-GRAPHQL.md`

**Herramienta utilizada** — OpenAI Codex.

**Problema detectado** — La documentación debía explicar las ocho fallas sin confundir la existencia de un control, su cobertura y los resultados de una ejecución concreta.

**Propuesta del agente** — Codex contrastó código, decisiones y especificaciones. Redactó el documento con enlaces relativos, matrices de autorización y tablas de resultados. Detectó cambios con todas las tareas marcadas que todavía figuraban como activos.

**Intervención humana** — C definió el alcance y la estructura, revisó la precisión técnica y las reflexiones, y pidió identificar la procedencia de los resultados históricos. Tras revisar las limitaciones de las fallas 28 y 30, aprobó la primera versión.

**Decisión adoptada** — Dejar explícitas las verificaciones abiertas de pedidos y autorización. En ese momento se registraron como activos `limite-body-graphql` (12/12 tareas) e `introspeccion-produccion` (14/14).

**Resultado verificado** — Se integraron en `dev` siete secciones que cubren las ocho fallas. C confirmó que durante la elaboración se comprobaron 92 enlaces relativos, sin ejecutar baterías ni escribir en PostgreSQL.

**Evidencia** — [Documento integrado](SEGURIDAD-GRAPHQL.md) · Commit `44a200b` y PR #103 (`8cb4338`).

**Actualización posterior** — OpenSpec archivó `limite-body-graphql` e `introspeccion-produccion`. Los requisitos de ambas ampliaciones se consolidaron en [servidor-graphql](openspec/specs/servidor-graphql/spec.md) (CA-18 a CA-28).

---

### 2026-12-19 · Auditorías de pedidos y compatibilidad del frontend

**Herramienta utilizada** — OpenAI Codex.

**Problema detectado** — Tras la integración de pedidos, C pidió revisar estáticamente las fallas 28 y 30, recalcular el costo de barra y comparar los documentos reales y previstos con la cobertura disponible.

**Propuesta del agente** — Codex rastreó los cuatro límites hasta SQL y distinguió las pruebas de lectura de los casos pendientes de creación. Detectó que CA-11 conservaba el costo de la barra aunque omitía el orden ascendente y usaba otro nombre de variable.

**Intervención humana** — C mantuvo los seis criterios y diez escenarios de autorización en la instrucción siguiente. Al recibir el segundo informe truncado, pidió continuar desde la comparación de CA-11.

**Decisión adoptada** — Conservar el bloqueo de la decisión 56 y preparar por separado una ampliación de compatibilidad sin acceso a PostgreSQL.

**Resultado verificado** — La inspección en `18fc708` y la comparación en `ecf30c4` documentan profundidad 4, dos alias y costo 802. Quedan pendientes medir las consultas SQL y probar CA-24 a CA-29 sobre `crearPedido`.

**Evidencia** — [S17 · Seguridad de pedidos](docs/sesiones/2026-12-19-auditoria-seguridad-pedidos-abreviada.md) · [S18 · Frontend](docs/sesiones/2026-12-19-auditoria-compatibilidad-frontend-abreviada.md)

---

### 2026-12-19 · Especificación de `compatibilidad-seguridad-frontend`

**Herramienta utilizada** — OpenAI Codex.

**Problema detectado** — C pidió definir en OpenSpec cómo detectar cambios en las operaciones legítimas antes de escribir o ejecutar pruebas.

**Propuesta del agente** — Codex elaboró propuesta, diseño, criterios y tareas para actualizar CA-11 y agregar diez escenarios CA-16 a CA-20 con protecciones reales y resolvers sustituidos.

**Intervención humana** — C revisó los cuatro artefactos y pidió precisar el alcance del bloqueo de `pg` y las condiciones de verificación y cierre.

**Decisión adoptada** — Limitar el bloqueo al proceso objetivo, verificar el orden de carga y separar la evidencia selectiva del cierre de tareas.

**Resultado verificado** — OpenSpec estricto validó el cambio. El [PR #134](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/134) integró `89b4bac` mediante `10088b4`. La aprobación del grupo consta en la instrucción inicial de C en S20. La especificación por sí sola no acredita ejecuciones.

**Evidencia** — [S19 · SDD](docs/sesiones/2026-12-19-sdd-compatibilidad-seguridad-frontend-abreviada.md) · [Cambio aprobado](openspec/changes/archive/2026-12-21-compatibilidad-seguridad-frontend/proposal.md) · [S20 · Confirmación de C](docs/sesiones/2026-12-19-implementacion-compatibilidad-seguridad-frontend-abreviada.md)

---

### 2026-12-20 · Regresiones de compatibilidad y revisión preventiva del aislamiento

**Herramienta utilizada** — OpenAI Codex.

**Problema detectado** — C pidió comprobar los documentos, variables, argumentos y cuerpos HTTP sin acceder a PostgreSQL. Según su instrucción, el grupo autorizó el verde inicial porque las protecciones ya existían.

**Propuesta del agente** — Codex preparó el bloqueo de `pg`, extrajo los documentos disponibles mediante AST y usó contratos para los pendientes. En `5299c02` registró 16/16 de base y, con cambios locales, 12/12 selectivos y 26/26 completos al primer intento. No se fabricó una fase roja.

**Intervención humana** — C revisó el informe y los tres archivos. Aprobó las regresiones, sus aserciones y el auxiliar de documentos. Señaló el riesgo del import por efectos laterales y pidió investigar con dobles inertes si la suite podía continuar sin bloqueo.

**Decisión adoptada** — La reproducción negativa fue auténtica. Con precarga, un envoltorio recuperó el módulo inactivo de la caché, llegó a la aplicación simulada y delegó al controlador inerte con salida 0. Codex agregó verificación explícita antes y después de cargar la aplicación y un supervisor manual reproducible, conservando las aserciones.

**Resultado verificado** — En `01264c9` con cambios locales se registraron 27/27 experimentos, 12/12 selectivos y 26/26 del archivo, cero intentos de PostgreSQL en las ejecuciones protegidas, typecheck aprobado y OpenSpec estricto válido. El [PR #141](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/141) integró después `6e2c194` mediante `aff96f5`. Quedan pendientes la batería integral y la base dedicada.

**Evidencia** — [S20 · Implementación del 19 y revisión del 20](docs/sesiones/2026-12-19-implementacion-compatibilidad-seguridad-frontend-abreviada.md) · [Supervisor manual](tests/comprobar-aislamiento.cjs) · [Alcance y mediciones](SEGURIDAD-GRAPHQL.md)

---

### 2026-12-21 · Cierre documental de compatibilidad (Fabricio Maida)

**Herramienta utilizada** — OpenAI Codex, en colaboración con C.

**Intervención humana** — C aportó los resultados oficiales de cierre, precisó que CA-5 se acreditó después de las demás validaciones y pidió distinguir esos registros actuales de la evidencia histórica.

**Intervención del agente** — Codex revisó los logs existentes y la auditoría previa. Actualizó el inventario OpenSpec, la documentación de seguridad y esta bitácora, y preparó una sesión de cierre con SHA, métricas y límites de evidencia.

**Decisión adoptada** — Registrar como actual únicamente lo ejecutado sobre `a9b4b5e80debd0ef77c931074d6b830089de932e`. Mantener los resultados históricos de S20 y no atribuir `npm run test:todo` al cierre. Dejar el cambio activo para revisión antes del archivo.

**Resultado verificado** — Los logs del cierre registran 27/27 controles por modalidad del supervisor, selección 12/12, archivo completo 26/26, Node funcional 308/308, Vitest 1157/1157 en 59 archivos, total funcional 1465/1465, seguridad 213/213 y checklist 37/37. Typecheck de ambos proyectos y OpenSpec estricto aprobaron. La guarda PostgreSQL registró tres instalaciones y cierres con cero intentos, PID 357, 382 y 411. C confirmó posteriormente CA-5, 1/1 en solo lectura, con identidad del contenedor conservada.

**Limitaciones** — Los resolvers sustituidos prueban la compatibilidad HTTP y las protecciones de Express y Apollo, no autorización real ni acceso SQL. CA-5 es evidencia independiente de entorno y privilegios. AUTH-13, AUTH-15 y CFG-05 permanecen como avisos no bloqueantes del checklist estático.

**Evidencia** — [Sesión de cierre](docs/sesiones/2026-12-21-cierre-compatibilidad-seguridad-frontend.md) · [Resultados y alcance](SEGURIDAD-GRAPHQL.md#compatibilidad-de-las-operaciones-del-frontend) · Logs locales `%TEMP%/origen-cierre-compatibilidad-20261221-154130`.

---

### 2026-12-23 · Compatibilidad del entorno de seguridad (Fabricio Maida)

**Herramienta utilizada** — Codex.

**Intervención humana y decisión adoptada** — Se adaptó la delegación de cinco casos dependientes del entorno de desarrollo sin sustituir la infraestructura de E. Se preservaron los cuerpos históricos y la guarda de PostgreSQL.

**Resultado y limitaciones** — PR #158: evidencia histórica de seguridad 207/207, Node 523/523 y Vitest 549/549 en test:todo, funcional 857/857, checklist 37/37 y typecheck aprobado. Archivado por PR #159. No son resultados de la revisión actual.

**Evidencia** — [Registro retrospectivo](docs/sesiones/2026-12-23-c-compatibilidad-entorno-seguridad.md).

---

### 2026-12-23 · Migración del token CSRF a GraphQL (Fabricio Maida)

**Herramienta utilizada** — Codex.

**Intervención humana y decisión adoptada** — Se especificó y añadió csrfToken al contexto y Query, conservando la identidad de la sesión y el endpoint REST transitorio. Se usaron sesiones sintéticas propias para las pruebas HTTP.

**Resultado y limitaciones** — PR #160: RED cc02a26 con seis rechazos HTTP 400; GREEN e4347d2. Seguridad histórica 213/213, Node 529/529 y Vitest 549/549 en test:todo. Quedan 7/18 tareas completadas; faltan integración y retirada del GET REST.

**Evidencia** — [Registro retrospectivo](docs/sesiones/2026-12-23-c-csrf-token-graphql.md).

---

### 2026-12-23 · Adopción de reserva para falla 30 (Fabricio Maida)

**Herramienta utilizada** — Codex.

**Intervención humana y decisión adoptada** — C pidió no sustituir a E. Se prepararon diez escenarios de autorización con doce registros de admisión, recursos propios y cierre condicionado al drenaje.

**Resultado y limitaciones** — PR #220 integrado; commit acc8533. No se ejecutaron los diez escenarios reservados. 0/22 tareas acreditadas. Pendiente composición y acreditación con E.

**Evidencia** — [Registro retrospectivo](docs/sesiones/2026-12-23-c-reserva-falla-30.md).

---

### 2026-12-23 · Adaptación reservada de seguridad TP4 (Fabricio Maida)

**Herramienta utilizada** — Codex y ChatGPT.

**Intervención humana y decisión adoptada** — Se adaptó el transporte CSRF y se prepararon consumidores específicos. Una revisión independiente detectó cuatro problemas: continuidad ADMIN, calibración, sesiones ajenas e identidad de archivo. Se corrigieron y revisaron estáticamente.

**Resultado y limitaciones** — Draft PR en feat/adopcion-reserva-tests-tp4-impl, commit bf2a5f662e780e864e4ae94898ecdcedbdf43361. 36 casos aislados preparados, ocho registros reservados y cuatro cuerpos parciales. Sin ejecución de estos casos. 0/23 tareas. Typecheck focalizado informado con Node 26.12.0, no versión objetivo 22.

**Evidencia** — [Registro retrospectivo](docs/sesiones/2026-12-23-c-adaptacion-tp4-reservada.md).

---

### 2026-12-23 · Revisión de seguridad del panel administrativo (Fabricio Maida)

**Herramienta utilizada** — ChatGPT.

**Intervención humana y decisión adoptada** — C solicitó revisar el ZIP de dev sin Codex. Se revisaron límites, autorización, transporte CSRF, archivos y renderizado.

**Resultado y limitaciones** — Revisión estática favorable con observación: conexion.service.ts:48–66 devuelve salida y errores del proceso; falta acreditar confidencialidad según decisión 21 de frontend-admin. No se demuestra XSS ni fuga efectiva. No se ejecutaron pruebas.

**Evidencia** — [Registro retrospectivo](docs/sesiones/2026-12-23-c-revision-frontend-admin.md).

---

### 2026-12-23 · Revisión de seguridad de la barra (Fabricio Maida)

**Herramienta utilizada** — ChatGPT.

**Intervención humana y decisión adoptada** — Se contrastó CA-24 con la política de pausa, bloqueo de escrituras y recuperación manual. Se mantuvieron los límites existentes.

**Resultado y limitaciones** — Costo 802, profundidad 4, dos aliases y 50 pedidos por columna. Política favorable: sin reenvío automático, restaurar reloj solo tras lectura válida. barra.js:632–637 inicia reloj antes de confirmar lectura; línea 208 rechaza ítems vacíos admitidos por A. Hallazgos para D; sin ejecución ni modificación.

**Evidencia** — [Registro retrospectivo](docs/sesiones/2026-12-23-c-revision-frontend-barra.md).

---

### 2026-12-24 · Adaptación TP4 y compatibilidad de falla 30 (Fabricio Maida)

**Herramienta utilizada** — Codex.

**Intervención humana y decisión adoptada** — C acotó el trabajo a sus consumidores y al registro reservado. Codex revisó las interfaces de E y la conservación de los casos históricos antes de conectar los doce registros. La admisión, la composición operativa y el cierre compartido quedaron a cargo de E.

**Resultado y limitaciones** — CA-73 a CA-76 quedaron preparados en la revisión del PR #225. Codex comprobó la compatibilidad de falla 30 por lectura del grafo y las interfaces. Las 39 pruebas corresponden a una ejecución aislada con cargador alternativo. El resultado estático y la ejecución aislada mantienen pendiente la acreditación operativa.

**Evidencia** — [Extracto de Codex](docs/sesiones/2026-12-24-c-verificaciones-posteriores.md) y [resultados y revisiones Git](SEGURIDAD-GRAPHQL.md#63-evidencia-de-c-posterior-al-pr-230).

---

### 2026-12-24 · Revisión focalizada de la migración CSRF (Fabricio Maida)

**Herramienta utilizada** — Codex.

**Intervención humana y decisión adoptada** — C pidió reutilizar la cobertura de D y limitar las nuevas comprobaciones de CA-30 al cambio entre ADMIN y al manejo de cookies y almacenamiento. La revisión identificó la cobertura existente, preservó el frontend productivo bajo responsabilidad de D y dejó la infraestructura compartida bajo responsabilidad de E.

**Resultado y limitaciones** — El PR #253 integra los refuerzos aislados de CA-30. El primer verde, cotejado con la salida original de PowerShell aportada por C, quedó sin RED registrado. La revisión de CA-31 detectó que el transporte acredita una sola sesión y que el drenaje global cierra la admisión, por lo que falta una composición que confirme el fin de cada POST y permita realizar el siguiente. Se evitó implementar un contrato alternativo de admisión o anticipar interfaces de E. CA-31 quedó sin cambios y CA-32 fuera de esa intervención.

**Evidencia** — [Extracto de Codex](docs/sesiones/2026-12-24-c-verificaciones-posteriores.md) y [resultados y revisiones Git](SEGURIDAD-GRAPHQL.md#63-evidencia-de-c-posterior-al-pr-230).

---

### 2026-12-26 · Incorporación de la acreditación operativa de seguridad (Fabricio Maida)

**Herramienta utilizada** — Codex.

**Intervención humana y decisión adoptada** — C delimitó la actualización a sus evidencias documentales. Codex cotejó el historial Git y la documentación integrada de E. El PR #225 quedó integrado y E confirmó la atribución de CA-69 HTTP dentro de CA-71.

**Resultado y alcance** — E acreditó la ejecución en `a9d6c5b` (PR #260), con 12/12 casos TP4, 10/10 escenarios de falla 30, 12 registros de esa falla incluidos los dos padres, 20 archivos históricos aprobados y seis reservas liberadas. La salida general fue 0 y E informó cierre confirmado, registro persistente vacío y ausencia de residuos de los pilotos. C incorporó ese resultado en la base documental `a5657a0` (PR #262). Esta intervención se basó en la documentación integrada y el historial Git. El registro original no estuvo disponible para cotejo.

**Pendientes** — Quedan las verificaciones integrales de cierre en la revisión correspondiente y, para la adaptación TP4, el cierre de la migración CSRF con CA-31 y CA-32. Las casillas de ambos cambios siguen abiertas.

**Evidencia** — [Acreditación integrada de E](docs/base-testing.md#acreditación-operativa-de-seguridad-del-26122026) y [consolidación de evidencias de C](SEGURIDAD-GRAPHQL.md#64-acreditación-operativa-incorporada-por-c--26122026).

---

### 2026-12-28 · Consolidación documental de seguridad (Fabricio Maida)

C aportó las validaciones locales de `1411fb6` y comunicó la aprobación grupal fuera de GitHub de los PR #143, #225 y #253 y el acuerdo de verde inicial para los casos correspondientes. Codex actualizó el informe y las referencias de OpenSpec con esa información y la acreditación comunicada por E. Conservó la distinción entre los 10/10 escenarios de falla 30 y los 12/12 casos TP4 en cinco selecciones de `a9d6c5b`, el verde inicial de CA-30 y la acreditación inicial y regresión de CA-31.

Codex verificó con Git que el árbol integrado por el PR #280 en `1411fb6` coincide con `a9c8ecb`. Las ejecuciones del RED de CA-32 en `1d8b20b` y del GREEN y las regresiones en `a9c8ecb` se registraron según lo informado por E, junto con las huellas SHA-256, sin cotejo independiente de los registros originales. La restauración local de dependencias, el typecheck y el checklist de seguridad corresponden a las validaciones informadas de `1411fb6`. Las advertencias de Node y npm audit corresponden a ese entorno. [Resultados y alcance](SEGURIDAD-GRAPHQL.md#65-consolidación-documental-de-c-sobre-1411fb6)

Quedan pendientes las baterías integrales finales y el cotejo completo del aislamiento por caso.

### 2026-12-28 · Revisión de cierre de seguridad (Fabricio Maida)

Fabricio aportó los resultados integrales de E para `43b1733` (PR #281) y las validaciones locales de `3579fa1`. Codex cotejó el historial, los inventarios aprobados, las condiciones de las 63 tareas y las constancias previas. Actualizó los estados respaldados por esas fuentes y documentó las evidencias pendientes de aislamiento y cierre. En la revisión sobre `9009f1f`, Codex verificó los cuatro archivos listados en el manifiesto de la entrega, cotejó los resultados individuales con el inventario y contrastó sus cierres con el PR #282. Cerró la revalidación y el aislamiento TP4 al vincular los casos aprobados con las comprobaciones de sus consumidores y guardas. Las huellas de los originales se conservaron como informadas. [Resultados y procedencia](SEGURIDAD-GRAPHQL.md#66-cierre-documental-de-c-sobre-3579fa1)

C confirmó que la revisión y aprobación de B, la coordinación previa con D y la entrega a ambos de la comprobación de consumidores se hicieron fuera de GitHub. Codex registró la procedencia y cotejó la secuencia de integración y las regresiones antes de cerrar adaptación TP4 6.3 y migración CSRF 1.3. La revisión de falla 30 identificó la comprobación aislada del consumidor que falta antes de cerrar sus tareas.

### 2026-12-28 · Archivado de la migración CSRF (Fabricio Maida)

C solicitó el cierre documental sobre la base integrada en `b68c5d6`. Codex cotejó con Git los archivados previos, revisó las constancias selectivas e integrales en sus revisiones de origen y aplicó el delta aprobado de `sesion` mediante el procedimiento de OpenSpec. Verificó que los requisitos históricos y los de adaptación TP4 siguieran completos, reparó los enlaces afectados y archivó el cambio con 18/18 tareas. Las baterías acreditadas se reutilizaron para el cierre. [Registro del archivado](openspec/changes/archive/2026-12-28-migracion-csrf-token-graphql/tasks.md#cierre-del-28122026)

### Comprobaciones aisladas de cierre de falla 30 (Fabricio Maida)

Codex agregó dos pruebas del consumidor y la fixture reales con fachadas en memoria y transporte doble. El primer intento que alcanzó las aserciones reveló una consulta faltante en el doble SQL. La corrección se limitó al doble. El resultado final fue 2/2, salida 0, con typecheck de Vitest aprobado. Fabricio delimitó la intervención a las comprobaciones de drenaje, limpieza y retención de su consumidor. [Evidencia aislada](SEGURIDAD-GRAPHQL.md#68-comprobaciones-aisladas-del-consumidor-de-falla-30)

### 2026-12-28 · Cierre y archivado de falla 30 (Fabricio Maida)

Fabricio delimitó el cierre a 3.5, 5.3 y 5.5 y aportó el extracto y el manifiesto de E. Codex cotejó el SHA-256 del extracto, distinguió la huella informada del original bajo custodia de E y contrastó las dos pruebas aisladas del PR #286 con las condiciones pendientes. La evidencia de `npm test` en `c899660` acredita 304/304 pruebas Node, 130/130 archivos Vitest, las dos pruebas del consumidor y el registro de reservas vacío.

Codex marcó las tres tareas, comprobó 22/22 y archivó el cambio mediante OpenSpec. Comparó el consolidado con los criterios históricos y actualizó los enlaces de C en el informe, la bitácora y las tareas archivadas. Las baterías operativas se acreditan con sus registros previos y el posterior de E. Los tres cambios de C suman 63/63 tareas archivadas. [Cierre y alcance de las evidencias](SEGURIDAD-GRAPHQL.md#69-cierre-definitivo-de-falla-30-sobre-c899660)

## Integrante D — Valentina Vitale

### Alcance y fuentes de la intervención

Valentina se hizo cargo del cliente GraphQL y de las pantallas de sesión, catálogo, carrito y pedidos, administración, reseñas y barra. El [informe de cierre](docs/cierre-frontend-integrante-d.md) relaciona cada criterio con su especificación, sus pruebas y los resultados disponibles. Las entradas que siguen resumen las decisiones de trabajo. Solo los enlaces identificados como sesiones remiten a registros de los intercambios.

### 14 de diciembre de 2026 · Especificaciones de las siete funcionalidades

**Solicitud y herramienta** — Valentina pidió a OpenAI Codex contrastar la consigna con el esquema y las decisiones del equipo, identificar dependencias y preparar los cambios de OpenSpec para revisión antes de programar. Codex propuso separar el transporte compartido de las responsabilidades de cada pantalla y organizar los escenarios por ciclos de pruebas.

**Revisión humana y correcciones** — En la primera propuesta del cliente, CA-9 atribuía al transporte la conservación del estado visual. Valentina pidió trasladarla a las pantallas y revisó el tratamiento de mensajes públicos para evitar perder errores útiles. El contrato distingue errores GraphQL incluso con HTTP 200, descarta datos parciales y conserva códigos esperados. Para el catálogo y el carrito se separaron la acción de agregar y el envío del pedido. Para sesión, reseñas y barra se definieron la vigencia de respuestas, el cuidado del borrador y el acceso por rol. En el panel se distinguieron las propuestas que requerían aprobación.

**Resultado** — Los siete PR de especificación se identifican en el informe. La [exportación compacta de Codex](docs/sesiones/2026-12-14-sdd-frontend.txt) llega a la publicación del [#38](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/38) y explica las omisiones editoriales. El [#39](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/39) incorporó el registro. Para la implementación inicial del cliente, sesión, catálogo, carrito y panel se dispone de commits y tareas. Falta recuperar los intercambios originales para atribuir propuestas concretas de esas etapas.

### Registros recuperados · Antecedentes del 17/12/2026

**Solicitud humana e incorporación documental** — Valentina pidió conservar e incorporar sin reescribir los tres registros recuperados de la computadora original después del corte eléctrico: [preparación del cliente GraphQL](docs/sesiones/2026-12-17-preparacion-cliente-graphql.md), [preparación de administración](docs/sesiones/2026-12-17-preparacion-frontend-admin.md) y [preparación de sesión](docs/sesiones/2026-12-17-preparacion-frontend-sesion.md). Codex incorporó los enlaces y esta nota de procedencia en la bitácora y el informe de cierre.

**Procedencia y límites** — Son resúmenes históricos con antecedentes del 17/12/2026, no exportaciones completas de conversaciones. Los commits corroboran fechas de cambios versionados, pero no acreditan por sí solos las fechas de los acuerdos humanos. Las referencias a rutas REST, subida de archivos y CSRF describen una etapa histórica, no necesariamente el contrato vigente. Los resultados de pruebas son históricos y no fueron ejecutados nuevamente. Se conserva la distinción entre propuestas del agente, solicitudes de Valentina y acuerdos humanos registrados, sin reconstruir diálogos ni atribuir aprobaciones no acreditadas. Los documentos complementan la evidencia disponible, pero no permiten cerrar nuevas tareas completas de OpenSpec.

**Conversaciones pendientes de recuperar** — Los tres resúmenes de preparación ya están incorporados; sus conversaciones originales completas siguen pendientes, junto con los intercambios de implementación inicial mencionados en la entrada anterior. El [informe de cierre](docs/cierre-frontend-integrante-d.md#intervención-humana-y-uso-de-ia) mantiene el detalle de las demás sesiones originales faltantes.

### 19 de diciembre de 2026 · Implementación de la barra

**Herramienta y objetivo** — Valentina usó ChatGPT como asistente conversacional para trabajar sobre la cola por estado, la actualización cada diez segundos y los permisos de lectura y avance. Revisó las propuestas, programó y ejecutó las pruebas manualmente.

**Problemas y decisiones** — En CA-25 el aviso de incertidumbre persistía tras recuperar el pedido. La solución vinculó el aviso al conjunto de pedidos inciertos. En CA-26 y CA-29 una respuesta antigua podía reemplazar el mensaje de la sesión actual. Se comprobó la generación antes de actualizar la vista y se dejó la lectura pendiente a cargo del coordinador vigente.

**Resultado** — La [sesión abreviada de barra](docs/sesiones/2026-12-19-implementacion-tdd-frontend-barra-abreviada.md) registra 57/57 casos específicos y 357/357 en Vitest. La verificación posterior de los alias en el servidor pertenece a otra etapa.


### 2026-12-19 · Implementación TDD de `frontend-resenas`

**Herramienta utilizada** — ChatGPT como asistente conversacional, OpenSpec, Git y Vitest. Implementación y ejecución manual por la integrante D, sin utilizar el agente Codex durante esta etapa.

**Problema detectado** — El formulario utilizaba restricciones HTML incompatibles con el conteo Unicode, conservaba atributos serializables y carecía de publicación GraphQL. Además, se detectaron respuestas públicas obsoletas, dependencias de sesión faltantes y una incompatibilidad entre las pruebas nuevas de privacidad y las regresiones de frontend-sesion.

**Propuesta de la IA** — Migrar progresivamente la consulta y publicación a GraphQL mediante ciclos TDD. Utilizar identificadores independientes de consulta y publicación, un bloqueo lógico de transporte y preservar los borradores en memoria.

**Intervención humana** — La integrante D revisó las propuestas, implementó manualmente los cambios, ejecutó las pruebas, registró commits separados y solicitó la aprobación de las aclaraciones contractuales. Se rechazó una solución que provocaba 13 regresiones de sesión.

**Decisión adoptada** — Mantener separados el borrador protegido y las ediciones pendientes hasta confirmar la misma identidad. La aclaración se aprobó mediante PR #109 antes de adaptar la prueba y aplicar la solución definitiva.

**Resultado verificado** — Se recuperaron las regresiones existentes y se alcanzaron 391/391 pruebas Vitest aprobadas antes del último ciclo de dependencias faltantes. Se mantuvieron las protecciones de validación, privacidad, XSS y concurrencia.

**Pendientes** — Integración real con backend, seguimiento GraphQL de pedidos y ejecución integral en PostgreSQL aislado conforme a la decisión 56.

**Evidencia** — [Sesión abreviada](docs/sesiones/2026-12-19-implementacion-tdd-frontend-resenas-abreviada.md) · [PR #109](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/109) · Rojo CA-12 `5560faa` · Verde CA-12 `21477d2` · Verde CA-20 `6814d7c` · Verde CA-22 `1e62e92`.

---

### 2026-12-21 · Integración de frontend-admin

**Herramienta utilizada** — OpenAI Codex.

**Intervención humana** — Valentina recuperó index.html de dev y pidió integrar cuenta propia, preservar las regresiones de ambas ramas y verificar el resultado con la decisión 56. Reservó la autorización del commit y del push.

**Intervención del agente** — Codex integró el HTML y las pruebas de concurrencia. Recuperó el bloque de CA-26 de HEAD tras detectar una inversión de mensajes durante el merge. Dos casos nuevos de CA-43 reprodujeron el orden incorrecto de argumentos al informar errores de eliminación de reseñas y verificaron la corrección.

**Resultado verificado** — Pasaron 308 funcionales de Node, 1039 pruebas Vitest y 37 controles del checklist. Seguridad registró 187 aprobadas y un fallo por la vinculación pendiente de CrearPedido. Playwright quedó pendiente de reserva autorizada.

**Evidencia** — [Análisis, resolución y verificación](docs/sesiones/2026-12-21-integracion-frontend-admin-abreviada.md)

### 2026-12-21 · Integración final de frontend-resenas

**Herramienta utilizada** — ChatGPT como asistente conversacional.

**Intervención humana** — Valentina resolvió manualmente los conflictos de integración con dev, recuperó el índice de Git tras un corte de electricidad, revisó las propuestas y ejecutó las pruebas y los commits.

**Propuesta de la IA** — Preservar las funcionalidades y regresiones de ambas ramas, reconstruir el índice mediante AUTO_MERGE y vincular los documentos GraphQL reales siguiendo el diseño aprobado.

**Problemas detectados** — La primera regresión integral registró 86 fallos: seis de infraestructura, 78 relacionados con el doble de seguimiento y dos de vinculación de documentos GraphQL.

**Decisión adoptada** — Corregir el entorno de ejecución, adaptar exclusivamente el doble de consultas públicas y completar la extracción de ConsultarResenas y PublicarResena mediante un ciclo RED/GREEN, sin eliminar aserciones ni desactivar las protecciones de seguridad.

**Resultado verificado** — Se aprobaron 1144/1144 pruebas Vitest, 308/308 pruebas Node, 213/213 pruebas de seguridad y 37/37 controles críticos. Codegen y OpenSpec estricto finalizaron correctamente.

**Evidencia** — Merge `9318db1`, RED CA-19 `2baa498`, GREEN CA-19 `9e990c6` y PR #110.

**Pendientes** — Coordinación de Playwright con la integrante E y cierre formal de las tareas de preparación e integración que aún requieran confirmación.

### 2026-12-21 · CA-18 de cliente-graphql · Operaciones constantes del panel

**Intervención humana** — Valentina informó que se reprodujo el ciclo RED/GREEN tras un corte eléctrico y aportó el resultado de Vitest (1198/1198) con Node 24.

**Intervención del agente** — OpenAI Codex consultó el historial de Git y documentó las pruebas R3–R6 del commit RED `811bd69` y la extracción de 13 operaciones GraphQL a constantes en el commit GREEN `e106495`.

**Validación externa del PR #182** — Andrés Aguayo y el equipo validaron `2bb5137602d5d87e506e84ad4edcc17424cde231` con Node v22.24.0. Aprobaron typecheck, `codegen:check`, OpenSpec estricto de `cliente-graphql` y Vitest (1198/1198 en 61 archivos). Con desarrollo detenido y `origen_test` aislada, `npm test` aprobó 308/308 de Node y 1198/1198 de Vitest. Seguridad aprobó 213/213. Ambos comandos terminaron con salida 0. El equipo ejecutó el checklist sobre el clon de la rama, sin el comando Docker de `AGENTS.md`, y aprobó 37/37 controles críticos.

**Revisión y cierre** — Codex contrastó los commits y el registro exploratorio con los resultados comunicados por el equipo y documentó el cierre de 7.1 y 7.2. Con desarrollo encendido, CA-7 de `ca-6-8-runner-aggregation.vitest.test.ts` agotó el límite de 60 segundos. La posible incidencia de la carga de la máquina queda para revisión de E. AUTH-13, AUTH-15 y CFG-05 siguen pendientes fuera del PR.

**Evidencia** — [Sesión abreviada de CA-18](docs/sesiones/2026-12-21-cliente-graphql-ca-18-abreviada.md) · [PR #182](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/182).

### 21 de diciembre de 2026 · Evidencia posterior a la integración

**Cierre de tareas** — Valentina pidió a Codex justificar cada casilla con registros históricos. El [#183](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/183) documentó 26 cierres en `931ce30`. Se conservaron pendientes la comprobación manual de sesión y ocho tareas de cobertura de reseñas y barra. La revisión posterior se centró en esos huecos.

**Errores de Codex y revisión humana** — En el [#184](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/184), Codex usó un dato de prueba antes de declararlo, contó consultas de inicio como publicaciones y comprobó la incertidumbre después de una reconciliación que ya había recuperado el pedido. También supuso dos publicaciones simultáneas que CA-13 impide. Valentina pidió identificar las operaciones por su documento GraphQL, demostrar que la primera publicación había comenzado y controlar la respuesta de reconciliación. Codex corrigió los dobles y el orden de las promesas, verificó el cambio de cuenta y sustituyó una comprobación de almacenamiento que podía pasar sin observar escrituras. A pedido de Valentina, ajustó los nombres de los casos a lo que realmente simulan.

**Decisión y resultado** — Valentina comunicó la autorización grupal para registrar verdes iniciales en estas regresiones. Los fallos durante la preparación no acreditaron un defecto de producción. Pasaron los cinco casos focalizados y después 167/167 pruebas de reseñas y barra, el control de tipos y `git diff --check`. El commit `b25c289` conserva la evidencia y las limitaciones. En ese ciclo no se ejecutó `npm test`. Este relato resume la intervención y no constituye una exportación original.

### Regresiones finales y revisión de coordinación

**Solicitud humana** — En la rama `test/frontend-regresiones-finales`, Valentina indicó incorporar exclusivamente los casos que faltaban de las suites existentes y distinguir resultados funcionales de problemas en dobles. Después confirmó expresamente la autorización grupal de verdes iniciales para ocho regresiones.

**Intervención de Codex** — Se añadieron casos para reseñas CA-13, CA-19 y CA-23, y barra CA-13, CA-15, CA-21 y CA-24. Durante el ajuste se corrigieron dobles y aserciones que confundían consultas de lectura, mutaciones y reconciliaciones. No se cambió producción ni se obtuvo un rojo funcional. Los eventos nativos de Enter y teclado se dejaron pendientes de Playwright porque jsdom no prueba esa interacción del navegador.

**Resultado comunicado y registrado** — Las ocho pruebas aprobaron en su primera ejecución. Vitest aprobó 175/175 en cuatro archivos. Typecheck y `git diff --check` aprobaron. El commit `5f7e05d` contiene únicamente las dos suites. `npm test` integral queda pendiente para esta revisión. No se realizaron más ejecuciones al actualizar esta entrada.

### Integración del PR #192 · cobertura final de reseñas y barra

**Intervención** — En `test/cobertura-final-resenas-barra`, Codex añadió tres pruebas a las suites existentes: reseñas CA-20 y barra CA-16 y CA-27/CA-29. La revisión de la integrante corrigió la secuencia de la prueba CA-16: la promesa de reconciliación se configuró después de resolver la mutación y por eso la lectura ya no estaba pendiente al disparar el turno. El ajuste fue solo al doble; se mantuvo la aserción de exclusión. No se detectó defecto productivo ni hubo fase roja legítima.

**Resultado** — La ejecución focalizada inicial fue 177/178 y la final 178/178 en cuatro archivos. Typecheck y `git diff --check` aprobaron con Node v24.16.0. El cambio `40ba9be` quedó integrado en el PR #192 mediante `5bd27ac`. No se ejecutó `npm test` agregado y no se marcaron tareas OpenSpec. Para el alcance de CA-13, el bloqueo ajeno de reseñas no es un estado alcanzable mientras otra publicación ocupa el transporte. Las variantes de salida o reautenticación durante la mutación de barra siguen pendientes de evidencia específica.

### 22/12/2026 · Acuerdos de preparación e integración

**Confirmaciones comunicadas por Valentina** — Alesio Cragno (A) confirmó el contrato de barra de decisión 50 y PR #124/#150, incluidos FIFO/ASC, límites, alias, coste, pedidos vacíos y transiciones. También confirmó para carrito `pedido: null` sin errores conforme a consulta-pedido CA-4/5, `NOT_FOUND` diferenciado y la justificación respecto de la consigna. Andrés Aguayo (B) confirmó los contratos de sesión, permisos, contraseña, invalidación de roles y sesiones, autoría/orden/validación/historial de reseñas y moderación. Ailén Villalba (E) confirmó infraestructura aprobada por PR #42: módulos aislados, jsdom selectivo, dobles tipados, temporizadores, promesas y restauración del estado; debe revisar todavía los dobles concretos de administración.

**Cierres documentales y límites** — Se cerraron carrito 1.2 y reseñas 1.1 tras contrastar acuerdos con contratos aprobados y evidencia histórica. Se registró el antecedente de `npm test` con `origen_test` para carrito, sin presentarlo como resultado actual. Permanecen pendientes cliente-graphql 1.2 y barra 1.2 por temporalidad previa a RED/implementación; barra 1.1 por acuerdo de recuperación por tasa con C; sesión 1.1 y administración 1.1 por acuerdos específicos aún faltantes; administración 1.2 hasta la revisión de dobles por E. La reserva exclusiva está implementada y el piloto de catálogo fue exitoso, pero la validación operativa CA-19/20 aún no se acredita ni integra. Los recorridos Playwright están implementados y su validación coordinada sigue pendiente. No se declara habilitado el entorno ni se marcan tareas OpenSpec por falta de la validación integral agregada posterior.

**Coordinación pendiente** — Valentina revisó doce tareas de preparación y coordinación. Siete esperan confirmación o evidencia de E sobre testing y entorno. Cinco necesitan acuerdos funcionales entre integrantes. No se marcaron como cerradas porque la evidencia disponible aún no cumple todos los requisitos. Esta entrada resume el trabajo y no es una exportación original.

### 23/12/2026 · Validación aislada del frontend

Valentina aportó los [resultados de la revisión `814fe8a`](docs/cierre-frontend-integrante-d.md#validación-aislada-del-23122026). Codex los documentó sin repetir las pruebas. Aprobaron el control de tipos, la comprobación de Codegen y los 178 casos de reseñas y barra. Vitest registró 1814/1820 pruebas aprobadas y seis fallos en cuatro suites de infraestructura, sin causa determinada. No se cerraron tareas adicionales.

La [conversación abreviada con Codex](docs/sesiones/2026-12-23-codex-cobertura-y-cierre-frontend-d-abreviada.md) reúne las solicitudes, decisiones y resultados del 22 y 23 de diciembre.

### 23/12/2026 · CA-20 de reseñas y evidencia de Ailén

Valentina pidió a Codex agregar una única prueba para comprobar que el aviso de incertidumbre desaparece tras el cierre confirmado y no vuelve al ingresar con la misma cuenta. La prueba pasó en su primera ejecución efectiva y la suite focalizada de reseñas aprobó 104/104. El [PR #207](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/207) integró `a3ada587` en `cbe10f0`.

Después, Valentina pidió contrastar los resultados de Ailén con Git y los PR integrados. Codex [documentó por separado las tres validaciones](docs/cierre-frontend-integrante-d.md#evidencia-posterior-de-infraestructura-y-reseñas) sin repetir pruebas ni cerrar tareas. El [PR #213](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/213) reúne `e474bc2`, `6ac0f80` y `5369242` e informa 1994/1994 pruebas Vitest, 110/110 archivos, salida 0 y typecheck satisfactorio. Ailén informó que la corrida fue sin Docker. Faltan el hash ejecutado, la versión de Node y la fecha efectiva. Quedan sin acreditar tanto la ejecución sobre `5369242` como la inclusión de CA-20 en ese resultado.

El [PR #210](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/210) documentó en `45bbe51` e integró en `367f2f3` la acreditación exclusiva del recorrido de E. El 23/12/2026 se validó `0077dad81e13bef8a4164d5a994c8f6ebafc673e` con Docker desde WSL2 y PostgreSQL privado. CA-24 aprobó, el cierre fue correcto y el supervisor liberó la reserva.

### 23/12/2026 · Teclado nativo de reseñas y barra

A pedido de Valentina, Codex preparó fuera del repositorio un servidor temporal en `127.0.0.1:49173` con el frontend de `5663e8b`, respuestas GraphQL en memoria e identidades ficticias CLIENTE y BARISTA. Valentina realizó las comprobaciones en Opera basado en Chromium sobre Windows, sin backend real, PostgreSQL ni Docker.

Valentina verificó Enter y el bloqueo de publicaciones en reseñas (CA-12 y CA-13), y el avance con Enter y Espacio por separado en barra (CA-21). Codex [registró sus observaciones y los contadores](docs/verificacion-manual-frontend.md#teclado-nativo-del-23122026), identificando la captura de finalización de barra según lo informado por Valentina. No se repitieron las comprobaciones. Reseñas 4.1 y barra 5.1 quedan como candidatas a cierre. Esta evidencia complementa Vitest y no sustituye `npm test` integral ni Playwright con API real.

### 23/12/2026 · Verificación manual de sesión

A pedido de Valentina, Codex adaptó únicamente el simulador temporal para controlar las respuestas de `ConsultarSesion` y observar los estados, generaciones y suscripciones del frontend real de `5663e8b`. Valentina realizó las comprobaciones en Opera basado en Chromium sobre Windows con GraphQL simulado en memoria en `127.0.0.1:49173`, sin PostgreSQL, Docker ni backend real.

Valentina informó que [CA-1 a CA-5 de sesión](docs/verificacion-manual-frontend.md#sesión-del-23122026) resultaron satisfactorios, incluida la retirada inmediata de información privada y la recuperación de la sesión. Codex documentó su confirmación sin repetir las comprobaciones. `frontend-sesion 2.2` sigue abierta como candidata a cierre hasta acreditar `npm test` integral con una base aislada.

---


### 2026-12-24 - Regresiones de infraestructura y cierre documental

**Herramienta utilizada:** ChatGPT.

**Intervención humana:** Valentina ejecutó manualmente
los comandos de diagnóstico, revisó las diferencias,
aplicó las correcciones, ejecutó las pruebas y realizó
los commits y el push.

**Diagnóstico y correcciones:** Se identificaron
diferencias entre rutas temporales de Windows,
un inventario Node desactualizado y dependencias
faltantes en el grafo de Falla 30.

Tras integrar dev, se observaron cuatro fallos.
La inspección confirmó 96 entradas y 90 únicas
en el grafo. Se restauró la versión de dev,
conservando las restricciones y eliminando duplicados.

**Resultado:** 11/11 pruebas focalizadas de Falla 30
y 2062/2062 pruebas Vitest en 120 archivos sobre e280a9b.
Typecheck, Codegen y git diff check aprobados.

**Limitaciones:** Las correcciones resolvieron
regresiones existentes; no se presentan como nuevos
ciclos TDD RED/GREEN. No se ejecutaron nuevamente
las baterías operativas integrales ni Playwright.

**Evidencia:** commits 2e475c6, d3e6e3d, c3a56e5
y e280a9b; rama fix/regresiones-infra-testing.

**Cierre documental:** ChatGPT asistió en la
consolidación de las evidencias y la identificación
de las condiciones pendientes, sin modificar
funcionalidades ni declarar tareas no acreditadas.



### 2026-12-27 - Verificación de conectividad y actualización documental

- Herramienta: ChatGPT.
- Responsable: Valentina Vitale (integrante D).
- Objetivo: verificar la observación de confidencialidad
  de probarConexion y actualizar las evidencias de cierre.
- La IA asistió en la revisión del resolver, el servicio,
  las especificaciones y las pruebas existentes.
- Valentina ejecutó manualmente los comandos en PowerShell
  y Docker y proporcionó sus resultados.

Extractos reales obtenidos:

- Ping local: 3 packets transmitted, 3 packets received.
- Proveedor: ping: bad address 'proveedor.origen.com'.
- Prueba sintética: "error": "MARCA12345\n".

La revisión confirmó que ejecutarComando devuelve stderr
sin filtrar. No se demostró una fuga efectiva mediante
GraphQL ni se acreditó la confidencialidad general.

Se actualizaron las evidencias documentales, conservando
las revisiones originales y las condiciones pendientes.

No se modificaron funcionalidades, pruebas ni base de
datos. No corresponde un nuevo ciclo RED/GREEN por
tratarse de una actualización exclusivamente documental.


### 2026-12-27 - Verificación aislada final y coordinación del cierre

- Herramienta: ChatGPT.
- Integrante responsable: Valentina Vitale (D).
- Objetivo: verificar el frontend y determinar las dependencias pendientes de OpenSpec.
- Intervención humana: ejecución de comandos, revisión de resultados y comprobación de commits del equipo.
- Evidencia real: Tests 830 passed (830), Tests 106 passed (106), Totals: 47 passed, 0 failed (47 items).
- TypeScript y Codegen aprobados sobre 254b669.
- La ejecución general registró 112 fallos; no se declara aprobada la validación integral.
- Se identificaron 14 tareas pendientes de acreditación y coordinación.
- No se modificaron funcionalidades, pruebas ni casillas de OpenSpec. No corresponde un nuevo ciclo TDD.

## Integrante E — Ailén Villalba

### GraphQL Code Generator

**Herramientas e intervención humana** — Codex asistió en la preparación de las pruebas TDD. ChatGPT ayudó a revisar los fixtures, la configuración y los comandos de validación. E corrigió y verificó manualmente los ciclos rojo y verde. Otro integrante aprobó la excepción de los tres usos de `any` en los helpers de suscripciones del archivo autogenerado y verificó la integración en Docker.

**Resultado registrado** — El RED `cb5358e` tuvo cinco fallos esperados por la ausencia del script de generación. El GREEN `d0e395b` obtuvo 5/5 pruebas para CA-1 a CA-5. Pasaron la generación, la comprobación de sincronización y el typecheck estricto. En una validación posterior, el equipo informó desde Docker con Node 22.24.0 que aprobaron 175/175 en `npm test`, 295/295 en `test:todo`, 116/116 en `test:seguridad` y 37/37 controles críticos del checklist. Esos resultados corresponden a la rama de implementación de Codegen.

**Evidencia** — [Registro archivado de GraphQL Codegen](openspec/changes/archive/2026-12-18-graphql-codegen/tasks.md) e integración por PR #74 (`533e38e`).

### 2026-12-20 · Aislamiento de base-testing

**Herramienta utilizada** — OpenAI Codex con OpenSpec.

**Problema detectado** — Las pruebas unitarias con conexiones simuladas no eran suficientes para demostrar el aislamiento efectivo de PostgreSQL. Además, una conexión a origen_test no permite certificar todos los permisos sobre objetos internos de otras bases de datos.

**Propuesta del agente** — Implementar controles de configuración, identidad efectiva, privilegios, autorización mediante token y transacciones, acompañados de pruebas unitarias y de integración.

**Intervención humana** — Se revisaron los permisos del rol dedicado, se verificó la identidad mediante psql y se ejecutaron manualmente las pruebas contra PostgreSQL 16.16 local. Se distinguió la evidencia de aislamiento local de la validación pendiente en Docker.

**Decisión adoptada** — Mantener una base y un rol exclusivos de testing, exigir NODE_ENV=test y autorización previa, separar las pruebas destructivas mediante activación explícita y preservar el esquema GraphQL de producción.

**Resultado verificado** — Se aprobaron 129/129 pruebas específicas de base-testing y 8/8 pruebas de integración mediante npm run test:db con activación explícita de reset y seed. Se verificaron atomicidad, rollback, idempotencia e invalidación de sesiones. La validación efectiva en Docker permanece pendiente.

**Evidencia** — [Registro de tareas](openspec/changes/archive/2026-12-29-base-testing/tasks.md) · [Guía de testing](docs/base-testing.md).

---

### 2026-12-20 · Correcciones de base-testing

**Herramienta utilizada** — OpenAI Codex y ChatGPT.

**Problemas detectados** — La revisión Docker del integrante C
detectó permisos insuficientes para tablas temporales, datos
residuales tras la integración destructiva y ausencia de
preparar.sql dentro de la imagen de aplicación.

**Intervención humana** — Se revisaron las propuestas, se
aprobaron los criterios CA-16 a CA-20 y se supervisaron los
ciclos TDD sin relajar las restricciones de aislamiento ni
modificar las aserciones funcionales existentes.

**Decisión adoptada** — Conceder TEMPORARY exclusivamente sobre
origen_test al rol dedicado, reutilizar resetear y sembrar para
la limpieza final y copiar individualmente preparar.sql al
Dockerfile compartido.

**Resultado verificado** — 549/549 pruebas Vitest aprobadas,
typecheck, codegen:check y OpenSpec estricto satisfactorios.
El integrante C comunicó resultados favorables de la
revalidación Docker de las correcciones, sin aportar salidas
detalladas en esta instancia.

**Evidencia** — [PR #149](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/149) · [Registro de tareas](openspec/changes/archive/2026-12-29-base-testing/tasks.md).

---

### 2026-12-21 · Implementación y validación de Playwright E2E

**Herramienta utilizada** — OpenAI Codex con OpenSpec y ChatGPT.

**Solicitud y diagnóstico** — Implementar dos recorridos E2E reales, correspondientes a cliente y barista, con preparación automática, aislamiento de PostgreSQL y supervisión de procesos.

**Propuesta del agente** — Codex preparó las fases roja y verde de la infraestructura, los adaptadores de integración, las regresiones de CA-6 y los recorridos sobre las interfaces reales.

**Revisión humana** — Se exigió conservar las aserciones existentes, verificar el destino antes de escribir y confirmar la terminación de los procesos propios antes de liberar el bloqueo. Se rechazó habilitar permanentemente la reserva local.

**Decisión adoptada** — Utilizar PostgreSQL dedicado, Chromium real, reset y seed antes de cada recorrido y supervisión de procesos propios en Windows. La integración con el frontend se verificó primero en una rama temporal.

**Resultado verificado** — Los recorridos CA-11 y CA-12 aprobaron individualmente, juntos y en orden inverso.
En etapas previas se registraron 176 pruebas aisladas aprobadas. La regresión final obtuvo 846/846 pruebas Vitest y 307/308 pruebas funcionales, con el fallo preexistente del ping en Windows.

La batería de seguridad obtuvo 187/188 debido a una incompatibilidad del extractor de documentos GraphQL, comunicada al equipo. No se modificaron las pruebas para ocultar el fallo.

**Intervención humana** — Las ejecuciones reales, las comprobaciones de PostgreSQL, los merges y parte de la documentación se realizaron manualmente con asistencia de ChatGPT.

**Limitaciones** — Quedan pendientes la validación final de Docker, la regresión de seguridad y el cierre formal de OpenSpec.

**Evidencia** — [Validación local](docs/sesiones/ailen-playwright-e2e-validacion-local-final.md) · [Guía Playwright](docs/playwright-e2e.md) · [PR #164](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/164).

**Sesiones abreviadas de Codex:**

- [Especificación](docs/sesiones/ailen-spec-playwright-e2e-abreviada.md).
- [TDD rojo](docs/sesiones/ailen-tdd-playwright-e2e-infra-rojo-abreviada.md).
- [TDD verde](docs/sesiones/ailen-tdd-playwright-e2e-infra-verde-abreviada.md).
- [Integración](docs/sesiones/ailen-tdd-playwright-e2e-integracion-verde-chat-abreviada.md).
- [Supervisión de procesos](docs/sesiones/ailen-playwright-e2e-ca6-arbol-chat-abreviada.md).
- [Verificación de lectura](docs/sesiones/ailen-playwright-e2e-lectura-chat-abreviada.md).
- [Recorridos funcionales](docs/sesiones/ailen-playwright-e2e-recorridos-chat-abreviada.md).

Los originales completos se conservan localmente.
Las versiones abreviadas omiten bloques de actividad de herramientas.

---

### 2026-12-21 · Comparación experimental REST vs. GraphQL

**Herramienta utilizada** — ChatGPT.

**Solicitud y diagnóstico** — Realizar una comparación experimental entre la implementación REST del TP4 y la implementación GraphQL, utilizando el listado administrativo de pedidos.

**Propuesta del agente** — Utilizar dos worktrees independientes, versiones identificadas por commits, una instancia aislada de PostgreSQL y los mismos datos para ambas mediciones.

**Revisión humana** — Se verificaron las versiones comparadas, el aislamiento de la base de datos, la equivalencia de los pedidos y las peticiones registradas mediante Chrome DevTools.

**Decisión adoptada** — Documentar las mediciones reales sin modificar el código de la aplicación ni utilizar la base de datos habitual de desarrollo o testing.

**Resultado verificado** — Reducción de 10 a 3 peticiones HTTP y de 10,5 kB a 3,4 kB transferidos durante el recorrido administrativo observado. Ambas versiones recuperaron correctamente los mismos tres pedidos.

**Intervención humana** — Preparación del entorno aislado, ejecución de ambas versiones, inicio de sesión, captura de evidencias y comprobación posterior de los datos en PostgreSQL.

**Limitaciones** — Las mediciones corresponden a una ejecución local por versión, sin Docker. No constituyen un benchmark estadístico ni permiten atribuir toda la mejora exclusivamente al protocolo GraphQL.

**Evidencia** — [Comparación experimental REST vs. GraphQL](REST-VS-GRAPHQL.md) y [capturas de DevTools](docs/evidencias/rest-vs-graphql/).

---

### 2026-12-21 · Fixtures exclusivas para la adaptación de pruebas TP4
**Herramienta utilizada** — OpenAI Codex, OpenSpec y ChatGPT.

**Solicitud y diagnóstico** — Resolver la dependencia de usuarios compartidos y limpiezas generales detectada durante la adaptación de las pruebas de seguridad a GraphQL.

**Propuesta del agente** — Implementar un auxiliar reutilizable de usuarios exclusivos, utilizando las guardas y conexiones de la infraestructura de testing existente.

**Revisión humana** — Se exigió verificar la propiedad antes de eliminar registros, rechazar colisiones, validar privilegios antes de escribir y conservar los errores originales y de limpieza.

**Decisión adoptada** — Separar la infraestructura de testing, correspondiente al integrante E, de la adaptación de los casos de seguridad, correspondiente al integrante C.

**Resultado verificado** — Fase roja con 12 pruebas fallidas y 1 aprobada. Fase verde con 13/13 pruebas aprobadas. Regresión Vitest de 859/859 pruebas. Validación manual satisfactoria con PostgreSQL real, sin reset ni seed y sin conexiones residuales.

**Intervención humana** — Revisión de las aserciones, autorización de las fases TDD, comprobación del entorno PostgreSQL y ejecución de las verificaciones reales desde Git Bash con asistencia de ChatGPT.

**Limitaciones** — La adaptación de las suites de seguridad, su regresión conjunta y la validación Docker permanecen pendientes.

**Evidencia** — [Documentación del auxiliar](docs/testing-fixtures-exclusivas.md) · Commits `12eb565` y `3cbcf53`.

**Sesión de Codex** — [Implementación TDD de fixtures exclusivas](docs/sesiones/ailen-tdd-testing-fixtures-exclusivas-abreviada.md).

El original completo se conserva localmente. La versión abreviada omite los bloques de actividad de herramientas.

## 2026-12-21 · Integrante E (Ailén Villalba) · Especificación de migración de tests funcionales TP4

**Herramienta utilizada** — OpenAI Codex, OpenSpec y ChatGPT.

**Solicitud y diagnóstico** — Auditar las pruebas funcionales originales del TP4 REST y determinar su equivalencia con las pruebas GraphQL existentes, identificando aserciones y comportamientos pendientes de migración.

**Propuesta del agente** — Elaborar una especificación OpenSpec con una matriz individual de trazabilidad de los 28 casos originales y siete criterios de aceptación para completar las ocho pruebas con cobertura pendiente.

**Revisión humana** — Se contrastaron los tests originales, las suites GraphQL, las especificaciones aprobadas y las decisiones de diseño. Se exigió preservar los roles, los precios originales, los importes de pedidos, la privacidad y el aislamiento de los datos.

**Decisión adoptada** — Completar primero la especificación, conservar las regresiones REST durante la transición y separar los cambios de infraestructura y seguridad que requieran coordinación con otros integrantes.

**Hallazgo adicional** — Se identificó una incidencia preexistente en la limpieza de las regresiones REST CA-19 y CA-20 de pedidos, cuyos selectores no cumplen la identificación exclusiva por ID establecida en `limpieza-pedidos-test`. Su resolución queda pendiente de un cambio independiente.

**Resultado verificado** — Auditoría estática de 28 casos: 17 equivalencias GraphQL existentes, ocho casos pendientes y tres contratos HTTP conservados. Se generaron `proposal.md`, `design.md`, `tasks.md` y una especificación con siete criterios de aceptación. La validación estricta de OpenSpec fue satisfactoria.

**Intervención humana** — Definición del alcance, revisión de la trazabilidad, autorización de la continuación exclusiva en SDD y exigencia de mantener los bloqueos de aislamiento y limpieza.

**Limitaciones** — No se ejecutaron pruebas funcionales ni de seguridad, no se modificó código de producción y no se utilizaron PostgreSQL ni Docker durante esta etapa. La implementación queda condicionada a la aprobación grupal y a la resolución de los bloqueos documentados.

**Evidencia** — [Especificación de migración funcional](openspec/changes/archive/2026-12-29-migracion-tests-funcionales-tp4/).

**Sesión de Codex** — [Especificación SDD de migración de tests funcionales TP4](docs/sesiones/ailen-spec-migracion-tests-funcionales-tp4-abreviada.md).

El original completo se conserva localmente. La versión abreviada omite los bloques de actividad de herramientas.


## 2026-12-21 · Integrante E (Ailén Villalba) · Especificación de corrección de limpieza de pedidos

**Herramienta utilizada** — OpenAI Codex, OpenSpec y ChatGPT.

**Solicitud y diagnóstico** — Resolver una incidencia preexistente detectada durante la auditoría de migración de los tests funcionales del TP4. Los casos CA-19 y CA-20 de `tests/pedidos.test.ts` realizan eliminaciones por cliente o mesa, contradiciendo el requisito de limpieza exclusiva por ID establecido en `limpieza-pedidos-test`.

**Propuesta del agente** — Elaborar un cambio OpenSpec independiente que permita registrar tempranamente los IDs devueltos por la API, acreditar la propiedad de los pedidos, realizar limpiezas parametrizadas y preservar los errores originales. Diseñar una estrategia TDD mediante dobles controlados en memoria, sin ejecutar los selectores de borrado inseguros contra PostgreSQL real.

**Revisión humana** — Se revisaron los contratos existentes, la conservación de las aserciones funcionales, los casos de respuesta inesperada, la preservación de registros anteriores y la compatibilidad estructural con la infraestructura de testing.

**Decisión adoptada** — Reutilizar la capability `limpieza-pedidos-test`, incorporando los criterios CA-4 a CA-10 mediante un cambio independiente. Conservar las regresiones REST hasta su retiro aprobado y mantener el bloqueo de las ejecuciones afectadas hasta integrar ambas correcciones.

**Resultado verificado** — Se generaron `proposal.md`, `design.md`, `tasks.md` y el delta de especificación correspondiente. La validación estricta de OpenSpec fue satisfactoria. No se constató pérdida efectiva de datos.

**Intervención humana** — Coordinación con el integrante A, definición del alcance, revisión de los artefactos, verificación de la infraestructura disponible y exigencia de preservar el aislamiento y los errores funcionales.

**Limitaciones** — No se ejecutaron pruebas funcionales ni de seguridad, no se accedió a PostgreSQL, no se utilizó Docker y no se modificó código de producción ni tests existentes. La implementación y las verificaciones reales quedan condicionadas a la aprobación e integración de la especificación y a la acreditación de las garantías de aislamiento.

**Evidencia** — [Especificación de corrección de limpieza de pedidos](openspec/changes/archive/2026-12-29-correccion-limpieza-pedidos-test/).

**Sesión de Codex** — [Especificación SDD de corrección de limpieza de pedidos](docs/sesiones/ailen-spec-correccion-limpieza-pedidos-test-abreviada.md).

El original completo se conserva localmente. La versión abreviada omite los bloques de actividad de herramientas.

## 2026-12-21 · Integrante E (Ailén Villalba) · Especificación de reserva exclusiva del entorno de testing

**Herramienta utilizada** — OpenAI Codex, OpenSpec y ChatGPT.

**Solicitud y diagnóstico** — Resolver la dependencia de aislamiento continuo detectada en CA-10 de la corrección de limpieza de pedidos y compartida con la falla 30 y la adaptación de las pruebas de seguridad del TP4.

**Propuesta del agente** — Definir una capacidad reutilizable de reserva exclusiva mediante un supervisor por destino, acreditación previa a la carga de la aplicación, comprobación de conexiones efectivas y cierre supervisado.

**Revisión humana** — Se revisaron los criterios de aislamiento, las responsabilidades de los runners y consumidores, la compatibilidad con Playwright y Vitest y las condiciones de recuperación ante pérdida de garantías.

**Decisión adoptada** — Separar la infraestructura de reserva exclusiva de las implementaciones funcionales y de seguridad, reutilizando los mecanismos existentes cuando corresponda. Mantener bloqueadas las ejecuciones que no puedan acreditar las garantías requeridas.

**Resultado verificado** — Se generaron los cuatro artefactos OpenSpec y catorce criterios de aceptación. La validación estricta de OpenSpec fue satisfactoria.

**Intervención humana** — Coordinación con el integrante C, delimitación de responsabilidades, definición del alcance y revisión de los documentos generados.

**Limitaciones** — No se modificó código de producción ni pruebas existentes. No se ejecutaron suites, PostgreSQL ni Docker. La implementación y las verificaciones operativas quedan condicionadas a las aprobaciones y garantías de aislamiento correspondientes.

**Evidencia** — [Especificación de reserva exclusiva de testing](openspec/changes/archive/2026-12-29-reserva-exclusiva-testing).

**Sesión de Codex** — [Especificación SDD de reserva exclusiva de testing](docs/sesiones/ailen-spec-reserva-exclusiva-testing-abreviada.md).

El original completo se conserva localmente. La versión abreviada omite los bloques de actividad de herramientas.

## 2026-12-21 · Integrante E (Ailén Villalba) · Especificación de fixtures de usuario con UUID externo

**Herramienta utilizada** — OpenAI Codex, OpenSpec y ChatGPT.

**Solicitud y diagnóstico** — Resolver la incompatibilidad contractual entre conUsuarioExclusivo y el diseño aprobado de la falla 30, que requiere una marca UUID común por caso y rol.

**Propuesta del agente** — Incorporar un tercer argumento opcional `{ uuid }`, conservando la generación aleatoria existente cuando no se proporciona y manteniendo las garantías de propiedad, colisiones, recuperación y limpieza.

**Revisión humana** — Se revisaron la interfaz propuesta, las restricciones del username, la retrocompatibilidad y la separación de responsabilidades con la reserva exclusiva de testing.

**Decisión adoptada** — Ampliar la capability `testing-infrastructure` mediante un cambio OpenSpec independiente, sin implementar los escenarios de seguridad correspondientes al integrante C.

**Resultado verificado** — Se generaron cuatro artefactos OpenSpec con nueve criterios de aceptación, CA-14 a CA-22. La validación estricta de OpenSpec fue satisfactoria.

**Intervención humana** — Coordinación con el integrante C, delimitación del alcance y revisión de la propuesta y sus garantías de aislamiento.

**Limitaciones** — No se modificó código ni pruebas existentes. No se ejecutaron suites, PostgreSQL ni Docker. La implementación queda condicionada a la aprobación grupal.

**Evidencia** — [Especificación de fixtures de usuario con UUID externo](openspec/changes/fixtures-usuario-uuid-externo/).

**Sesión de Codex** — [Especificación SDD de fixtures con UUID externo](docs/sesiones/ailen-spec-fixtures-usuario-uuid-externo-abreviada.md).

El original completo se conserva localmente. La versión abreviada omite los bloques de actividad de herramientas.

## 2026-12-21 · Integrante E (Ailén Villalba) · Actualización del README final

**Herramienta utilizada** — ChatGPT.

**Solicitud y diagnóstico** — Actualizar el README para documentar la API GraphQL, las operaciones disponibles y los niveles de pruebas del proyecto.

**Propuesta del agente** — Incorporar ejemplos de las queries y mutaciones, sus permisos, las operaciones exclusivas de testing y los requisitos de aislamiento.

**Revisión humana** — Se contrastaron los ejemplos con el SDL, los resolvers, las rutas de Express y los scripts de ejecución.

**Resultado verificado** — Se validaron estáticamente 29 operaciones distribuidas en nueve bloques GraphQL, sin errores. Se incorporó la evidencia funcional de `probarConexion` proporcionada por el integrante B.

**Intervención humana** — Edición manual de la documentación, validación de ejemplos y coordinación con el integrante A por el resolver pendiente de `variedades`.

**Limitaciones** — No se ejecutaron las operaciones restantes ni los tests integrales durante esta etapa. Se conserva la advertencia sobre las precondiciones de aislamiento.

**Evidencia** — [README actualizado](README.md).

## 2026-12-21 · Integrante E (Ailén Villalba) · Implementación TDD de fixtures de usuario con UUID externo

**Herramienta utilizada** — OpenAI Codex, OpenSpec y ChatGPT.

**Solicitud y diagnóstico** — Implementar la especificación aprobada en el PR #177, incorporando un UUID externo opcional al auxiliar `conUsuarioExclusivo` y conservando las garantías existentes de aislamiento y propiedad.

**Propuesta del agente** — Aplicar TDD mediante pruebas aisladas de los criterios CA-14 a CA-22. Incorporar la validación del UUID antes de adquirir una conexión, reutilizando el flujo existente de alta, recuperación y limpieza.

**Revisión humana** — Se revisaron los cambios, las pruebas, la retrocompatibilidad, las restricciones del UUID, las operaciones parametrizadas y la preservación de las guardas de seguridad.

**Decisión adoptada** — Conservar la implementación mínima, sin incorporar dependencias ni modificar consumidores existentes. Tras la revisión REFACTOR, se determinó que no eran necesarios cambios adicionales de código.

**Resultado verificado** — La fase RED registró 49 pruebas: 32 aprobadas y 17 fallidas, con fallos contractuales correspondientes a CA-15, CA-16 y CA-17. La suite preexistente conservó sus 13 pruebas aprobadas. Se registró el commit RED (`3fb0095`). Posteriormente, la fase GREEN obtuvo 50 pruebas aprobadas en dos suites de Vitest, sin fallos, y se registró el commit GREEN (`4dd1f5a`). La compilación TypeScript de Vitest y la validación estricta de OpenSpec fueron satisfactorias.

**Intervención humana** — Revisión de los cambios, ejecución manual de comandos, validación de las suites aisladas, creación de commits y actualización de la documentación.

**Limitaciones** — No se utilizó PostgreSQL real ni Docker durante estas verificaciones aisladas. Las verificaciones exigidas por AGENTS.md permanecen pendientes de ejecución en un entorno autorizado. La adopción en falla 30 corresponde al integrante C y requiere la acreditación de `reserva-exclusiva-testing`.

**Evidencia** — [Especificación aprobada](openspec/changes/fixtures-usuario-uuid-externo/), [pruebas aisladas](tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts) y [documentación del auxiliar](docs/testing-fixtures-exclusivas.md).

## 2026-12-22 · Integrante E (Ailén Villalba) · Implementación de reserva exclusiva del entorno de testing

**Herramienta utilizada** — OpenAI Codex, OpenSpec y ChatGPT.

**Solicitud y diagnóstico** — Implementar la infraestructura de reserva exclusiva necesaria para ejecutar pruebas de integración sobre un destino PostgreSQL privado, conservando las garantías de aislamiento y limpieza.

**Propuesta del agente** — Incorporar la identificación del destino, el registro persistente de reservas, el supervisor, la acreditación de procesos, el proveedor de conexiones reservado y el aprovisionamiento de un entorno Docker descartable.

**Revisión humana** — Se revisaron las propuestas y las pruebas aisladas, se exigió conservar las barreras ante incertidumbre y se limitó la primera integración operativa al caso CA-1 de catálogo de variedades proporcionado por el integrante A.

**Decisión adoptada** — Ejecutar un piloto específico en Docker Desktop con Ubuntu WSL 2, utilizando PostgreSQL privado, sin reset ni seed y sin modificar las bases de desarrollo existentes.

**Resultado verificado** — Se implementó la entrada operativa del piloto. Las verificaciones aisladas de la integración registraron 73/73 pruebas aprobadas, además de typecheck y git diff --check satisfactorios.

**Limitaciones** — Las pruebas aisladas no acreditan por sí mismas el ciclo operativo completo ni la adopción por las suites consumidoras.

**Evidencia** — [Especificación](openspec/changes/archive/2026-12-29-reserva-exclusiva-testing) · [Guía de testing](docs/base-testing.md) · Commits `c49a53b` y `77f5a26`.

---

## 2026-12-22 · Integrante E (Ailén Villalba) · Validación real del piloto CA-1 y corrección del drenaje

**Herramienta utilizada** — OpenAI Codex y ChatGPT.

**Solicitud y diagnóstico** — Validar el piloto de catálogo de variedades en Docker Desktop con Ubuntu WSL 2, previa autorización del integrante A y comprobación de las condiciones de aislamiento.

**Intervención humana** — Se preparó el entorno WSL 2, se verificaron el contexto Docker, los permisos del socket y el registro persistente, y se ejecutó manualmente el piloto autorizado.

**Resultado observado** — El participante CA-1 terminó exitosamente. Se acreditaron la sonda de solo lectura, el esquema, el catálogo vacío, la reserva y la identidad del participante. Sin embargo, la confirmación del drenaje posterior devolvió un resultado negativo. El supervisor conservó la marca y los recursos privados.

**Propuesta del agente** — Codex identificó como causa probable la permanencia de un proceso auxiliar de esbuild asociado a tsx. Se incorporó el cierre de su servicio y una espera acotada de hasta 500 ms para comprobar nuevamente los procesos existentes.

**Decisión adoptada** — Mantener la exigencia de ausencia de procesos adicionales y la comprobación obligatoria de backends. Ante cualquier incertidumbre, conservar la reserva sin habilitar una liberación automática.

**Resultado de la corrección** — Aprobaron 50/50 pruebas aisladas, npm run typecheck y git diff --check. La corrección se registró en el commit `6d07956`.

**Limitaciones** — La causa del proceso adicional no se confirmó directamente durante el incidente. La recuperación autorizada de la reserva retenida y la segunda ejecución real permanecen pendientes. No se considera acreditado el ciclo completo del piloto.

**Evidencia** — [Guía de testing](docs/base-testing.md) · [Control del piloto](scripts/testing/control-piloto-docker.ts) · [Pruebas de regresión](tests/vitest/reserva-canal-control-piloto.vitest.test.ts) · Commit `6d07956`.

---

### 2026-12-22 · Integrante E (Ailén Villalba) · Corrección TDD del drenaje del piloto de reserva exclusiva

**Herramienta utilizada** — ChatGPT, con implementación manual y sin utilizar Codex.

**Problema detectado** — Durante la segunda ejecución del piloto Docker de CA-1 de catálogo de variedades, el participante finalizó correctamente, pero el supervisor no pudo confirmar el drenaje de los procesos. La infraestructura conservó preventivamente la marca de reserva y el proyecto privado.

**Propuesta del agente** — Investigar el comportamiento del proceso auxiliar de esbuild utilizado por tsx. Mediante una comprobación controlada en WSL se observó que, después de solicitar su detención, podía permanecer registrado como proceso zombie. Se propuso distinguir los procesos terminados de aquellos activos o cuyo estado no pudiera acreditarse.

**Intervención humana** — La integrante E ejecutó las comprobaciones de diagnóstico, revisó los resultados, incorporó las regresiones RED antes de modificar la implementación y verificó manualmente la corrección GREEN. El integrante A autorizó el descarte exclusivo del segundo proyecto retenido, la recuperación supervisada de su marca y la posterior repetición del piloto.

**Decisión adoptada** — Consultar el estado de los procesos mediante `/proc/<pid>/stat` y considerar terminado únicamente un proceso zombie cuya identidad pueda verificarse. Los procesos activos, estados desconocidos, errores de lectura e identidades inconsistentes continúan impidiendo la confirmación del drenaje. Se conservaron las restantes garantías de cierre y reserva exclusiva.

**Resultado verificado** — En RED se obtuvieron 8 pruebas aprobadas y 1 fallida esperada. En GREEN se aprobaron las 9 pruebas específicas del drenaje. Las regresiones de aislamiento y cierre registraron inicialmente 30 pruebas aprobadas y 1 timeout correspondiente a CA-14. La reejecución individual de CA-14 con un timeout de 30000 ms resultó satisfactoria, sin modificar permanentemente las pruebas. En total se aprobaron los 40 casos verificados. También pasaron `npm run typecheck` y `git diff --check` sobre el archivo modificado.

**Limitaciones** — La presencia del proceso zombie fue reproducida en WSL, pero todavía no se confirmó como causa del fallo dentro de Docker. La recuperación de la segunda reserva y la tercera ejecución real del piloto permanecen pendientes. Durante esta corrección no se ejecutaron Docker, PostgreSQL, reset ni seed. Las ejecuciones generales contra PostgreSQL continúan bloqueadas.

**Evidencia** — Commit RED `afe63b6` · [Pruebas del canal y drenaje del piloto](tests/vitest/reserva-canal-control-piloto.vitest.test.ts) · [Implementación del control piloto](scripts/testing/control-piloto-docker.ts) · [Pruebas de aislamiento](tests/vitest/reserva-aislamiento.vitest.test.ts) · [Pruebas de cierre](tests/vitest/reserva-cierre.vitest.test.ts).

---

### 2026-12-22 · Integrante E (Ailén Villalba) · Validación operativa y cierre del piloto de reserva exclusiva

**Herramienta utilizada** — ChatGPT, con ejecución y verificación manual de los procedimientos operativos, sin utilizar Codex.

**Problema detectado** — Las dos primeras ejecuciones del piloto completaron correctamente el caso funcional CA-1 de catálogo de variedades, pero no consiguieron confirmar el drenaje de los procesos. La infraestructura conservó preventivamente las reservas y los proyectos privados correspondientes.

**Propuesta del agente** — Recuperar exclusivamente los proyectos retenidos mediante el procedimiento supervisado aprobado, verificar la identidad y ausencia de actividad de sus recursos y repetir el piloto después de incorporar la corrección TDD del drenaje de procesos zombie.

**Intervención humana** — El integrante A autorizó expresamente el descarte y la recuperación de los proyectos retenidos, así como la repetición del piloto. La integrante E verificó manualmente la identidad del daemon, los contenedores, las redes, los volúmenes, las marcas persistentes y la ausencia de actividad de clientes. También comprobó que los recursos ajenos al piloto permanecieran intactos.

**Decisión adoptada** — Mantener las garantías de reserva exclusiva y recuperación supervisada, sin eliminar manualmente las marcas ni flexibilizar las condiciones de cierre. Ejecutar nuevamente el caso CA-1 sobre una instancia privada y descartable de PostgreSQL mediante Docker Desktop y WSL 2.

**Resultado verificado** — Las dos recuperaciones supervisadas finalizaron con estado `liberada` y sin marcas restantes. La tercera ejecución del piloto aprobó el caso `CA-1: devuelve variedades distintas con descripción`, con código de salida 0. La inspección posterior confirmó que el registro de reservas estaba vacío y que no permanecían contenedores, redes ni volúmenes del piloto. Los seis contenedores ajenos al proyecto conservaron sus identificadores y permanecieron funcionando.

**Limitaciones** — La validación operativa corresponde exclusivamente al caso piloto CA-1. No implica la habilitación automática de las suites generales contra PostgreSQL ni acredita todavía la adopción efectiva de la reserva exclusiva por los casos CA-19 y CA-20 de pedidos. No se ejecutaron reset ni seed.

**Evidencia** — Commit RED `afe63b6` · Commit GREEN `543eabc` · Documentación de la corrección `3d73a5a` · [Control del piloto](scripts/testing/control-piloto-docker.ts) · [Supervisor de cierre](scripts/testing/cierre-reserva.ts) · [Entrada operativa del piloto](scripts/testing/entrada-piloto-docker.ts) · [Caso de integración de catálogo](tests/integration/catalogo-variedades.integration.test.ts).

---

### 2026-12-22 · Integrante E (Ailén Villalba) · Implementación TDD de la adopción de reserva exclusiva para pedidos

**Herramienta utilizada** — OpenAI Codex con razonamiento Medium y ChatGPT para la delimitación del alcance y revisión de los resultados.

**Problema detectado** — La limpieza individual de CA-19 y CA-20 contaba con validaciones aisladas, pero todavía requería conectar el transporte PostgreSQL efectivo y garantizar la selección exclusiva de los casos, evitando la ejecución de los hooks históricos.

**Propuesta del agente** — Acreditar el rechazo SQL mediante ErrorResponse y ReadyForQuery con estado E de la misma conexión, conectar el participante reservado de pedidos y excluir el grupo histórico durante la selección autorizada.

**Intervención humana** — La integrante E delimitó la implementación según las especificaciones aprobadas, autorizó los commits RED y GREEN por separado, revisó los archivos modificados y exportó la sesión de Codex.

**Decisión adoptada** — Mantener la incertidumbre cuando no exista evidencia suficiente del rechazo SQL, preservar las garantías de reserva exclusiva y ejecutar únicamente CA-19 y CA-20 mediante el participante reservado. No modificar la aplicación, el esquema GraphQL, los auxiliares compartidos ni las selecciones generales del runner.

**Resultado verificado** — El commit RED registró dos fallos esperados y dos escenarios inicialmente verdes. En GREEN se aprobaron 139 pruebas aisladas, npm run typecheck y git diff --check.

**Limitaciones** — La validación se realizó exclusivamente mediante dobles aislados. El participante de pedidos todavía no está registrado en un perfil operativo autorizado. Permanece pendiente acreditar la ejecución real y el drenaje de sus recursos. No se ejecutaron PostgreSQL, Docker, reset ni seed durante esta implementación.

**Evidencia** — Commit RED `37e450c` · Commit GREEN `a0a733a` · [Sesión de Codex](docs/sesiones/ailen-tdd-adopcion-reserva-pedidos-operativa.md) · [Transporte PostgreSQL reservado](scripts/testing/transporte-postgres-reservado.ts) · [Participante reservado de pedidos](scripts/testing/participante-pedidos.ts).

---

### 2026-12-22 · Integrante E (Ailén Villalba) · Conexión operativa del perfil reservado de pedidos

**Herramienta utilizada** — OpenAI Codex con razonamiento Medium y ChatGPT para la delimitación del alcance y revisión de resultados.

**Problema detectado** — El participante reservado de CA-19 y CA-20 estaba implementado, pero el perfil operativo Docker únicamente admitía el piloto de catálogo.

**Propuesta del agente** — Reutilizar el supervisor, controlador y transporte existentes, incorporar una selección explícita de pedidos, preparar exclusivamente el producto requerido y acreditar el aislamiento y cierre del listener HTTP de Supertest.

**Intervención humana** — Los integrantes A y C autorizaron expresamente la validación de CA-19 y CA-20 mediante Docker Desktop con WSL 2, bajo reserva exclusiva, aislamiento y cierre supervisado. La integrante E delimitó el alcance y autorizó los commits RED y GREEN por separado.

**Decisión adoptada** — Conservar el recorrido de catálogo, exigir una constancia específica para pedidos, preparar únicamente el Muffin de chocolate requerido y restringir Supertest a puertos efímeros de 127.0.0.1 dentro del contenedor. Mantener la barrera ante pérdida de acreditación, sin reset, seed ni modificaciones a los auxiliares compartidos.

**Resultado verificado** — RED con dos fallos reproducidos. GREEN con 142 regresiones aisladas aprobadas, typecheck y git diff --check. Node 22 ejecutó la selección original de CA-19 y CA-20 con E/S simulada, omitiendo los cinco casos históricos y sus hooks y preservando las filas ajenas simuladas.

**Limitaciones** — No se ejecutaron Docker ni PostgreSQL real durante esta implementación. Permanece pendiente acreditar la custodia efectiva, la ejecución REST real, la limpieza individual y el cierre supervisado de listeners, pools, procesos y conexiones PostgreSQL en WSL 2.

**Evidencia** — Commit RED `da48820` · Commit GREEN `624ad21` · [Sesión de Codex](docs/sesiones/ailen-tdd-perfil-docker-pedidos.md) · [Documentación del perfil y comando autorizado](docs/base-testing.md).

---

### 2026-12-22 · Integrante E (Ailén Villalba) · Corrección TDD del bloqueo durante el cierre del participante reservado de pedidos

**Herramienta utilizada** — OpenAI Codex con razonamiento Medium y ChatGPT para la revisión de evidencias y coordinación de la recuperación.

**Problema detectado** — El primer piloto real de CA-19 y CA-20 no confirmó la finalización del participante y dejó bloqueado el proceso del host. La reserva persistente se conservó ante la incertidumbre.

**Propuesta del agente** — Separar la observación de la salida del participante del cierre de sus canales, acotar la espera de drenaje y liberar los recursos locales del transporte ante pérdida de comunicación.

**Intervención humana** — La integrante E inspeccionó los procesos y recursos Docker, verificó el aislamiento del proyecto privado, realizó su descarte autorizado y recuperó la marca mediante el supervisor. Autorizó los commits RED y GREEN por separado.

**Decisión adoptada** — Mantener la barrera persistente ante cualquier cierre incierto, sin declarar éxito por una salida parcial ni eliminar recursos ajenos.

**Resultado verificado** — Dos regresiones reproducidas en RED y 66 pruebas pertinentes aprobadas en GREEN. También se aprobaron typecheck y git diff --check. El siguiente piloto real consiguió finalizar el controlador y el proceso del host sin intervención forzada, aunque todavía no confirmó la finalización del participante.

**Limitaciones** — La corrección resolvió el bloqueo observado en el host, pero no la causa completa del bloqueo del participante. Se conservó la marca y se realizó una nueva recuperación supervisada.

**Evidencia** — Commit RED `59da0ef` · Commit GREEN `3767912` · [Sesión de Codex](docs/sesiones/ailen-tdd-cierre-participante-pedidos.md).

---

### 2026-12-22 · Integrante E (Ailén Villalba) · Corrección TDD de la finalización del participante reservado de pedidos

**Herramienta utilizada** — OpenAI Codex con razonamiento Medium y ChatGPT para la revisión del alcance y del diff.

**Problema detectado** — Los casos originales y los hooks de limpieza finalizaban, pero node:test esperaba beforeExit para cerrar su stream. El canal IPC referenciado impedía alcanzar ese evento.

**Propuesta del agente** — Mantener operativo el IPC sin retener el event loop durante la espera del stream y exigir una confirmación explícita de finalización del trabajo, independiente de la salida natural del proceso.

**Intervención humana** — La integrante E autorizó la reproducción aislada del defecto, revisó los commits RED y GREEN, verificó el diff de implementación y exportó la sesión.

**Decisión adoptada** — Aplicar una corrección focalizada en el participante y controlador de pedidos, sin modificar la aplicación, los auxiliares compartidos, las aserciones originales ni las selecciones generales del runner.

**Resultado verificado** — Tres regresiones fallaron en RED sobre 3767912. En GREEN se aprobaron 77 regresiones pertinentes con Node 22, npm run typecheck y git diff --check. Se conservaron los setupFiles de Vitest y se utilizó envFile: false.

**Limitaciones** — Las pruebas de esta etapa fueron aisladas. La acreditación operativa se realizó posteriormente mediante el piloto autorizado en WSL 2.

**Evidencia** — Commit RED `d053e18` · Commit GREEN `05eb5e6` · [Sesión de Codex](docs/sesiones/ailen-tdd-finalizacion-real-pedidos.md) · [Participante](scripts/testing/participante-pedidos.ts) · [Controlador](scripts/testing/control-piloto-docker.ts).

---

### 2026-12-22 · Integrante E (Ailén Villalba) · Validación operativa exitosa de CA-19 y CA-20 bajo reserva exclusiva

**Herramienta utilizada** — ChatGPT para la revisión de evidencias y asistencia operativa. Docker Desktop, Ubuntu WSL 2 y Node 22 para la ejecución real.

**Problema detectado** — Era necesario acreditar que las correcciones aisladas permitían completar el recorrido real de pedidos, incluyendo la limpieza individual y el cierre supervisado.

**Propuesta del agente** — Ejecutar exclusivamente el perfil privado y descartable autorizado por A y C, verificar la identidad del daemon, la custodia, el registro persistente y la conservación de los recursos ajenos.

**Intervención humana** — La integrante E sincronizó el commit 05eb5e6, verificó las condiciones previas, ejecutó el piloto autorizado y comprobó el estado posterior de contenedores, redes, volúmenes y registro persistente.

**Decisión adoptada** — Considerar acreditado únicamente el recorrido autorizado de CA-19 y CA-20, sin extender la autorización a otros consumidores ni levantar el bloqueo general de PostgreSQL.

**Resultado verificado** — El piloto informó "CA-19 y CA-20 de pedidos" y finalizó con código de salida 0. Los recursos privados fueron eliminados, el registro persistente quedó vacío y se conservaron los seis contenedores ajenos, sus redes y volúmenes. La comprobación final del 2026-12-23 a las 02:15:40 UTC confirmó el commit 05eb5e6b8d6e6f33dfbb3ca31e08dabbc05ce910, el repositorio limpio y la identidad del daemon autorizado.

**Limitaciones** — No se ejecutaron reset ni seed. Esta evidencia no acredita la falla 30, otros consumidores, las suites generales ni el perfil local. La integración mediante PR revisado y las verificaciones generales autorizadas permanecen pendientes.

**Evidencia** — Commit `05eb5e6` · [Entrada operativa](scripts/testing/entrada-piloto-docker.ts) · [Documentación del perfil](docs/base-testing.md).

## 2026-12-21 · Integrante A (Alesio Fabián Cragno) · Implementación parcial SDD/TDD de catálogo de variedades

**Herramienta utilizada** — OpenAI Codex con OpenSpec.

**Solicitud y diagnóstico** — Completar `Query.variedades`. El SDL declaraba la consulta, pero faltaba el resolver que necesitaba `frontend-admin` para recuperar productos y variedades juntos en `ConsultarProductosAdmin`. La consulta de variedades había quedado fuera del alcance original de `catalogo-productos`.

**Propuesta del agente** — Elaborar la especificación y aplicar un ciclo RED/GREEN focalizado. En RED, los seis casos fallaron por la ausencia del resolver. En ambas selecciones de CA-5, se comprobó que el error saneado por sí solo no bastaba porque el servicio no había sido invocado.

**Revisión humana** — Los cinco criterios de aceptación se aprobaron mediante el PR #180 (revisión `05cf971`). Se autorizó por separado el trabajo de RED y GREEN en el entorno aislado.

**Decisión adoptada** — Una variedad persistida desconocida se trata como una inconsistencia de datos y produce `INTERNAL_SERVER_ERROR` con el mensaje saneado «Error interno.». En GREEN se implementó el resolver público con una sola llamada a `catalogo.variedades()` por resolución y una guarda de claves propias de `NOTAS_ORIGEN`.

**Resultado verificado** — Pasaron los seis casos nuevos y las 64 regresiones focalizadas. Vitest en Windows registró 1189/1200 pruebas y dos cierres inesperados de workers. La verificación posterior en Docker Linux aprobó 1200/1200 pruebas y 61/61 archivos. Pasaron `npm run typecheck`, `npm run codegen:check` y la validación estricta de OpenSpec.

**Intervención humana** — El 2026-12-21 se acordó con el integrante E conservar la implementación y las pruebas aisladas aprobadas. Las verificaciones con PostgreSQL real y la regresión integral se postergaron hasta completar la migración de tests funcionales y definir el procedimiento de reserva exclusiva.

**Limitaciones** — El seguimiento de OpenSpec permanece en 6/14 tareas. CA-1 conserva evidencia aislada y queda pendiente de verificación integral con PostgreSQL. No hubo escrituras en PostgreSQL.

**Evidencia** — [Seguimiento de catálogo de variedades](openspec/changes/archive/2026-12-31-catalogo-variedades/tasks.md).

**Sesión de Codex** — [Implementación parcial SDD/TDD de catálogo de variedades](docs/sesiones/2026-12-21-implementacion-sdd-tdd-catalogo-variedades-abreviada.md).

El original completo se conserva localmente fuera del repositorio.

---

### 2026-12-23 · Integrante E (Ailén Villalba) · Especificación de adopción de reserva para la migración funcional del TP4

**Herramienta utilizada** — ChatGPT, con revisión humana y comprobaciones manuales mediante Git Bash y OpenSpec.

**Problema detectado** — Los siete casos funcionales complementarios preparados en el commit aba2439 requieren una integración operativa que no está autorizada automáticamente por los pilotos de catálogo y pedidos. Existe además una incompatibilidad entre la fachada de conexiones reservadas y las comprobaciones del auxiliar de usuarios exclusivos.

**Propuesta del agente** — Redactar un cambio OpenSpec independiente que reutilice la infraestructura existente y establezca requisitos de acreditación, preparación, usuarios exclusivos, sesiones, HTTP GraphQL, propiedad de pedidos, limpieza transaccional, selección y cierre supervisado.

**Intervención humana** — Se proporcionaron los contratos vigentes, se creó una rama independiente desde origin/dev y se realizaron las comprobaciones manuales de estructura y validación estricta.

**Decisión adoptada** — Mantener la adopción separada de la implementación funcional, preservar las aserciones originales y someter la propuesta a revisión del equipo antes de implementar. No ampliar automáticamente las autorizaciones existentes ni modificar contratos compartidos sin acuerdo.

**Resultado verificado** — Se prepararon cuatro documentos OpenSpec con diez criterios de aceptación, ocho decisiones técnicas y veinticuatro tareas. La validación mediante openspec validate adopcion-reserva-migracion-funcional-tp4 --strict resultó favorable.

**Limitaciones** — La especificación todavía requiere aprobación. No se ejecutaron pruebas funcionales, PostgreSQL, Docker, reset ni seed. La interfaz definitiva y la integración al runner permanecen pendientes de acuerdo.

**Evidencia** — [Especificación de adopción](openspec/changes/archive/2026-12-29-adopcion-reserva-migracion-funcional-tp4/), revisión base 5f7aedd y preparación funcional aba2439. No se utilizó una sesión nueva de Codex.

---

### 2026-12-23 · Integrante E (Ailén Villalba) · Usuarios exclusivos bajo reserva compartida

**Herramienta utilizada** — Codex, con razonamiento Medium, y ChatGPT para coordinación, revisión humana asistida y control del alcance.

**Problema detectado** — El auxiliar `conUsuarioExclusivo` dependía de `pool.options` y de propiedades de conexiones que la fachada reservada no expone. Esta incompatibilidad impedía utilizar los usuarios exclusivos desde las pruebas que requieren la infraestructura de reserva, incluidas las pendientes del integrante C.

**Propuesta del agente** — Adaptar la fixture al proveedor reservado mediante un acceso interno vinculado al pool efectivamente instalado, conservando la firma pública, el UUID externo y las garantías históricas de propiedad y limpieza.

**Intervención humana** — Se coordinó con el integrante C el contrato compartido y se priorizó esta implementación, conservando mediante stash el trabajo RED de migración funcional TP4. Se revisaron las regresiones y los cambios de implementación antes de cada commit.

Durante la revisión del GREEN original se detectó que el acceso a consultas podía conservarse y reutilizarse después de finalizar el callback autorizado. Se solicitó una revisión focalizada al agente, que confirmó la incompatibilidad. Se exigieron dos regresiones adicionales antes de implementar la corrección.

**Decisión adoptada** — Reutilizar las guardas, acreditaciones y mecanismos de retención existentes, sin fabricar metadatos ni introducir un segundo sistema de supervisión. Limitar el acceso a consultas a la duración de cada fase mediante un indicador independiente invalidado en `finally`.

Se preservó el recorrido histórico únicamente cuando no existe un proveedor reservado instalado. No se ampliaron las responsabilidades de E a los consumidores específicos de seguridad del integrante C.

**Resultado verificado** — El RED original obtuvo 9 fallos esperados y 99 regresiones históricas aprobadas. El GREEN original obtuvo 116 pruebas aprobadas.

Las dos regresiones focalizadas posteriores confirmaron que era posible adquirir conexiones y despachar consultas fuera de la fase autorizada. Tras la corrección, la selección conjunta obtuvo 118 pruebas aprobadas y 0 fallidas.

Los chequeos de tipos general y de Vitest, así como `git diff --check`, finalizaron correctamente.

**Limitaciones** — La evidencia corresponde a pruebas aisladas con puertos simulados, entorno saneado, `envFile: false`, bloqueo de red y guarda de PostgreSQL. No se ejecutaron PostgreSQL, Docker ni baterías generales.

La corrección impide iniciar consultas después del cierre de la fase. Las operaciones previamente iniciadas permanecen bajo las guardas existentes.

Quedan pendientes los contratos compartidos de sesiones, la admisión reservada de seguridad, las selecciones persistentes de CSRF y la validación operativa autorizada. No se marcaron tareas OpenSpec como completadas.

**Evidencia** — Commits `9c313a4` (RED original), `8fc8e61` (GREEN original) y `f189e68` (RED focalizado), junto con el commit GREEN definitivo de esta rama.

Sesión exportada: [ailen-tdd-usuarios-exclusivos-reservados.md](docs/sesiones/ailen-tdd-usuarios-exclusivos-reservados.md).

---

### 2026-12-23 · Integrante E (Ailén Villalba) · TDD de sesiones propias reservadas

**Herramienta utilizada** — Codex, con razonamiento Medium, y ChatGPT para la revisión humana y coordinación del alcance.

**Problema detectado** — La fixture `conUsuarioExclusivo` permitía eliminar al usuario de prueba sin acreditar previamente la retirada de sus sesiones. Esto podía dejar sesiones residuales, incluso cuando se perdía la respuesta del login.

**Propuesta del agente** — Reutilizar el almacén real de sesiones y las garantías de propiedad de la fixture reservada, sin modificar la autenticación productiva ni depender de las cookies recibidas.

**Intervención humana** — Se revisaron el middleware de sesiones, el servicio de autenticación, la fixture, las regresiones RED, la restauración global de mocks y el diff GREEN. Se exigió comprobar todas las identidades antes de eliminar sesiones, preservar las ajenas y verificar la ausencia de residuos antes de la baja SQL.

**Decisión adoptada** — Incorporar exclusivamente al recorrido reservado la retirada de sesiones acreditadas mediante ID y username. Ante identidades contradictorias, retener la barrera por propiedad dudosa. Ante residuos o limpieza incierta, impedir la baja del usuario y retener la barrera por limpieza pendiente. Se conservaron la firma, el UUID externo, el recorrido histórico y la agregación de errores.

**Resultado verificado** — RED auténtico con 5 pruebas fallidas, 2 aprobadas y 9 omitidas por selección. GREEN con 6 regresiones focalizadas aprobadas y 123 pruebas aprobadas en 9 suites aisladas. Ambos chequeos de tipos y `git diff --check` finalizaron correctamente. Las regresiones del RED permanecieron intactas.

**Limitaciones** — No se ejecutaron la aplicación real, PostgreSQL, Docker ni las baterías generales. Queda pendiente acreditar durante la integración HTTP que el servidor utiliza el mismo almacén de sesiones y que no existen peticiones pendientes capaces de crear sesiones después de la limpieza. La retención se verificó mediante los puertos simulados.

**Evidencia** — Commit RED `caff6ec`, commit GREEN `3c94d79` y [sesión exportada de Codex](docs/sesiones/ailen-tdd-sesiones-propias-reservadas.md).
### 2026-12-23 · Integrante E (Ailén Villalba) · SDD de adopción reservada de seguridad

**Herramienta utilizada** — Codex con razonamiento Medium y ChatGPT para revisión humana, delimitación del alcance y coordinación de dependencias.

**Problema detectado** — La infraestructura de reserva exclusiva admite actualmente las selecciones de catálogo y pedidos, pero no contempla la admisión operativa de falla 30 ni los recorridos persistentes de adaptación CSRF del integrante C. Las suites históricas contienen imports, hooks y limpiezas globales incompatibles con una selección reservada sin adaptación.

**Propuesta del agente** — Crear el change `adopcion-reserva-seguridad`, reutilizando los mecanismos existentes de acreditación, conexiones reservadas, transporte HTTP, propiedad de recursos y cierre supervisado. Incorporar los criterios CA-15 a CA-26 a la capacidad `reserva-exclusiva-testing`.

**Intervención humana** — Se revisaron las especificaciones de los consumidores, la distribución de responsabilidades, la numeración de los criterios, la independencia de las selecciones y las garantías de sesiones y drenaje HTTP. Se solicitó ajustar la secuencia de integración y separar la acreditación de E de la implementación posterior de los casos de C para evitar dependencias circulares.

**Decisión adoptada** — Mantener una única especificación de adopción con autorizaciones independientes para falla 30, CSRF TP4 y cookies. Desarrollar las adaptaciones sobre `feat/infra-reserva-compartida-impl` después de aprobar e integrar la especificación. Presentar conjuntamente la infraestructura completa y acreditar sus interfaces mediante un recorrido controlado y autorizado antes de habilitar las tareas dependientes de C.

**Resultado verificado** — Propuesta, diseño, tareas, metadatos y delta de especificación preparados y revisados. Validación estricta de OpenSpec satisfactoria. Todas las tareas permanecen sin marcar. No se modificó código productivo ni se implementaron los mecanismos propuestos.

**Limitaciones** — Pendientes la aprobación grupal, el TDD de infraestructura, la integración y la acreditación operativa. El perfil PostgreSQL de falla 30 y la provisión del producto activo para CA-72 requieren coordinación previa. No se ejecutaron aplicación, PostgreSQL, Docker ni baterías generales.

**Evidencia** — [Change adopcion-reserva-seguridad](openspec/changes/adopcion-reserva-seguridad/) y [sesión exportada de Codex](docs/sesiones/ailen-spec-adopcion-reserva-seguridad.md).

---

### 2026-12-23 · Integrante E (Ailén Villalba) · TDD de admisión reservada de seguridad

**Herramienta utilizada** — Codex CLI, razonamiento Medium, sesión `ailen-tdd-admision-reserva-seguridad`, con revisión humana de los cambios, resultados y límites contractuales entre cada ciclo RED/GREEN.

**Problema detectado** — La infraestructura reservada existente no garantizaba la acreditación específica de las selecciones de seguridad, la inmutabilidad de sus asignaciones, la correspondencia entre el grafo autorizado y el inventario de casos, ni la autorización independiente de escucha privada y la validación individual de resultados. Una acreditación exclusivamente booleana podía permitir avanzar sin evidencia estructurada suficiente.

**Propuesta del agente** — Extender los mecanismos existentes de entrada, supervisor, canal y bootstrap mediante selecciones calificadas, evidencia estructurada del grafo, inventarios lógicos acreditados, autorización específica de escucha y comprobación individual de resultados. Separar los mecanismos mediante puertos simulados para obtener evidencia RED auténtica sin habilitar el despacho operativo.

**Intervención humana** — Se revisaron los diffs y resultados de cada ciclo antes de autorizar sus commits. Se exigió corregir la inmutabilidad de las configuraciones, conservar las aserciones anteriores, eliminar la vía exclusivamente booleana, separar los fallos de acreditación de los correspondientes a escucha y resultados, y evitar que la observación aislada se utilizara como acreditación operativa. Se autorizó la adaptación mínima de fixtures simulados y sus trazas, sin debilitar las garantías originales. Se coordinó con el integrante C el inventario lógico de falla 30, las capacidades independientes de CSRF TP4, cookies CA-1 a CA-3 y la responsabilidad de C sobre la preparación y limpieza de productos propios para CA-70 y CA-72.

**Decisión adoptada** — Reutilizar la infraestructura reservada existente, mantener cerrado el despacho operativo de seguridad y exigir el orden de acreditación IPC, acreditación estructurada del grafo, instalación de guarda, autorización específica, escucha privada, carga y validación de resultados. Comprobar cantidad, unicidad, identidad completa y estado aprobado de cada resultado. Conservar la vigencia de la reserva durante todas las etapas y congelar las estructuras acreditadas. No anticipar los títulos físicos de Node ni modificar los consumidores de C.

**Resultado verificado** — Se registraron ciclos RED/GREEN independientes de admisión inicial, inmutabilidad, acreditación estructurada, rechazo de la vía booleana, escucha privada y resultados individuales. El RED definitivo registró 2 fallos contractuales y 26 aprobaciones. El GREEN definitivo obtuvo 26/26 pruebas de acreditación, 82/82 pruebas de inventario, escucha y resultados, y 18/18 regresiones directas, con 58 casos fuera del filtro de regresiones. Ambos proyectos TypeScript y git diff --check finalizaron correctamente. Se conservaron las aserciones RED y los centinelas registraron cero efectos externos.

**Limitaciones** — La evidencia corresponde exclusivamente al contrato lógico y a puertos simulados. No se ejecutaron Docker, PostgreSQL real, aplicación real ni baterías generales. La observación independiente valida resultados aislados y no acredita una ejecución operativa. La protección contra concurrencia se aplica a una misma continuación; la exclusividad entre participantes depende del supervisor. Permanecen pendientes el drenaje HTTP, la vinculación del ciclo de vida de recursos, la retención y cierre supervisados, los inventarios físicos definitivos de C y la acreditación operativa conforme a CA-26.

**Evidencia** — Especificación `adopcion-reserva-seguridad`, aprobada e integrada mediante PR #203. Commits `c34cc41`, `8c58da8`, `831f76c`, `61ba215`, `5e73b3d`, `b4fcf85`, `f07d4eb`, `d662406` y `41ffd01`. [Sesión completa de Codex](docs/sesiones/ailen-tdd-admision-reserva-seguridad.md).

---

---

### 2026-12-23 · Integrante E (Ailén Villalba) · TDD de identidad de sesiones y drenaje HTTP reservado

**Herramienta utilizada** — Codex CLI, razonamiento Medium, con asistencia de ChatGPT para la planificación, revisión del alcance contractual y revisión humana de los cambios.

**Problema detectado** — La infraestructura de seguridad reservada todavía permitía utilizar un almacén HTTP de sesiones distinto del empleado por la fixture. Además, la pérdida de una respuesta HTTP podía provocar la retirada de sesiones y la eliminación del usuario exclusivo mientras el handler o su trabajo asociado continuaban activos. Ante un drenaje incierto, tampoco se garantizaba la conservación de los recursos dependientes.

**Propuesta del agente** — Implementar un ciclo HTTP por caso mediante AsyncLocalStorage, vinculado a la carga acreditada del bootstrap, con asignación única del puerto, comparación por referencia del almacén real de sesiones, cierre de admisión y confirmación independiente del fin de las solicitudes y del trabajo asociado. Reutilizar la retención del proveedor reservado y conservar la firma de conUsuarioExclusivo y el UUID externo.

**Intervención humana** — Se delimitó el ciclo a CA-19, CA-20 y las comprobaciones correspondientes de CA-25 de adopcion-reserva-seguridad, aprobada mediante PR #203. Se revisaron las tres pruebas RED, las declaraciones del puerto HTTP, la implementación GREEN, la integración con la fixture y las tres regresiones adicionales. Se verificó que las pruebas RED permanecieran intactas y que no se incorporaran modificaciones ajenas al alcance.

**Decisión adoptada** — Registrar el GREEN como avance aislado, sin considerarlo una acreditación operativa ni una entrega definitiva al integrante C. Conservar el despacho operativo de seguridad cerrado hasta completar las garantías pendientes. No marcar todavía las tareas 3.1 y 3.2 de OpenSpec.

**Resultado verificado** — El RED presentó 3 fallos contractuales esperados y 12 regresiones directas aprobadas. El GREEN obtuvo 3/3 pruebas RED originales, 3/3 regresiones nuevas y 16/16 regresiones directas aprobadas, con 161 pruebas fuera del filtro de regresiones directas. Ambos proyectos TypeScript y git diff --check finalizaron correctamente. Los centinelas registraron cero efectos externos, con NODE_ENV=test, entorno saneado sin DB_*, envFile: false y guarda PostgreSQL anterior al setup de estado.

**Limitaciones** — El SQL, el acceso reservado y el transporte HTTP se simularon. Las suites históricas de fixture que introducen DB_* quedaron fuera de esta ejecución. Todavía deben implementarse y acreditarse el adaptador que observe el trabajo efectivo del servidor, la revocación durante preparación, petición y limpieza, la retención y el cierre supervisado integral, la integración con Supertest y los contratos persistentes de CSRF. No se ejecutaron Docker, PostgreSQL real, aplicación real, sockets reales ni procesos operativos. La infraestructura todavía no se considera lista para su entrega al integrante C.

**Evidencia** —

- RED: `59071be`.
- GREEN aislado: `a01cc82`.
- [Sesión exportada de Codex](docs/sesiones/ailen-tdd-drenaje-http-reserva-seguridad.md).

---

---

### 2026-12-23 · Integrante E (Ailén Villalba) · TDD de revocación, transporte y cierre reservado de seguridad

**Herramienta utilizada** — Codex CLI con razonamiento Medium y asistencia de ChatGPT para delimitar el alcance, revisar resultados y preparar verificaciones manuales.

**Problema detectado** — Faltaba integrar la revocación, el drenaje HTTP, la limpieza de recursos propios, el participante IPC y el lanzador Docker reservado, preservando las garantías compartidas requeridas por C.

**Propuesta del agente** — Reutilizar la fixture de usuarios exclusivos, el proveedor reservado, las guardas, el canal IPC y el supervisor existentes. Incorporar únicamente los enlaces necesarios para acreditar un recorrido controlado de E.

**Intervención humana** — Se revisaron los resultados RED/GREEN antes de registrar los commits. Se limitaron las modificaciones a la infraestructura acordada mediante PR #203. Se realizaron verificaciones manuales focalizadas de los enlaces operativos y del hijo IPC, comprobando la integridad de las regresiones y los resultados esperados. Se excluyeron los consumidores de C y las ampliaciones opcionales.

**Decisión adoptada** — Mantener el despacho operativo bloqueado hasta obtener la autorización correspondiente. Reutilizar los mecanismos existentes y exigir evidencia positiva de drenaje, limpieza y cierre supervisado antes de liberar la marca.

**Resultado verificado** —

| Ciclo | RED | GREEN | Regresiones directas |
| --- | --- | --- | --- |
| Revocación y cierre | 253cdb2 | aa541b0 | 54 aprobadas |
| Transporte y cierre | e48e5de | aa57efa | 11 aprobadas |
| Enlaces operativos | 9be7924 | b5a5d8d | 2 aprobadas |
| Hijo IPC | 4ac0aad | fffc744 | 5 aprobadas |
| Recorrido de E | 3d724c7 | 06a7435 | 28 aprobadas |
| Lanzador Docker | e40994e | 6109a8b | 37 regresiones y 5 comprobaciones de autorización aprobadas |

Los GREEN focalizados correspondientes finalizaron correctamente. Ambos proyectos TypeScript y las comprobaciones de diferencias también finalizaron correctamente según las ejecuciones registradas. Los centinelas de las corridas finales informaron cero efectos externos.

**Limitaciones de esta etapa** — Los resultados aprobados corresponden a pruebas aisladas con puertos simulados. Las corridas previas con vencimientos y el lanzamiento involuntario de Node por un filtro histórico quedaron fuera de la evidencia aprobada. El recorrido operativo de CA-26 se acreditó posteriormente para E y se detalla en la siguiente entrada.

**Evidencia** — [Sesión exportada de Codex](docs/sesiones/ailen-tdd-revocacion-limpieza-cierre-seguridad.md).

---

### 2026-12-23 · Integrante E (Ailén Villalba) · Acreditación operativa de seguridad

**Integración e intervención humana** — El equipo revisó e integró la infraestructura compartida preparada con Codex en el PR #204. Se autorizó una ventana con custodia exclusiva para el recorrido de E. Los PR #208 y #209 corrigieron el contexto de construcción y la URL entregada a Supertest. El supervisor retiró la marca del intento anterior tras el descarte autorizado de su destino privado.

**Resultado operativo** — Sobre `0077dad81e13bef8a4164d5a994c8f6ebafc673e`, en Docker desde WSL2 con PostgreSQL privado, se acreditó CA-26 de `adopcion-reserva-seguridad` mediante el recorrido de E. La admisión y CA-24 del recorrido se confirmaron para la capacidad `sesion-cookies`. El bootstrap y el lanzador terminaron con salida 0 y el supervisor liberó la reserva.

**Alcance y entrega** — El 23/12 se comunicaron a C la disponibilidad de las interfaces y el resultado del recorrido. La recepción y compatibilidad siguen pendientes de confirmación. Falla 30, CSRF TP4 y cookies de C requieren sus propias acreditaciones operativas.

**Evidencia** — PR #210 (`367f2f3`) y [registro operativo del recorrido de E](docs/base-testing.md#validación-operativa-del-recorrido-de-seguridad-de-e).

### 2026-12-23 · Integrante E (Ailén Villalba) · Validación funcional Docker CA-5

**Asistencia y revisión** — Codex participó en el ciclo RED/GREEN de la activación funcional de Docker (`f8f06e3` y `7076565`). El GREEN registró 159 pruebas aisladas aprobadas, además de typecheck, OpenSpec estricto y `git diff --check`.

**Resultado operativo** — En Docker Desktop sobre Ubuntu WSL2 se ejecutaron los tres tramos de CA-5 de `integracion-runners-reserva` sobre `d7829a65a980e6f3ee5722d70145d061fb4f21c7`. El piloto de CA-19 y CA-20 terminó con el registro vacío, el complemento histórico obtuvo 304/304 en Node y Vitest aislado sin red obtuvo 2016/2016 en 114 archivos. Los tres tramos tuvieron salida 0 y el cierre del proyecto histórico conservó su volumen. D utilizó el registro para su cierre funcional.

**Alcance** — Esta ejecución cubrió la selección funcional de Docker. La batería general de seguridad y las selecciones de C conservan sus requisitos de validación.

**Evidencia** — PR #231 (`1fe71a5` es el commit de documentación), [registro de CA-5](docs/base-testing.md#resultado-de-la-validación-funcional-docker--23122026) y [cierre documental de D](docs/cierre-frontend-integrante-d.md).

### 2026-12-24 · Integrante E (Ailén Villalba) · Validación funcional Linux CA-6 a CA-8

**Asistencia y revisión** — Codex asistió en la adaptación del perfil local y en sus regresiones. El RED `05c17d5` registró cuatro fallos esperados de Linux y una regresión de Windows aprobada. El GREEN `d21cceb` obtuvo 199 pruebas aisladas aprobadas, incluidos los cinco casos nuevos. Pasaron el typecheck, OpenSpec estricto y `git diff --check`.

**Resultado operativo** — Sobre `b774ed22867c847ae71c0d3fc7e54301b3f4c6e3`, `npm test` en Ubuntu 24.04 WSL2 con systemd y PostgreSQL 16.16 privado terminó con salida 0. Para CA-6, Node aprobó 304/304 y Vitest 2025/2025 en 115 archivos. El registro quedó vacío y no quedaron ámbitos systemd ni conexiones PostgreSQL pendientes. CA-7 se comprobó con pruebas aisladas de rechazo previo a la conexión o a la carga. CA-8 se respaldó con la recuperación autorizada de la marca retenida tras el fallo anterior de CA-22 y el descarte confirmado de ese destino.

**Alcance** — El registro cubre el perfil funcional local sobre esa revisión. Sigue pendiente acreditar la batería integral de seguridad.

**Evidencia** — PR #236, registro `91398fc`, [acreditación operativa Linux](docs/base-testing.md#acreditación-operativa-de-ca-6-a-ca-8-del-24122026) y [criterios del runner](openspec/changes/archive/2026-12-29-integracion-runners-reserva/tasks.md).

### 2026-12-24 · Integrante E (Ailén Villalba) · Integraciones posteriores de seguridad

**Asistencia y revisión** — Codex asistió en los ciclos RED/GREEN de la selección reservada de falla 30, la precarga de conexión, el confinamiento de archivos, la reutilización de fixtures CSRF y la admisión y cierre compartidos. Los PR integrados y los commits permiten rastrear el alcance de cada ciclo.

| Integración | Evidencia y alcance |
| --- | --- |
| Falla 30, PR #237 | RED `af49a4c` y GREEN `5020119`. Se integró el cotejo del grafo y del inventario de Node y se verificaron con dobles la admisión y el cierre. |
| Precarga de conexión TP4, PR #238 | RED `003f831` y GREEN `a15c9ac`. Las pruebas aisladas comprobaron la precarga y la restauración del doble de conexión tras confirmar el cierre. |
| Confinamiento y grafo de limpieza, PR #240 y #246 | Ciclos `1c86703` → `7150ad8` y `92c2d69` → `8d90a2d`. Se integraron el confinamiento y la conciliación de archivos y el ajuste del grafo aislado de limpieza de pedidos. |
| Fixtures CSRF, PR #244 | RED `c9101bd` y GREEN `1aee053`. El commit registra CA-66 a CA-70 y la comprobación de cierre selectivo aprobados con dobles. |
| Admisión y cierre de seguridad TP4, PR #249 | RED `9778438` y GREEN `0c224ae`. El commit registra verificaciones aisladas de Vitest y CSRF, typecheck y OpenSpec estricto. El cierre exige evidencia del fin del trabajo HTTP antes de efectuar la limpieza dependiente. |

**Pendientes operativos** — Falta acreditar el fin del trabajo GraphQL real de falla 30 y confirmar con C los inventarios efectivos y las precondiciones de cada selección. El despacho de seguridad TP4 sigue pendiente de los registros definitivos de C y de completar los casos de imágenes y conexión. Cada ejecución requiere autorización propia y evidencia individual de resultado, limpieza y cierre para la revisión elegida.

**Evidencia** — Commits indicados en la tabla y criterios de [adopción de reserva para seguridad](openspec/changes/adopcion-reserva-seguridad/tasks.md), [falla 30](openspec/changes/verificacion-autorizacion-campos/tasks.md) y [adaptación de seguridad TP4](openspec/changes/adaptacion-tests-tp4-csrf-graphql/tasks.md).

---

## 2026-12-23 · Integrante A (Alesio Fabián Cragno) · Verificación operativa de catálogo de variedades

**Herramienta utilizada** — OpenAI Codex con OpenSpec para preparar la prueba, ejecutar las verificaciones aisladas y registrar la evidencia. El integrante A realizó manualmente la revalidación operativa en Docker Desktop sobre Ubuntu WSL 2.

**Solicitud y diagnóstico** — Preparar CA-1 como piloto de reserva exclusiva. La prueba inserta los cuatro productos del escenario con parámetros, acredita su propiedad mediante los IDs y nombres devueltos por PostgreSQL, ejecuta una consulta GraphQL pública y limpia únicamente sus filas. La revisión `5f7aedd` integra el PR #195 de reserva exclusiva y el PR #196 de adopción para pedidos, que incorporó el transporte PostgreSQL compartido usado por catálogo.

**Intervención humana** — El integrante E coordinó y autorizó la revalidación de CA-1 sobre la revisión exacta. El integrante A comprobó la custodia autorizada, realizó la ejecución y compartió las salidas originales con E, quien confirmó el resultado del piloto después del cambio de transporte.

**Resultado verificado** — Codex ejecutó Vitest en Docker Linux con Node `22.24.0`, red deshabilitada y guardas de PostgreSQL para `Pool` y `Client`. La primera corrida falló en nueve pruebas porque el Dockerfile de aplicación omitía el manifiesto y las recetas del piloto. Se montaron esos archivos de la misma revisión en solo lectura y la repetición aprobó 1820/1820 pruebas y 97/97 archivos, sin modificar código ni pruebas. Pasaron `npm run typecheck`, `npm run codegen:check` y la validación estricta de OpenSpec. El checklist de seguridad aprobó los 37 controles críticos con salida `0` y registró tres recomendaciones pendientes.

**Validación operativa** — La ejecución manual de CA-1 usó PostgreSQL real bajo reserva exclusiva y terminó con código `0`, sin reset ni seed. El cierre supervisado dejó vacío el registro persistente y conservó los 6 contenedores, 5 redes y 15 volúmenes preexistentes. La aplicación y PostgreSQL habituales permanecieron activos y saludables.

**Decisión adoptada** — Coordinar con E las regresiones generales sobre una revisión común de `dev`, en un entorno autorizado, con aislamiento y comandos acordados de antemano. El equipo compartirá las evidencias entre las especificaciones y evaluará si el contrato REST de variedades requiere una comprobación dirigida adicional. El piloto CA-1 ya está acreditado.

**Limitaciones** — OpenSpec registra 11/14 tareas completas. Siguen pendientes 4.1, 4.2 y 5.2. `npm test` y `npm run test:seguridad` permanecen bloqueados hasta la coordinación y autorización de las corridas generales.

**Evidencia** — [Seguimiento de catálogo de variedades](openspec/changes/archive/2026-12-31-catalogo-variedades/tasks.md) · [Sesión abreviada de Codex](docs/sesiones/2026-12-23-verificacion-operativa-catalogo-variedades-abreviada.md).

El original de 9171 líneas se conserva localmente fuera del repositorio. La sesión abreviada contiene 495 líneas, conserva los nueve prompts completos en orden cronológico y reduce el volumen en un 94,60 %.

### 2026-12-26 · Integrante E (Ailén Villalba) · Acreditación operativa integral de seguridad

**Intervención humana** — E aportó la evidencia de `npm run test:seguridad`
sobre `a9d6c5bc6e5a76de603d1753f39608a459ec4859` (PR #260), en Docker
Desktop, Ubuntu WSL2 y Node 22.24.0. La ejecución terminó con salida `0`,
seis reservas liberadas y cierre confirmado del complemento histórico.

**Uso de Codex** — Codex documentó el resultado aportado por E, ordenó
los antecedentes de los PR #257 a #260 y vinculó la evidencia con las
tareas de validación y registro del runner. Los intentos retenidos, sus
recuperaciones supervisadas y la ejecución exitosa quedaron registrados
por separado. La sesión de documentación se limitó a comprobaciones
estáticas. El nombre del log y su SHA256 provienen de la evidencia
aportada por E.

**Evidencia** — [Resultados, cierre y referencia del log original](docs/base-testing.md#acreditación-operativa-de-seguridad-del-26122026).

### 2026-12-26 · Integrante E (Ailén Villalba) · Integración reservada de la migración funcional

**Acuerdo del equipo** — Aplicar las specs de los PR #172 y #197. Reutilizar los siete cuerpos de `aba2439` con sus aserciones y registrar los primeros resultados funcionales auténticos, incluidos los verdes iniciales. Ejecutar CA-1 a CA-7 en serie con Node Test Runner y `NODE_ENV=test`, bajo una selección independiente en `tests/reservados/migracion-tests-funcionales-tp4.test.ts` y el perfil local privado. La selección queda fuera de las baterías generales. El RED/GREEN corresponde a las regresiones de infraestructura.

**Base y RED** — `origin/dev` se actualizó a `f118016`. La rama anterior `feat/migracion-tests-funcionales-tp4-impl` conserva `aba2439`. Codex recuperó del stash `d4416b8` el adaptador y las regresiones de CA-AM-1 y CA-AM-2, sin consumir el stash. La corrida de esos archivos obtuvo 21 fallos y 5 pases. Al ajustar el inventario de la prueba al archivo reservado aprobado, la corrida aislada obtuvo 20 fallos y 5 pases, salida `1`. Los fallos reproducen la admisión genérica de selecciones y el trabajo de preparación aún ausente. Pasaron `typecheck`, OpenSpec estricto para ambos cambios y `git diff --check`. [Regresiones RED](tests/vitest/adopcion-reserva-migracion-funcional-tp4.vitest.test.ts)

**Incompatibilidad pendiente** — Al verificar las regresiones existentes, pasaron 57 pruebas en tres archivos. La cuarta suite, `correccion-limpieza-pedidos-test.vitest.test.ts`, detuvo su `beforeAll` y omitió sus 96 casos. La lista cerrada de la VM para `admision-seguridad.ts` desconoce el import de `registro-seguridad-tp4` ya presente en `f118016`. Además, la extracción acordada de la limpieza transaccional requiere editar `tests/pedidos.test.ts`, consumidor histórico del transporte de C, y ampliar el cableado de esa misma VM para cargar el auxiliar extraído. Queda pendiente coordinar con C el alcance de ambos cambios antes de intervenir. [Lista cerrada de la VM](tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts#L596) · [Import de seguridad TP4](scripts/testing/admision-seguridad.ts#L7) · [Limpieza transaccional existente](tests/pedidos.test.ts#L139)

**Estado** — La rama queda en RED de CA-AM-1 y CA-AM-2. El GREEN, las regresiones nuevas de CA-AM-3 a CA-AM-10 y los resultados operativos de CA-1 a CA-7 siguen pendientes. En OpenSpec se registraron únicamente la aprobación, la selección acordada, la integración de la spec y el RED de admisión. Se usaron pruebas aisladas y comprobaciones estáticas.

### 2026-12-26 · Integrante E (Ailén Villalba) · Reanudación de la integración funcional reservada

**Intervención humana** — Fabricio confirmó la corrección de imports de la VM REST y la extracción de la limpieza transaccional de `tests/pedidos.test.ts`. La VM reconoce `registro-seguridad-tp4` y mantiene inaccesibles sus operaciones. El siguiente error de la misma lista cerrada se resolvió con el adaptador de `vigencia-http-reservada` para el caso sin contexto HTTP, que ejecuta la retención original dentro de la VM. La extracción conserva las aserciones, el ID acreditado, la transacción, la verificación de restauración y la retención. Pasaron los 96 casos REST aislados antes y después de la extracción.

**RED y GREEN aislados** — CA-AM-1 y CA-AM-2 terminaron con 25/25 pases tras el RED de 20 fallos y 5 pases. El RED de composición de CA-AM-3 a CA-AM-10 dio 9 fallos y su GREEN 9/9 pases. El RED de supervisión dio 6 fallos y 1 pase. El GREEN verificó la liberación con siete resultados y cierre completo, la retención ante evidencia incompleta y el rechazo del ámbito de pedidos. Node 22.23.3 observó los siete títulos reales en el orden previsto con puertos y cuerpos sustituidos dentro del proceso de prueba. El blob de los cuerpos funcionales coincide con `aba2439` (`f28ea464d623f3a1bb55ca5d497b6d9ad7c789a8`). [Composición](tests/vitest/migracion-funcional-recorrido.vitest.test.ts) · [Supervisión y registro Node](tests/vitest/supervision-migracion-funcional.vitest.test.ts)

**Custodia y despacho** — La usuaria autorizó incorporar un ámbito exclusivo y conectarlo al supervisor local. `npm run test:migracion-funcional-reservada` exige una constancia con ámbito `migracion-tests-funcionales-tp4`. El runner de pedidos sigue exigiendo `pedidos-ca19-ca20`. El RED de la nueva constancia dio 1 fallo y 8 pases. El GREEN verificó el despacho independiente y el rechazo cruzado de ámbitos. El padre recibe los resultados individuales de Node por IPC y solo admite la confirmación final tras los siete resultados aprobados. La liberación también exige verificar los cierres del participante y el control. [Contrato de custodia local](scripts/testing/custodia-postgres-local.ts) · [Supervisor de la migración](scripts/testing/supervisor-migracion-funcional.ts)

**Verificación final** — Pasaron 214 pruebas aisladas en 11 archivos, incluidos los 96 casos de la regresión REST afectada. Pasaron `typecheck`, OpenSpec estricto para ambas specs y `git diff --check`. Quedan pendientes la acreditación de una constancia operativa, los primeros resultados auténticos de CA-1 a CA-7 con la aplicación y la comprobación operativa de restauración y cierre. La sesión incluyó solamente pruebas con puertos simulados y comprobaciones estáticas.

### 2026-12-27 · Integrante E (Ailén Villalba) · Corrección de infraestructura de la migración funcional

**Diagnóstico** — Codex actualizó `origin/dev` y confirmó ambos defectos en `3cc29e52743a41eb2e82f1baf49e0f6ffeacc22e`. El entorno explícito omitía tres variables que la fixture valida antes de consultar la base en CA-1 y CA-2. En CA-3, el participante instalaba el observador en la exportación ESM de Apollo mientras la aplicación usaba CommonJS bajo `tsx`.

**RED y GREEN aislados** — `npm run test:vitest -- tests/vitest/infra-migracion-funcional-tp4.vitest.test.ts` reprodujo dos fallos en Node 22.23.3, registrados en `e81f4b6`. El validador rechazó el entorno reservado y el prototipo observado difería del exportado por CommonJS. Con la corrección, el mismo comando pasó las dos regresiones. El runner reenvía `TEST_RESET_TOKEN`, `TEST_CLIENT_PASSWORD` y `TEST_BARISTA_PASSWORD` desde el entorno configurado solo para la selección de E. El participante reutiliza `cargarPrototipoApolloTp4`, ya usado en seguridad desde `7acaa46`. Los commits registran la coautoría de Codex. [Regresiones de CA-AM-3 y CA-AM-5](tests/vitest/infra-migracion-funcional-tp4.vitest.test.ts)

**Verificación y alcance** — Pasaron `npm run typecheck`, `git diff --check` y la validación estricta de OpenSpec para `adopcion-reserva-migracion-funcional-tp4` y `migracion-tests-funcionales-tp4`. El recorrido operativo, la restauración y el cierre siguen pendientes. Durante esta corrección no se ejecutaron PostgreSQL, Docker ni baterías operativas, no se intervino sobre la marca retenida y no se publicó la rama.

### 2026-12-27 · Integrante E (Ailén Villalba) · Diagnóstico de rechazo IPC después de CA-3

**Contraste en `8d1b192e44b75f8036c1cbdca32a4a8fb2615701`** — Codex revisó las solicitudes de CA-4 antes y después de crear el pedido. Las lecturas de la instantánea usan `persistencia` a través del proveedor reservado. El participante usa el mismo contador IPC de las solicitudes anteriores y el supervisor autoriza `persistencia` para el participante registrado con custodia, marca y backends acreditados. La regresión confirmó el acuse de persistencia después de aceptar CA-1 a CA-3. La causa de la interrupción operativa sigue sin confirmarse.

**RED y GREEN aislados** — El commit `2f26390` reproduce un fallo del control de backends en la siguiente solicitud de persistencia. El supervisor revoca al hijo simulado y conserva la marca en memoria. El único fallo de la aserción final en RED fue la ausencia del diagnóstico previo a la desconexión. En GREEN, el padre registra la etapa, el propósito permitido y el último CA aceptado antes de revocar. La misma regresión verifica la ausencia del texto recibido y de la excepción en el registro, y la conservación de la revocación y de la marca. Ambos commits registran la coautoría de Codex. [Regresión de rechazo IPC](tests/vitest/rechazo-ipc-migracion-funcional.vitest.test.ts)

**Verificación** — Pasaron 11 pruebas aisladas de rechazo IPC y supervisión, `npm run typecheck`, `git diff --check` y la validación estricta de OpenSpec de ambos cambios funcionales. La ejecución operativa, PostgreSQL, Docker y la marca retenida quedaron fuera de esta intervención.

### 2026-12-27 · Integrante E (Ailén Villalba) · Acreditación operativa de la migración funcional TP4

**Intervención humana** — E aportó la revisión validada, el resultado de CA-1 a CA-7, la confirmación de la liberación y el registro sin marcas, el entorno de ejecución y la referencia del log con su SHA-256.

**Uso de Codex** — Codex documentó la constancia, verificó que la revisión corresponde a `dev` tras el PR #270 y cotejó las condiciones de liberación del supervisor con las tareas 5.3 a 5.5 de la adopción reservada. La intervención fue documental y se usó el resultado operativo aportado por E.

**Evidencia** — [Acreditación operativa y referencia del log](docs/base-testing.md#acreditación-operativa-de-la-migración-funcional-tp4-del-27122026).

### 2026-12-28 · Integrante E (Ailén Villalba) · Empaquetado del control piloto de CA-31

**Intervención humana** — E aportó el log de WSL 2 con `MODULE_NOT_FOUND`, aprobó la excepción puntual y autorizó el ciclo TDD local sobre `38d593cc6d578e4f6cb9fa212b53fbb028175c29`, revisión integrada por el PR #276.

**Uso de Codex con OpenSpec** — Codex cotejó el arranque del controlador, las dependencias de ejecución, el manifiesto de CA-31 y el contexto de la imagen con el alcance del PR #264. El controlador importa `tests/adopcion-reserva-migracion-funcional-tp4.ts` antes de seleccionar el recorrido. El `COPY` ya cubría ese directorio y la lista de inclusión omitía el archivo.

**Evidencia TDD** — `npm run test:vitest -- tests/vitest/reserva-imagenes-piloto-docker.vitest.test.ts` registró un fallo por la excepción ausente y tres pases en RED (`eb3e117`). En GREEN (`77299dd`) pasaron las cuatro pruebas con la inclusión de ese único archivo. También pasaron `npm run typecheck`, OpenSpec estricto para `adopcion-reserva-seguridad` y `migracion-csrf-token-graphql`, y `git diff --check`. La acreditación operativa de CA-31 queda pendiente. [Regresión estática](tests/vitest/reserva-imagenes-piloto-docker.vitest.test.ts)

### 2026-12-28 · Integrante E (Ailén Villalba) · Precarga del catálogo en CA-31

**Intervención humana** — E aportó la traza del controlador y el contenido de la marca retenida en WSL 2. Autorizó la carga diferida y pidió preparar la recuperación sin ejecutarla.

**Uso de Codex con OpenSpec** — Codex siguió la carga de `src/catalogo.ts` desde el import de arranque de la migración funcional y cotejó el rechazo con la guarda de precargas de CA-31. En RED (`a63cc6f`), Node con `tsx` encontró el catálogo en `require.cache` al cargar el punto de entrada. En GREEN (`88f48be`), el controlador carga el módulo solo en la rama de migración funcional, después de las comprobaciones de entrada existentes. La regresión confirmó la ausencia de ambos módulos en la caché del arranque. [Regresión de CA-31](tests/vitest/integracion-seguridad-tp4.vitest.test.ts)

**Verificaciones** — Pasaron 83 pruebas en cinco suites aisladas de integración reservada, IPC del hijo, adopción y supervisión de la migración funcional e imágenes del piloto. Un chequeo adicional con Node, `tsx` e IPC simulado confirmó el despacho y la señal de fin de la selección válida, y el rechazo de una selección ajena antes de efectos. Pasaron `npm run typecheck`, OpenSpec estricto para `adopcion-reserva-seguridad`, `migracion-csrf-token-graphql` y `adopcion-reserva-migracion-funcional-tp4`, y `git diff --check`. La verificación operativa y la recuperación quedan pendientes. [Procedimiento de recuperación](docs/recuperacion-marca-ca31.md)

### 2026-12-28 · Integrante E (Ailén Villalba) · Acreditación operativa de CA-31

**Intervención humana** — E aportó la revisión, el resultado de CA-31, la admisión, la salida, el cierre, el estado del registro, la preservación de los contenedores ajenos y la referencia del log con su SHA-256.

**Uso de Codex con OpenSpec** — Codex documentó la evidencia aportada por E, cotejó la revisión con `origin/dev` y actualizó el seguimiento de las tareas respaldadas. La sesión documental incluyó la validación estricta de OpenSpec y `git diff --check`.

**Evidencia** — [Constancia operativa de CA-31](docs/base-testing.md#acreditación-operativa-de-ca-31-de-la-migración-csrf-del-28122026).

### 2026-12-28 · Regresiones de la validación integral

La usuaria aportó los resultados de la validación integral y autorizó dos correcciones de infraestructura acotadas. Codex reprodujo los fallos sobre `origin/dev` en `1411fb607a1d51e2b4bb686a0f1c962a181ba0d1` y los cotejó con CA-4 a CA-10 de limpieza de pedidos, CA-AD-4 y CA-AD-5 de su adopción reservada, CA-27 de adopción de seguridad, CA-6 a CA-8 de integración de runners y CA-AM-8 y CA-AM-9 de adopción de la migración funcional.

**RED aislado** — Con Node 22.23.3 y Vitest 5.0.5, las dos suites existentes dieron 96 fallos y 9 pases, con salida `1`. En limpieza de pedidos fallaron 95 casos durante la carga de la VM. El commit `32075a2` introdujo la lectura del registro de CA-31 al construir el mapa de contratos. En funcional local Linux falló la llamada exacta de CA-6 porque `57b40f9` agregó `pedidos-ca19-ca20` como segundo argumento de custodia. [Limpieza de pedidos](tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts) · [Funcional local Linux](tests/vitest/funcional-local-linux.vitest.test.ts)

**GREEN aislado** — Codex declaró la identidad de CA-31 en el mapa sin leer el registro al inicializarlo, actualizó solo la huella de `admision-seguridad.ts` y restauró la llamada de custodia original para pedidos. Pasaron los 96 casos de limpieza, los 9 del runner Linux y 208 regresiones relacionadas de admisión, CA-31, seguridad TP4, falla 30, activación y recorrido local, custodia y supervisión de la migración e IPC. La corrida inicial tuvo fallos al arrancar subprocesos de `tsx` y un timeout del subproceso HTTP de TP4 en Windows. La corrida final con `--pool=threads --maxWorkers=1` pasó 313/313 en 13 suites, con las aserciones y guardas existentes.

**Verificación** — Pasaron `npm run typecheck`, `git diff --check` y OpenSpec estricto para `correccion-limpieza-pedidos-test`, `adopcion-reserva-limpieza-pedidos`, `adopcion-reserva-seguridad`, `migracion-csrf-token-graphql`, `integracion-runners-reserva`, `adopcion-reserva-migracion-funcional-tp4` y `migracion-tests-funcionales-tp4`. La evidencia corresponde a Vitest aislado y comprobaciones estáticas. La ejecución operativa queda fuera de esta intervención.

### Cierre documental integral del integrante E

**Intervención humana** — Ailén Villalba aportó la constancia de las baterías funcional y de seguridad sobre `43b173378c80c696d127c4400b22a26439136839`, incluidas las salidas, las reservas liberadas, los registros vacíos y la recuperación supervisada CA-13. Autorizó el cierre documental de E y de las cinco regresiones de frontend solicitadas por Valentina Vitale.

**Uso de Codex con OpenSpec** — Codex actualizó `origin/dev`, verificó que la revisión acreditada era la punta integrada por el PR #281 y creó la rama documental. Cotejó tareas, PR y resultados históricos, actualizó las casillas respaldadas y documentó las diferencias de alcance entre revisiones. Las baterías se consignan como evidencia aportada por E. En esta intervención no se ejecutaron suites de aplicación, Docker ni PostgreSQL.

**Verificación documental** — `openspec validate --all --strict` aprobó los 48 elementos y `git diff --check` terminó sin observaciones. Se conservaron las salvedades históricas de preparación, retención y recuperación, el fallo de ping de Windows y las verificaciones pendientes de cada integrante. [Acreditación común](docs/base-testing.md#acreditación-integral-de-la-revisión-común) · [Cierre de las regresiones de Valentina](docs/cierre-frontend-integrante-d.md#cierre-documental-de-cinco-regresiones-con-la-revisión-común).

### Conciliación de trazabilidad del integrante E

**Intervención humana** — E autorizó reutilizar los registros existentes para cerrar las casillas acreditadas y conciliar los requisitos pendientes sin repetir pruebas ni modificar sus aserciones.

**Uso de Codex con OpenSpec** — Sobre `51d73a5`, Codex cotejó los resultados y los PR por revisión, relacionó los 14 criterios de reserva con sus pruebas y revalidó las 28 filas de la migración funcional TP4, incluida la cobertura combinada de D3. La revisión distinguió el checklist de `d7148c6`, la corrida común de `43b1733` y la validación local de Playwright en Windows. No se ejecutaron suites operativas ni se archivaron cambios. [Trazabilidad de reserva](openspec/changes/archive/2026-12-29-reserva-exclusiva-testing/tasks.md#cotejo-de-34) · [Matriz TP4](openspec/changes/archive/2026-12-29-migracion-tests-funcionales-tp4/design.md#revalidación-de-las-28-filas-sobre-la-revisión-integrada).

### Conciliación del checklist, TypeScript y Codegen

**Intervención humana** — E autorizó ejecutar solo las comprobaciones estáticas sin constancia aplicable y conservar las evidencias equivalentes a la revisión común.

**Uso de Codex con OpenSpec** — Codex cotejó las entradas con `43b1733` y reutilizó typecheck de `8edbf85` y Codegen de `254b669`. El checklist de `d7148c6` inspeccionaba un árbol distinto. Se ejecutó únicamente `npm run check:security` tras verificar que solo leía archivos locales. El arranque de `tsx` falló inicialmente con `uv_os_get_passwd` (`ENOMEM`) dentro del sandbox. La repetición autorizada dio salida `0`, 37/37 críticos y tres recomendaciones. Con esa evidencia se cerraron `correccion-limpieza-pedidos-test` 4.3 y `migracion-tests-funcionales-tp4` 4.2. [Registro de verificaciones estáticas](docs/base-testing.md#verificaciones-estáticas-con-entradas-equivalentes).

### 2026-12-28 · Integrante E · Infra-testing CA-11 y CA-13

**Intervención humana** — E acotó la implementación a CA-11 y CA-13, autorizó las verificaciones focalizadas y pidió preservar la spec de CA-11 y registrar su vínculo con las decisiones 30 y 31 en el diseño.

**Uso de Codex con OpenSpec** — Codex cotejó los componentes y pruebas existentes, escribió el RED de CA-11 y reutilizó `crearServidor` y `crearContextoMock` para ejecutar Apollo directamente y garantizar su cierre. Corrigió la expectativa de `path` de acuerdo con el formateador público existente y vinculó CA-13 con las pruebas ya presentes de Node, DOM selectivo y restauración. Registró las salidas de Vitest, typecheck, OpenSpec estricto y `git diff --check`. [Evidencia focalizada](openspec/changes/archive/2026-12-29-infra-testing/tasks.md#verificación-focalizada-de-ca-11-y-ca-13).

### 2026-12-28 · Integrante E · Vías de fallo de la migración funcional TP4

**Intervención humana** — E acotó el trabajo a la tarea 4.1, autorizó la verificación aislada de los siete cuerpos existentes y pidió conservar la acreditación operativa, la spec aprobada y las tareas de coordinación con Fabricio.

**Uso de Codex con OpenSpec** — Codex reutilizó el doble del recorrido HTTP y pedidos, la preparación simulada de catálogo y la fixture de usuario con su almacén de sesiones. Conectó esos mecanismos a los cuerpos existentes e incorporó ocho comprobaciones de falta de respuesta, respuesta parcial, limpieza y preservación de recursos previos. El primer resultado de las comprobaciones nuevas fue verde. La selección focalizada aprobó 59/59. También pasaron typecheck, OpenSpec estricto y `git diff --check`. [Evidencia por CA](openspec/changes/archive/2026-12-29-migracion-tests-funcionales-tp4/tasks.md#evidencia-de-fallo-y-respuesta-parcial-de-41).

### 2026-12-28 · Integrante E · Cierre de la validación común

**Intervención humana** — E aportó la validación integral de `c899660`, los datos del log y de la reserva, y el resultado de Vitest independiente sobre `0b57f3e`. Indicó reutilizar la confirmación de Fabricio registrada en `1e6a447` y limitar las comprobaciones de esta intervención a OpenSpec estricto y `git diff --check`. [Resultados informados](docs/base-testing.md#validación-integral-de-e-sobre-c899660).

**Uso de Codex con OpenSpec** — Codex cotejó CA-11 y CA-13 con el GREEN integrado, las 28 filas de la matriz funcional, la evidencia por caso del recorrido reservado y la conformidad de Fabricio sobre sesión, CSRF, hooks y ventanas exclusivas. Cerró `infra-testing` 5.2 y 6.2, `migracion-tests-funcionales-tp4` 1.3, 4.1 y 4.3, y `adopcion-reserva-migracion-funcional-tp4` 1.4. [Evidencia de infraestructura](openspec/changes/archive/2026-12-29-infra-testing/tasks.md#cierre-de-52-y-62-sobre-la-revisión-común) · [Evidencia de migración](openspec/changes/archive/2026-12-29-migracion-tests-funcionales-tp4/tasks.md#conciliación-de-la-validación-final).

### 2026-12-29 · Integrante E · Cierre de Apollo para Supertest

**Intervención humana** — E indicó trabajar desde `origin/dev` con la spec aprobada en el PR #297. Autorizó primero el RED de CA-33, CA-34 y CA-35 y luego el GREEN, con verificaciones focalizadas, sin PostgreSQL ni Docker. Pidió reservar el helper de CA-12 para `infra-testing` y registrar los commits locales con coautoría de Codex.

**Uso de Codex con OpenSpec** — Codex escribió las tres regresiones con Apollo real y la guarda de PostgreSQL de Vitest. El RED `4632f60` acreditó por separado el fallo por ausencia de `detenerApollo()`. En GREEN, Codex conservó el retorno síncrono de `crearApp` y coordinó el arranque y el cierre de cada instancia. Pasaron las tres pruebas con sus expectativas originales, typecheck, OpenSpec estricto y `git diff --check`. En `a2004fb` se ajustó la captura de Apollo en las fixtures y se cotejaron y renovaron las dos huellas modificadas del grafo. [Evidencia RED y GREEN](openspec/changes/archive/2026-12-29-teardown-apollo-supertest/tasks.md#evidencia-red-y-green).

**Validación integral informada por E** — En `a2004fb` pasaron 304/304 pruebas Node, 2187/2187 Vitest y 37/37 controles críticos. El reintento de seguridad aprobó CA-73 y CA-74, liberó las seis selecciones y confirmó el complemento de 20 archivos con salida `0` y registro vacío. El intento anterior había fallado en CA-74 con cierre incierto. E autorizó el descarte del destino y la marca se recuperó mediante el supervisor. La causa de ese fallo quedó indeterminada. Codex registró ambos intentos y cerró 1.3 con la evidencia disponible. CA-12 sigue pendiente. [Validación integral y huella del log](openspec/changes/archive/2026-12-29-teardown-apollo-supertest/tasks.md#validación-integral-en-a2004fb).

### 2026-12-29 · Integrante E · Infra-testing CA-12

**Intervención humana** — E pidió retomar solo CA-12 desde `origin/dev` tras el merge del PR #298, separar RED y GREEN y limitar la ejecución a pruebas focalizadas y verificaciones estáticas. Tras recibir el resultado del GREEN, autorizó el commit y solicitó registrar la coautoría de Codex.

**Uso de Codex con OpenSpec** — Codex verificó la integración en `6e00fee` y trabajó en la rama y el worktree independientes de CA-12. En el RED `f0ee95e`, los dos casos fallaron por el helper pendiente. En GREEN implementó el helper de Supertest con el cierre de ambas instancias mediante `detenerApollo()`. Pasaron las cinco pruebas focalizadas, ambos proyectos de TypeScript, OpenSpec estricto (45/45) y `git diff --check`. El cierre de 5.1 reutilizó la evidencia del RED y GREEN de CA-11. La validación integral de 6.3 queda pendiente. [Evidencia RED y GREEN](openspec/changes/archive/2026-12-29-infra-testing/tasks.md#cierre-de-ca-12).

### 2026-12-29 · Integrante E · Conciliación de las verificaciones finales de Playwright

**Intervención humana** — E pidió formalizar la conciliación del equipo tras la integración de CA-12 de infra-testing en el PR #299. Indicó conservar los cambios locales, la cobertura y el aislamiento, registrar la evidencia histórica disponible y dejar abiertas las cinco tareas pendientes.

**Uso de Codex con OpenSpec** — Codex cotejó el historial y las sesiones exportadas. Corrigió el cierre de 2.4 al comprobar que los rojos disponibles no acreditan CA-13 a CA-15. La propuesta registra los faltantes de 1.2 y 2.4 por separado de las validaciones posteriores y ajusta CA-15 y las tareas 3.4, 4.1 y 4.3 para acreditar la regresión por caso y revisión en los perfiles autorizados. El Compose habitual conserva la comprobación de arranque y el checklist. Las baterías que escriben conservan las reservas y los cierres previstos. La revisión de este ajuste usó OpenSpec estricto y `git diff --check`. Las cinco casillas siguen abiertas. [Matriz de regresión](openspec/changes/archive/2026-12-29-playwright-e2e/tasks.md#matriz-de-regresión-de-41).

### Retirada REST GREEN de servidor y frontend

**Intervención humana** — Se autorizó implementar y registrar únicamente las tareas 2.2 y 2.4 de `retirada-rest` sobre el RED `d5f4dd7`. La revisión pidió conservar las pruebas RED, el SDL y las operaciones GraphQL.

**Uso de Codex con OpenSpec** — Codex desmontó los routers heredados de negocio y diagnóstico, registró la subida de imágenes con sus controles en el método `POST` y retiró los auxiliares REST del sitio y el panel. Los dobles DOM afectados conservan sus aserciones y registran o rechazan intentos de transporte inesperados.

**Comprobación HTTP adaptada** — El chequeo temporal esperaba inicialmente `200` y `Allow: POST` para `OPTIONS /api/admin/imagenes`. El registro directo de la subida deja que el fallback de `/api` responda primero, de modo que la comprobación pasó a verificar `404` con `{"error":"Ruta no encontrada."}`. También verificó `HEAD /api/salud` con `200` y Helmet como control del manejo implícito de una ruta `GET`. El requisito «Superficie HTTP final» limita los registros explícitos a `GET /api/salud` y `POST /api/admin/imagenes`, y prescribe el 404 JSON para el resto. El diseño pide un registro de subida limitado a su método y ruta y conservar el fallback. El ajuste se hizo en el chequeo temporal, mientras las dos suites RED conservaron su contenido. [Especificación aprobada](openspec/changes/archive/2026-12-31-retirada-rest/specs/servidor-graphql/spec.md#requirement-superficie-http-final) · [Diseño aprobado](openspec/changes/archive/2026-12-31-retirada-rest/design.md#superficie-final)

**Resultado verificado** — Pasaron las 294 pruebas de la selección RED original y 702 regresiones complementarias, con la guarda de PostgreSQL de Vitest activa. Las comprobaciones HTTP incluyeron sitio, panel, barra, `/uploads`, salud y cabeceras Helmet. También pasaron `typecheck`, `codegen:check`, `openspec validate retirada-rest --strict` y `git diff --check`. La ejecución fue aislada de Docker y PostgreSQL real. [Selección RED](docs/sesiones/retirada-rest-red.md#ejecución-y-alcance) · [Tareas 2.2 y 2.4](openspec/changes/archive/2026-12-31-retirada-rest/tasks.md#2-servidor-y-navegador)

### Retirada REST GREEN aislado de cobertura funcional y limpieza

**Intervención humana** — Se autorizó registrar el GREEN aislado de 3.2 y 3.4 sobre el RED `569a88f` y adaptar el doble histórico de pedidos. Se conservaron los 11 casos RED nuevos y quedaron pendientes las acreditaciones con PostgreSQL.

**Uso de Codex con OpenSpec** — Codex migró a GraphQL los recorridos funcionales y el participante reservado. Revisó los 84 fallos de la selección completa. En 81 casos el doble histórico rechazó `/graphql` directamente y tres casos agruparon varios rechazos de la misma causa. El doble pasó a modelar `crearPedido` con `data.crearPedido.id`, el máximo de 20 unidades, las dos omisiones válidas y el rechazo de 21 con `BAD_USER_INPUT`. Conservó los controles de propiedad por ID, restitución de pedidos e ítems, aislamiento, reversión y propagación de errores. [Especificación aprobada](openspec/changes/archive/2026-12-31-retirada-rest/specs/limpieza-pedidos-test/spec.md#requirement-limpieza-ante-los-resultados-de-las-regresiones-graphql-de-creación)

**Resultado verificado** — Pasaron 273/273 pruebas de la selección completa y 34/34 regresiones directas con la guarda de PostgreSQL activa. El bloque de los 11 casos RED coincide con `569a88f`. También pasaron `typecheck`, OpenSpec estricto y `git diff --check`. CA-21, CA-12 y la restitución operativa de las selecciones histórica y reservada siguen pendientes de PostgreSQL. [Evidencia aislada y alcance pendiente](docs/sesiones/retirada-rest-green-funcional-limpieza.md#verificación-aislada) · [Tareas 3.2 y 3.4](openspec/changes/archive/2026-12-31-retirada-rest/tasks.md#3-cobertura-funcional-y-limpieza)

### Retirada REST GREEN aislado de seguridad y checklist

**Intervención humana** — Se autorizó registrar el GREEN aislado de 4.2 y 4.4 sobre el RED `6590243` y conservar abiertas ambas tareas hasta completar las acreditaciones pendientes.

**Uso de Codex con OpenSpec** — Codex adaptó el transporte reservado de sesión, cookies, pedidos y recorrido E al contrato GraphQL aprobado. El observador coteja el documento y las variables antes de delegar a Apollo. Se conservaron la propiedad por ID y sesión, el drenaje antes de limpiar y el confinamiento de imágenes. CA-72 salió de la selección reservada porque correspondía al doble intento de alta REST. El checklist verifica el 404 de la superficie retirada, la ausencia de diagnóstico, los controles efectivos de imágenes y la lista exacta de hosts autorizados para conectividad. [Matriz y verificación aislada](docs/sesiones/retirada-rest-green-seguridad.md)

**Resultado verificado** — Pasaron 165/165 pruebas de la selección RED con la guarda PostgreSQL activa y 39/39 controles críticos del checklist local. Los reintentos focalizados dieron 155/155 en cuatro suites y 48/48 en el observador HTTP y el recorrido E. Estas dos selecciones se solapan. Pasaron 19/19 pruebas del transporte puro y 9/9 pruebas de conectividad aislada, precarga y drenaje. También pasaron `typecheck`, OpenSpec estricto y `git diff --check`. Se conservaron las pruebas RED y el SDL. [Detalle de las corridas](docs/sesiones/retirada-rest-green-seguridad.md#verificación-aislada)

**Pendientes** — CA-75 y CA-76 conservan sus aserciones originales. Su transporte reservado aún referencia REST y ambos escenarios quedan sin acreditar. Las pruebas GraphQL con hosts inocuos verificaron el mensaje fijo y cero llamadas al ejecutor simulado. Siguen pendientes la acreditación de fuentes de la revisión final, la persistencia y los perfiles reales de seguridad y checklist. La ejecución se limitó a comprobaciones aisladas sin Docker ni PostgreSQL real. [Impedimento de CA-75/76](docs/sesiones/retirada-rest-green-seguridad.md#seguimiento-de-ca-75-y-ca-76) · [Tareas abiertas](openspec/changes/archive/2026-12-31-retirada-rest/tasks.md#4-seguridad-y-admisión)

### Retirada REST GREEN aislado de composición de runners

**Intervención humana** — Se autorizó registrar el GREEN de 5.2 revisado sobre `11f949f`, incluida la cobertura adicional de Reportes CA-1.

**Uso de Codex con OpenSpec** — Se alinearon los comandos, inventarios y el descubrimiento. Las tres suites REST se conservaron en `tests/historicos-rest/` con sus aserciones originales. La evidencia identifica sus equivalentes y las retiradas aprobadas. El descubrimiento raíz excluye el bloque de pedidos reservados. El reportero rechaza casos históricos duplicados aunque el conteo coincida, y cada selección reservada de seguridad coteja su propio grafo. [Cotejo y evidencia](docs/sesiones/retirada-rest-green-composicion.md)

**Resultado verificado** — Pasaron **44/44 pruebas** de la selección RED con la guarda de PostgreSQL activa. Los **2 subcasos adicionales de Reportes CA-1** pasaron en su primera ejecución. Las diez solicitudes de las cinco consultas con sid desconocida o sesión ADMIN vencida devolvieron `UNAUTHENTICATED` sin datos. El almacén eliminó las cinco sesiones vencidas. También pasaron `typecheck`, OpenSpec estricto y `git diff --check`. Se conservaron las pruebas RED.

**Pendientes** — CA-75/76 y las acreditaciones de fuentes, persistencia, perfiles reales y cierre siguen pendientes. Estas verificaciones se realizaron sin Docker ni PostgreSQL real. [Seguimiento de CA-75/76](docs/sesiones/retirada-rest-green-seguridad.md#seguimiento-de-ca-75-y-ca-76)


### Retirada REST: correcciones de la batería aislada sobre 24d0bdb

**Correcciones revisadas** — Cinco casos históricos de Node todavía preparaban la sesión mediante el login REST retirado. Se migró esa preparación al transporte GraphQL, conservando la cookie y las aserciones de los casos. La verificación de test:todo ahora distingue el patrón de exclusión entrecomillado de los archivos y comprueba ambos. El inventario de falla 30 dejó de exigir los seis routers retirados. Se cotejaron las dependencias añadidas de TP4 y se actualizaron 13 huellas específicas de esa selección. Las 73 huellas históricas, el grafo de CA-31, los inventarios y los rechazos ante fuentes alteradas se conservaron.

**Evidencia** — Pasaron 24 pruebas focalizadas de inventario, falla 30, sesión y los dos casos que antes habían agotado el plazo. Pasaron después 27 pruebas focalizadas de admisión de seguridad. En la corrida completa y válida, npm run test:vitest terminó con salida 0, 2254/2254 pruebas y 137/137 archivos, con Node 22.23.3 y un worker en Windows. Se usó la guarda PostgreSQL, sin variables de destinos reales ni Docker. El intento inicial mediante el binario directo de Vitest no aportó evidencia válida para las suites que requieren npm_execpath. La ejecución mediante npm corrigió la entrada sin modificar esas pruebas.

**Alcance** — Pasaron typecheck y git diff --check. La ejecución completa de Node contra PostgreSQL, las acreditaciones reales y CA-75/76 siguen pendientes. El fallo de ping en Windows permanece separado. No se repitieron auditorías ni se ejecutó npm test. [Detalle del grafo y las comprobaciones aisladas](docs/sesiones/retirada-rest-green-composicion.md#revisión-posterior-del-grafo-tp4)

### Retirada REST: seguimiento de la corrida WSL2 sobre f069bd6

**Resultado informado por E** — En Ubuntu WSL2, npm test sobre f069bd6 registró 2254/2254 pruebas Vitest y 299/302 en Node. Los tres fallos de Node fueron CA-13 de medición de DataLoader, CA-3 de contexto GraphQL y CA-22 de ping con spawn EPERM.

**Correcciones** — CA-13 lee el rol BARISTA desde data.login y conserva la comparación de los 20 pedidos y el límite de una a tres consultas SQL. CA-3 obtiene la cookie del login en la app real y consulta el contexto en el esquema reducido, con las mismas aserciones de estado, ausencia de errores e identidad. Pasaron typecheck y git diff --check antes de registrar este commit. Los casos corregidos quedan pendientes de ejecución en WSL2.

**Recuperación y alcance** — Se preparó la conciliación y revisión del cierre de la delegación histórica bajo custodia. CA-22 conserva su fallo y diagnóstico separados. [Procedimiento de recuperación WSL2](docs/sesiones/retirada-rest-recuperacion-historico-wsl2-f069bd6.md)

### 2026-12-31 · Integrante E · Cierre de retirada REST

**Intervención humana** — E ejecutó las pruebas en los perfiles autorizados, confirmó las conformidades operativas con el equipo y comunicó la aceptación de D de R1/R2, las selecciones y perfiles de frontend. Se conservaron las constancias y logs privados en custodia, sin incorporarlos al repositorio. E revisó los fallos y autorizó solo las correcciones de alcance aprobado.

**Uso de IA** — ChatGPT asistió con comandos, interpretación de resultados, traslado entre equipos mediante bundles, recuperación supervisada, recopilación de hashes y preparación del cierre documental. Codex asistió en la computadora sin Docker con los ciclos RED/GREEN del complemento histórico (`933fe17`/`758c578`) y del grafo CA-31 (`71821c5`/`d500ac5`), verificaciones aisladas y matriz por caso. La evidencia operativa procede de las ejecuciones informadas por E, no de las simulaciones de Codex. Se conservaron el SDL y los dos endpoints REST requeridos.

**Resultado** — Sobre `d500ac5` pasaron las baterías funcionales Node y Vitest en perfiles local y Docker, seguridad reservada e histórica, CA-31 independiente, Compose reconstruido, checklist 39/39, typecheck y codegen:check. Playwright CA-11/12 se reutiliza exclusivamente como evidencia de `0dd20cc`. OpenSpec estricto pasó en el GREEN de `d500ac5`; se vuelve a validar el diff documental antes del PR. [Registro final y correcciones por commit](docs/sesiones/retirada-rest-validacion-final-d500ac5.md). Implementación publicada en PR #308, pendiente de revisión del equipo.

## 2026-12-31 · Integrante A (Alesio Fabián Cragno) · Cierre documental de catálogo de variedades

**Intervención humana** — Conforme al acuerdo con E, se reutilizó su regresión general del 31/12 ejecutada sobre `d500ac5`. La ejecución individual reservada de CA-1 conserva su acreditación del 23/12 en `5f7aedd`. Se preservaron el RED original, las salvedades históricas y la justificación aprobada para retirar la comprobación del formato REST transitorio de variedades. [Registro operativo de E](docs/sesiones/retirada-rest-validacion-final-d500ac5.md) · [Evidencia de CA-1 a CA-5](openspec/changes/archive/2026-12-31-catalogo-variedades/tasks.md#evidencia-por-criterio)

**Uso de Codex** — Codex comprobó con Git que `d500ac5` es ancestro de `dev` en `f780676`, merge del PR #308. Entre ambos árboles solo cambiaron siete archivos documentales. Coinciden las fuentes de catálogo GraphQL, autorización y panel, las pruebas y la configuración de ejecución. Las corridas acreditadas corresponden a `d500ac5`.

**Resultado** — La tarea **4.1** se cerró con `npm test` de E en WSL2 privado, con **302/302 pruebas Node y 2257/2257 Vitest en 138 archivos**, salida `0`, más el complemento Node y Vitest aislado en Docker con los mismos totales. La tarea **4.2** se cerró con `npm run test:seguridad`, salida `0`, cinco selecciones liberadas y el cierre confirmado del complemento histórico de 17 archivos. El checklist de Compose acreditó **✔ 39/39 controles críticos** y conservó los avisos AUTH-13 y CFG-05. La tarea **5.2** se cerró con la revisión del alcance y la consolidación de CA-1 a CA-5. `openspec validate catalogo-variedades --strict` y `git diff --check` terminaron con salida `0`. Quedaron **14/14 tareas completas**, con revisión manual del equipo pendiente antes del archivo. [Archivo de tareas y evidencia del cierre](openspec/changes/archive/2026-12-31-catalogo-variedades/tasks.md#cierre-documental-con-la-evidencia-del-31122026)

**Alcance** — El cierre fue documental. No se repitieron las baterías ni CA-1, no se accedió a PostgreSQL y no se modificaron funcionalidades, código ni pruebas.

**Sesión de Codex** — [Cierre documental de catálogo de variedades, versión abreviada](docs/sesiones/2026-12-31-cierre-catalogo-variedades-abreviada.md).

### 2026-12-31 · Revalidación común y archivado de retirada REST

ChatGPT asistió con la revisión de las constancias vigentes, los comandos de validación, el diagnóstico de permisos del checkout y la sincronización de las especificaciones aprobadas. E ejecutó las pruebas, verificó los resultados y conservó las evidencias privadas. No se utilizaron nuevas sesiones de Codex ni se modificó código de la aplicación.

[Registro de validación y archivado](docs/sesiones/retirada-rest-validacion-comun-8f745b0.md).
