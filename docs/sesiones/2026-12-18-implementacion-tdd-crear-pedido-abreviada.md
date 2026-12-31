# Codex conversation

[Contenido omitido por extensión]

## User
Usá openspec-apply-change para comenzar el change aprobado crear-pedido.
    - [ ] 4.1 Test (rojo) CA-2, CA-5 y CA-12. Probar mesas 1 y 20, privacidad de cliente y rechazo de 0 y 21. Verificar el fallo del comportamiento pendiente con npm test.
    - [ ] 4.3 Test (rojo) CA-3, CA-4, CA-13 y CA-14. Probar cliente de 100 caracteres con ADMIN, opcionales nulos y nombres vacíos, en blanco o de 101 caracteres. Verificar el fallo del comportamiento pendiente con npm test.
    - [ ] 5.3 Test (rojo) CA-21. Pedir dos cafés y un muffin y comprobar la persistencia desde otra conexión. Verificar el fallo del comportamiento pendiente con npm test.
    - [ ] 6.1 Test (rojo) CA-22. Simular un fallo al insertar el segundo ítem y comprobar desde otra conexión si quedan filas parciales. Restaurar la simulación al terminar. Verificar el fallo del comportamiento pendiente con npm test.
[Contenido omitido por extensión]

## Assistant
## crear-pedido — 2/28 tareas completadas
| `npm test` | ✅ 361/361 |
| `check:security` | ✅ 37/37 críticos, 3 recomendaciones pendientes |
- **Atomicidad:** el servicio actual usa consultas independientes y puede dejar escrituras parciales. `db.pool` permite implementar la transacción prevista.
[Contenido omitido por extensión]

## User
Continuá exclusivamente con la tarea 1.3 de crear-pedido mediante openspec-apply-change.
Cubrí CA-19 y CA-20 mediante tests REST que verifiquen los tres casos identificados: 100 unidades permitidas, omisión de mesa y omisión de cliente.
    $ git diff --stat; docker compose exec -T app npm test 2>&1 | Select-String 'CA-19: REST|CA-20: REST|sin mesa|sin cliente|^not ok|^# (tests|pass|fail)|passed|expected:|actual:'; Write-Output "Exit $LASTEXITCODE"
| CA-20 | Sin mesa, HTTP 400 y cero escrituras | ✅ |
| CA-20 | Sin cliente, HTTP 400 y cero escrituras | ✅ |
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 1.3 completada — 3/28 tareas.**
También verifiqué el formato exacto de los errores REST e incorporé limpieza automática de datos temporales.
**`npm test` en Docker:** 365/365 pruebas aprobadas.
Tests existentes intactos. Sin cambios productivos, modificaciones de especificaciones ni commits. **2.1 permanece pendiente.**
[Contenido omitido por extensión]

## User
Continuá exclusivamente con la tarea 2.1 de crear-pedido mediante openspec-apply-change.
    $ docker compose exec -T app npm test 2>&1 | Select-String 'Cannot return|CA-1: crea un pedido|not ok|^# (pass|fail|tests)|INTERNAL_SERVER_ERROR|passed|failed|error TS'; Write-Output "exit $LASTEXITCODE"
    - [x] 1.3 Regresión REST (CA-19 y CA-20). Ejecutar los tests existentes y cubrir solo los casos faltantes. Comprobar HTTP 201 para 100 unidades y HTTP 400 sin mesa o cliente. Conservar los que ya pasen y repetirlos tras cada cambio del servicio.
    $ $old=docker compose exec -T app cat package.json; if (($old -join "`n").Trim() -ceq (Get-Content -Raw package.json).Replace(' tests/crear-pedido.test.ts','').Replace("`r","").Trim()) {docker compose cp package.json app:/app/package.json} else {docker compose exec -T app npm pkg set "scripts.test:node=$((Get-Content -Raw package.json | ConvertFrom-Json).scripts.'test:node')"}; docker compose exec -T app npm test 2>&1 | Select-String 'Cannot return|CA-1: crea un pedido|not ok|^# (pass|fail|tests)|Error interno|passed| failed'; Write-Output "exit $LASTEXITCODE"
Agregué CA-1 en `tests/crear-pedido.test.ts` con todas las verificaciones solicitadas, incluida la persistencia en PostgreSQL.
[Contenido omitido por extensión]

## Assistant
🔴 **Tarea 2.1 completada — RED legítimo (4/28).**
**Resultados de `npm test` en Docker:**
| Node | 127 aprobados, 1 fallo esperado |
- ✅ Typecheck aprobado.
[Contenido omitido por extensión]

## User
Continuá exclusivamente con la tarea 2.2 de crear-pedido. El commit RED de CA-1 ya está realizado.
Preservá el contrato REST y verificá CA-1, CA-19 y CA-20. No alteres los tests aprobados ni adelantes funcionalidades de ciclos posteriores.
OpenSpec confirma 4/28 tareas completas y el commit RED de CA-1. Voy a compartir la persistencia con REST y reutilizar la consulta de productos activos del catálogo. El permiso de lectura de `cliente` se aplicará en el propio campo.
    $ git diff --check; git diff --stat; docker compose exec -T app npm run typecheck; Write-Output "typecheck $LASTEXITCODE"; docker compose exec -T app npm test 2>&1 | Select-String 'CA-1: crea un pedido|CA-19: REST|CA-20: REST|sin mesa|sin cliente|not ok|^# (pass|fail|tests)|passed| failed|Error interno'; Write-Output "test $LASTEXITCODE"
Pasaron CA-1, CA-19, CA-20, la suite completa y `typecheck`. También comprobé el resolver con un nombre presente. Lo ocultó sin sesión y con rol CLIENTE, y lo mostró a BARISTA, MOZO y ADMIN. Voy a marcar 2.2.
[Contenido omitido por extensión]

## Assistant
🟢 **Tarea 2.2 completada — GREEN (5/28).**
| `npm test` | ✅ 366/366 |
| `typecheck` | ✅ |
La atomicidad transaccional permanece pendiente para su ciclo correspondiente.
[Contenido omitido por extensión]

## User
Continuá exclusivamente con la tarea 2.3 de crear-pedido mediante openspec-apply-change.
Escribí el test CA-11 según la especificación aprobada. Enviá cantidades 1.5 y "2" mediante variables GraphQL y verificá BAD_USER_INPUT, el mensaje fijo y la ausencia de escrituras.
    openspec/changes/crear-pedido\tasks.md:17:- [ ] 2.3 Verificación de integración CA-11. Enviar 1.5 y "2" mediante variables y comprobar BAD_USER_INPUT, mensaje fijo y cero escrituras. Conservar el resultado verde. Si falla antes del resolver, revisar el registro de formatError en servidor-graphql y documentar el bloqueo sin modificar otra funcionalidad.
    openspec/changes/crear-pedido\design.md:89:**Coerción de variables (CA-11).** GraphQL rechaza 1.5 y la cadena "2" para `Int!` antes de ejecutar el resolver o Zod. En Apollo Server 4.13.0, `isBadUserInputGraphQLError` reconoce ese error de variable y `UserInputError` le asigna `BAD_USER_INPUT`. El `formatError` de `src/graphql/seguridad.ts` ya conserva ese código y aplica el mensaje fijo. La verificación de extremo a extremo depende de que `servidor-graphql` registre el formateador en Apollo. Si falta esa integración, registrar el bloqueo en esa funcionalidad. CA-11 no requiere modificar el formateador ni capturar el error en la mutación.
    $ docker compose exec -T app npm test 2>&1 | Select-String 'CA-11: rechaza cantidades|cantidad 1.5|cantidad "2"|not ok|^# (pass|fail|tests)|passed| failed'; Write-Output "test $LASTEXITCODE"
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 2.3 completada — 6/28 tareas.**
CA-11 pasó en la primera ejecución y quedó como regresión.
**`npm test` en Docker: 440/440 aprobadas** (140 Node y 300 Vitest).
Sin cambios productivos, modificaciones de especificaciones ni commits. **3.1 permanece pendiente.**
[Contenido omitido por extensión]

## User
Continuemos con openspec-apply-change para crear-pedido, exclusivamente con la tarea 3.1.
- Agregá los tests correspondientes a CA-7 y CA-8: lista vacía y lista de 21 ítems válidos.
No modifiques código productivo, especificaciones ni tests anteriores. No realices commits ni avances con la tarea 3.2. Detenete para mi revisión.
    $ docker compose exec -T app npm test 2>&1 | Select-String 'CA-7: rechaza una lista|CA-8: rechaza 21|not ok|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "test $LASTEXITCODE"
Ambos verifican `BAD_USER_INPUT`, el mensaje fijo «Los datos enviados no son válidos.» y cero escrituras en `pedidos` y `pedido_items`.
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 3.1 completada — 7/28 tareas (25 %).**
Ambos tests pasaron en la primera ejecución y quedaron como regresiones.
**`npm test` en Docker: 442/442 aprobadas** (142 Node y 300 Vitest).
Sin cambios productivos, modificaciones de especificaciones, alteraciones de tests anteriores ni commits.
[Contenido omitido por extensión]

## User
Continuá con openspec-apply-change para crear-pedido, exclusivamente con la tarea 3.2.
Ejecutá npm test y npm run typecheck dentro de Docker. Marcá la tarea 3.2 solo si las verificaciones pasan.
    openspec/changes/crear-pedido\tasks.md:21:- [x] 3.1 Test (rojo) CA-7 y CA-8. Enviar cero y 21 renglones. Verificar el fallo del comportamiento pendiente con npm test.
    openspec/changes/crear-pedido\tasks.md:38:- [ ] 5.2 Implementar (verde) CA-16 y CA-17. Buscar los productos activos en bloque con SQL parametrizado y rechazar el pedido completo ante faltantes. Confirmar que pasen los casos anteriores y los del ciclo.
    $ docker compose exec -T app npm run typecheck; Write-Output "typecheck $LASTEXITCODE"; docker compose exec -T app npm test 2>&1 | Select-String 'CA-7: rechaza una lista|CA-8: rechaza 21|CA-19: REST|CA-20: REST|not ok|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "test $LASTEXITCODE"
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 3.2 completada — 8/28 tareas (28,6 %).**
| `npm test` | ✅ 442/442 |
| `npm run typecheck` | ✅ |
La lectura en bloque y la atomicidad quedan pendientes para sus ciclos correspondientes.
[Contenido omitido por extensión]

## User
Revisá exclusivamente el cambio del mensaje Producto no disponible. por Pedido inválido. realizado en la tarea 3.2.
Si corresponde corregirlo, ejecutá nuevamente npm test. Informá el resultado y detenete sin realizar commits.
    87:Traducir errores de validación y referencias inválidas a `BAD_USER_INPUT` con «Los datos enviados no son válidos.». Usar el formateador común para errores previos al resolver y fallos inesperados (decisiones 30, 31 y 34). Una falla inesperada de escritura devuelve `INTERNAL_SERVER_ERROR` con «Error interno.». Nunca exponer SQL, trazas, datos de entrada ni detalles de Zod.
    89:**Coerción de variables (CA-11).** GraphQL rechaza 1.5 y la cadena "2" para `Int!` antes de ejecutar el resolver o Zod. En Apollo Server 4.13.0, `isBadUserInputGraphQLError` reconoce ese error de variable y `UserInputError` le asigna `BAD_USER_INPUT`. El `formatError` de `src/graphql/seguridad.ts` ya conserva ese código y aplica el mensaje fijo. La verificación de extremo a extremo depende de que `servidor-graphql` registre el formateador en Apollo. Si falta esa integración, registrar el bloqueo en esa funcionalidad. CA-11 no requiere modificar el formateador ni capturar el error en la mutación.
No modifiqué archivos ni repetí `npm test`, dado que no hubo correcciones. Se mantiene el último resultado de **442/442 pruebas aprobadas**.
[Contenido omitido por extensión]

## Assistant
**El cambio es compatible con la especificación y no requiere corrección.**
- `Pedido inválido.` es un mensaje interno que contempla los distintos rechazos del servicio.
No modifiqué archivos ni repetí `npm test`, dado que no hubo correcciones. Se mantiene el último resultado de **442/442 pruebas aprobadas**.
Sin commits. Detenido para tu revisión.
[Contenido omitido por extensión]

## User
Continuá con openspec-apply-change para crear-pedido, exclusivamente con la tarea 3.3.
- Verificá BAD_USER_INPUT, el mensaje fijo aprobado y cero escrituras en pedidos y pedido_items.
    Respetar CA-10 de autorizacion-rol sin exigir sesión en la mutación. En `Pedido.cliente`, usar `tieneRol` para mostrar
CA-9 y CA-10 pasaron en la primera corrida con las validaciones actuales de Zod. Los tres valores devolvieron el error esperado y los recuentos de ambas tablas quedaron iguales. Espero el resultado completo antes de marcar 3.3.
    $ docker compose exec -T app npm test 2>&1 | Select-String 'CA-9: rechaza cantidades|CA-10: rechaza 21|ok [12] - cantidad (-1|0)$|not ok|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "test $LASTEXITCODE"
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 3.3 completada — 9/28 tareas (32,1 %).**
Los nuevos tests pasaron en la primera ejecución gracias a las validaciones existentes de Zod. Quedan como regresiones.
**`npm test` en Docker: 446/446 aprobadas** (146 Node y 300 Vitest). Sin regresiones.
Sin cambios productivos, modificaciones de especificaciones, alteraciones de tests anteriores ni commits.
[Contenido omitido por extensión]

## User
Continuá con openspec-apply-change para crear-pedido, exclusivamente con la tarea 3.4.
Ejecutá npm test dentro de Docker y marcá la tarea 3.4 únicamente si todas las verificaciones pasan.
    Respetar CA-10 de autorizacion-rol sin exigir sesión en la mutación. En `Pedido.cliente`, usar `tieneRol` para mostrar
Comprobé que GraphQL y PostgreSQL conservan las cantidades 1 y 20 en el mismo pedido. También verifiqué que una cantidad inválida en el segundo ítem rechaza el pedido completo sin escrituras. CA-19 y CA-20 de REST pasaron.
        docker compose exec -T app npm test 2>&1 | Select-String 'CA-9: rechaza cantidades|CA-10: rechaza 21|CA-19: REST|CA-20: REST|not ok|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "test $LASTEXITCODE"
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 3.4 completada — 10/28 tareas (35,7 %).**
| Compatibilidad REST (CA-19 y CA-20) | ✅ |
| `npm test` en Docker | ✅ 446/446 |
Sin modificar especificaciones ni tests existentes. Sin commits.
[Contenido omitido por extensión]

## User
Continuá con openspec-apply-change para crear-pedido, exclusivamente con la tarea 3.5.
Agregá el test correspondiente a CA-15 según la especificación aprobada, contemplando identificadores de productos:
Verificá BAD_USER_INPUT, el mensaje fijo aprobado y cero escrituras en pedidos y pedido_items.
      - [ ] 4.1 Test (rojo) CA-2, CA-5 y CA-12. Probar mesas 1 y 20, privacidad de cliente y rechazo de 0 y 21. Verificar
    $ docker compose exec -T app npm test 2>&1 | Select-String 'CA-15: rechaza identificadores|ok [1-6] - productoId|not ok|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "test $LASTEXITCODE"
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 3.5 completada — 11/28 tareas (39,3 %).**
**`npm test` en Docker: 453/453 aprobadas** (153 Node y 300 Vitest).
Las validaciones existentes ya cumplen estos casos. Quedan como regresiones, sin RED artificial.
Sin cambios productivos, modificaciones de especificaciones, alteraciones de tests anteriores ni commits.
[Contenido omitido por extensión]

## User
Continuá con openspec-apply-change para crear-pedido, exclusivamente con la tarea 3.6.
Ejecutá npm test y npm run typecheck dentro de Docker. Confirmá CA-15 y la ausencia de regresiones.
Pasaron `typecheck`, los seis casos de CA-15 y las regresiones REST. Con una consulta simulada comprobé que ambos límites llegan intactos a SQL y que un ID inválido en el segundo ítem evita toda consulta o conexión.
    $ docker compose exec -T app npm run typecheck; Write-Output "typecheck $LASTEXITCODE"; docker compose exec -T app npm test 2>&1 | Select-String 'CA-15: rechaza identificadores|ok [1-6] - productoId|CA-19: REST|CA-20: REST|not ok|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "test $LASTEXITCODE"
        # Subtest: CA-19: REST acepta 100 unidades y calcula el total
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 3.6 completada — 12/28 tareas (42,9 %).**
| Compatibilidad REST | ✅ |
| `npm test` en Docker | ✅ 453/453 |
| `npm run typecheck` | ✅ |
[Contenido omitido por extensión]

## User
Continuá con openspec-apply-change para crear-pedido, exclusivamente con la tarea 4.1.
    $ git status --short; openspec list --json | ConvertFrom-Json | Select-Object root; (openspec status --change crear-pedido --json | ConvertFrom-Json).schemaName; $a=openspec instructions apply --change crear-pedido --json | ConvertFrom-Json; $a.progress | Format-List; $a.tasks[12] | Format-List; $a.state; $a.lifecycle; $a.lifecycleError; $a.operationGuidance; $a.contextFiles.psobject.Properties.Value | ForEach-Object {Get-Content -Encoding UTF8 $_ | Select-String 'CA-2 |CA-5 |CA-12 |4.1 |mesaId 1|mesaId 20|tieneRol' -Context 0,4 }; Get-Content -Encoding UTF8 tests/crear-pedido.test.ts -First 56; Get-Content -Encoding UTF8 tests/crear-pedido.test.ts -Tail 35; rg 'Mesa y cliente|Pedido.cliente|Mesas válidas' decisiones.md; rg 'esquemaRetiro' src/graphql/resolvers/mutation.ts -A8; Get-Content src/graphql/resolvers/pedido.ts
    description : 4.1 Test (rojo) CA-2, CA-5 y CA-12. Probar mesas 1 y 20, privacidad de cliente y rechazo de 0 y 21.
    $ docker compose exec -T app npm test 2>&1 | Select-String 'CA-2: crea un pedido|CA-5: guarda|CA-12: rechaza mesas|ok [12] - mesa |not ok|error:.*BAD_USER_INPUT|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "test $LASTEXITCODE"; docker compose exec -T app npm run typecheck; Write-Output "typecheck $LASTEXITCODE"
- `npm test` — 456 aprobadas y 4 fallos esperados, incluido el test padre de CA-5.
[Contenido omitido por extensión]

## Assistant
🔴 **Tarea 4.1 completada — RED legítimo (13/28 tareas, 46,4 %).**
- `npm test` — 456 aprobadas y 4 fallos esperados, incluido el test padre de CA-5.
- `typecheck` — ✅
- Limpieza mediante rollback — ✅ Recuentos idénticos antes y después.
[Contenido omitido por extensión]

## User
Continuá con openspec-apply-change para crear-pedido, exclusivamente con la tarea 4.2.
    $ git status --short; openspec list --json | ConvertFrom-Json | Select-Object root; (openspec status --change crear-pedido --json | ConvertFrom-Json).schemaName; $a=openspec instructions apply --change crear-pedido --json | ConvertFrom-Json; $a.progress | Format-List; $a.tasks[13] | Format-List; $a.state; $a.lifecycle; $a.lifecycleError; $a.operationGuidance; $a.contextFiles.psobject.Properties.Value | ForEach-Object {Get-Content -Encoding UTF8 $_ | Select-String 'CA-2 |CA-5 |CA-12 |4.2 |cliente presente|tieneRol' }; Get-Content -Encoding UTF8 src/graphql/resolvers/index.ts,src/graphql/resolvers/pedido.ts,src/graphql/resolvers/mesa.ts; rg -n 'crearParaRetirar|Mesa\.pedidos|MAX.*MESA|MESA.*MAX|export const Mesa|export const Pedido' src tests; Get-Content -Encoding UTF8 src/graphql/resolvers/mutation.ts -First 117; Get-Content src/graphql/generated/types.ts | Select-Object -Index ((68..82)+(183..194)); Get-Content -Encoding UTF8 src/services/pedidos.service.ts | Select-Object -Skip 133 -First 32; Get-Content src/graphql/loaders.ts -First 45
    #### Scenario: CA-5 límite superior de mesa y privacidad
CA-2 y los dos subcasos de CA-5 pasaron a verde. También pasaron CA-12, las regresiones REST y `typecheck`. En una comprobación adicional con datos simulados, `Pedido.cliente` y `Mesa.pedidos` protegieron los datos incluso al consultar con alias. Falta el cierre de las suites.
    $ docker compose exec -T app npm run typecheck; Write-Output "typecheck $LASTEXITCODE"; foreach ($s in 'test','test:seguridad') { $s; docker compose exec -T app npm run $s 2>&1 | Select-String 'CA-2: crea un pedido|CA-5: guarda|CA-12: rechaza mesas|ok [12] - mesa |CA-19: REST|CA-20: REST|not ok|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "exit $LASTEXITCODE" }
[Contenido omitido por extensión]

## Assistant
🟢 **Tarea 4.2 completada — GREEN (14/28 tareas, 50 %).**
| `npm test` | ✅ 460/460 |
| `npm run test:seguridad` | ✅ 134/134 |
| `npm run typecheck` | ✅ |
[Contenido omitido por extensión]

## User
Antes de cerrar la tarea 4.2, revisá si el diseño aprobado exige validar también el rango de mesaId dentro del servicio crearDesdeGraphQL, además de Zod.
    85:Verificar de 1 a 20 ítems y cantidades enteras de 1 a 20 también en el servicio de creación GraphQL. Para CA-15, comprobar antes de consultar que el ID represente un entero entre 1 y 2147483647. `productos.id` es SERIAL y `pedido_items.producto_id` es INTEGER. Rechazar decimales sin truncarlos y valores fuera de rango antes de enviarlos a PostgreSQL. No convertir cantidades de texto. Aplicar las decisiones 12, 18, 22 y 23.
    95:Respetar CA-10 de autorizacion-rol sin exigir sesión en la mutación. En `Pedido.cliente`, usar `tieneRol` para mostrar el dato solo a BARISTA, MOZO y ADMIN, devolviendo null sin error para los demás. Mantener el control de `Mesa.pedidos` del mismo cambio (decisiones 2 y 28). La autorización de lectura de campos anidados es independiente de la creación.
    25:#### Scenario: CA-3 cliente sin mesa
    31:#### Scenario: CA-4 opcionales nulos
[Contenido omitido por extensión]

## Assistant
**No corresponde agregar otra validación de `mesaId` en el servicio.**
- `Pedido.cliente` mantiene la privacidad mediante `tieneRol`.
- La validación actual de cliente es compatible con CA-3, CA-4, CA-13 y CA-14. Su comprobación formal queda pendiente de 4.3.
No realicé modificaciones adicionales ni repetí las pruebas. Se mantienen los últimos resultados de 460 funcionales, 134 de seguridad y typecheck aprobados.
[Contenido omitido por extensión]

## User
Continuá con openspec-apply-change para crear-pedido, exclusivamente con la tarea 4.3.
    description : 4.3 Test (rojo) CA-3, CA-4, CA-13 y CA-14. Probar cliente de 100 caracteres con ADMIN, opcionales nulos
Los cuatro criterios pasaron en la primera corrida. CA-3 verificó la lectura autorizada y la persistencia del nombre completo. CA-13 y CA-14 confirmaron el mensaje fijo y cero escrituras. Espero el cierre de la suite y de `typecheck`.
    $ docker compose exec -T app npm test 2>&1 | Select-String 'CA-3: ADMIN puede|CA-4: admite mesa|CA-13: rechaza un cliente|CA-14: rechaza un cliente|not ok|^# (pass|fail|tests|skipped)|passed| failed|error:.*(Error|assert)' ; Write-Output "test $LASTEXITCODE"; docker compose exec -T app npm run typecheck; Write-Output "typecheck $LASTEXITCODE"
| CA-3 | Cliente de 100 caracteres, persistencia y lectura ADMIN | ✅ |
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 4.3 completada — 15/28 tareas (53,6 %).**
Los rechazos verifican `BAD_USER_INPUT`, el mensaje fijo y cero escrituras. Se incorporó limpieza automática mediante rollback y cierre de sesiones temporales.
- `npm test` — 466/466 aprobadas, sin regresiones.
- `npm run typecheck` — ✅
[Contenido omitido por extensión]

## User
Continuá con openspec-apply-change para crear-pedido, exclusivamente con la tarea 4.4.
    > Respetar CA-10 de autorizacion-rol sin exigir sesión en la mutación. En `Pedido.cliente`, usar `tieneRol` para
    > - [x] 4.3 Test (rojo) CA-3, CA-4, CA-13 y CA-14. Probar cliente de 100 caracteres con ADMIN, opcionales nulos y
    $ docker compose exec -T app npm run typecheck; Write-Output "typecheck $LASTEXITCODE"; foreach ($s in 'test','test:seguridad') { $s; docker compose exec -T app npm run $s 2>&1 | Select-String 'CA-3: ADMIN puede|CA-4: admite mesa|CA-13: rechaza un cliente|CA-14: rechaza un cliente|CA-19: REST|CA-20: REST|not ok|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "exit $LASTEXITCODE" }
    # Subtest: CA-3: ADMIN puede leer el cliente de 100 caracteres sin indicar mesa
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 4.4 completada — 16/28 tareas (57,1 %).**
| `npm test` | ✅ 466/466 |
| `npm run test:seguridad` | ✅ 134/134 |
| `npm run typecheck` | ✅ |
[Contenido omitido por extensión]

## User
Continuá con openspec-apply-change para crear-pedido, exclusivamente con la tarea 5.1.
    > - [ ] 5.2 Implementar (verde) CA-16 y CA-17. Buscar los productos activos en bloque con SQL parametrizado y rechazar
      - [ ] 5.3 Test (rojo) CA-21. Pedir dos cafés y un muffin y comprobar la persistencia desde otra conexión. Verificar
CA-16 y CA-17 pasaron en la primera corrida. Ambos comprobaron el mensaje fijo y cero escrituras antes del rollback. Voy a verificar también que el catálogo y los recuentos queden iguales después de ejecutar los dos casos de forma aislada.
    $ docker compose exec -T app npm test 2>&1 | Select-String 'CA-16: rechaza el pedido|CA-17: rechaza una unidad|not ok|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "test $LASTEXITCODE"
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 5.1 completada — 17/28 tareas (60,7 %).**
- `npm test` en Docker — 468/468 aprobadas.
- Aislamiento mediante transacciones y rollback.
Sin cambios productivos, modificaciones de especificaciones, alteraciones de tests anteriores ni commits. La lectura en bloque y la atomicidad permanecen pendientes.
[Contenido omitido por extensión]

## User
Continuá con la tarea 5.2 de crear-pedido mediante openspec-apply-change.
    description : 5.2 Implementar (verde) CA-16 y CA-17. Buscar los productos activos en bloque con SQL parametrizado y
    - [ ] 5.2 Implementar (verde) CA-16 y CA-17. Buscar los productos activos en bloque con SQL parametrizado y rechazar
    $ docker compose exec -T app npm run typecheck; Write-Output "typecheck $LASTEXITCODE"; docker compose exec -T app npm test 2>&1 | Select-String 'CA-16: rechaza el pedido|CA-17: rechaza una unidad|CA-19: REST|CA-20: REST|not ok|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "test $LASTEXITCODE"
        # Subtest: CA-19: REST acepta 100 unidades y calcula el total
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 5.2 completada — 18/28 tareas (64,3 %).**
| `npm test` en Docker | ✅ 468/468 |
| `npm run typecheck` | ✅ |
Sin adelantar la atomicidad, modificar especificaciones o tests, ni realizar commits.
[Contenido omitido por extensión]

## User
Continuá exclusivamente con la tarea 5.3 de crear-pedido mediante openspec-apply-change.
    description : 5.3 Test (rojo) CA-21. Pedir dos cafés y un muffin y comprobar la persistencia desde otra conexión.
      #### Scenario: CA-22 rollback ante fallo de escritura
    > ### 4. Persistencia atómica (CA-21 y CA-22)
    $ docker compose exec -T app npm test 2>&1 | Select-String 'CA-21: otra conexión|not ok|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "test $LASTEXITCODE"; docker compose exec -T app npm run typecheck; Write-Output "typecheck $LASTEXITCODE"
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 5.3 completada — 19/28 tareas (67,9 %).**
- `npm test` — ✅ 469/469.
- `npm run typecheck` — ✅
Sin cambios productivos, modificaciones de especificaciones ni commits. La atomicidad permanece pendiente.
[Contenido omitido por extensión]

## User
Continuá exclusivamente con la tarea 5.4 de crear-pedido mediante openspec-apply-change.
Voy a usar `openspec-apply-change` para verificar solo 5.4 de `crear-pedido`. Revisaré el cálculo y la persistencia de los importes, y ejecutaré la suite en Docker con atención a CA-21 y las regresiones REST.
    $ git status --short; openspec list --json | ConvertFrom-Json | Select-Object root; (openspec status --change crear-pedido --json | ConvertFrom-Json).schemaName; $a=openspec instructions apply --change crear-pedido --json | ConvertFrom-Json; $a.progress | Format-List; $a.tasks[19] | Format-List; $a.state; $a.lifecycle; $a.lifecycleError; $a.operationGuidance; $a.contextFiles.psobject.Properties.Value | ForEach-Object {Get-Content -Encoding UTF8 $_ | Select-String 'CA-21|12540|Cada precio unitario|calcularPrecio' }; rg -n 'calcularPrecio|precioUnitario|subtotal|precio_unitario|total =|pedido.total' src/services/pedidos.service.ts src/graphql/resolvers/mutation.ts; Get-Content -Encoding UTF8 tests/crear-pedido.test.ts -Tail 60; docker compose exec -T app npm test 2>&1 | Select-String 'CA-21: otra conexión|CA-19: REST|CA-20: REST|sin mesa$|sin cliente$|not ok|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "test $LASTEXITCODE"
    ### 4. Persistencia atómica (CA-21 y CA-22)
    - [x] 5.3 Test (rojo) CA-21. Pedir dos cafés y un muffin y comprobar la persistencia desde otra conexión. Verificar el
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 5.4 completada — 20/28 tareas (71,4 %).**
La implementación existente cumple CA-21. No fueron necesarios cambios productivos.
**`npm test` en Docker: 469/469 aprobadas.**
Sin modificar especificaciones ni tests. Sin adelantar la atomicidad ni realizar commits.
[Contenido omitido por extensión]

## User
Continuá exclusivamente con la tarea 5.5 de crear-pedido mediante openspec-apply-change.
- CA-6: máximo permitido de 20 renglones con 20 unidades cada uno. Verificar que se procesen y persistan los 20 renglones y las 400 unidades.
Voy a usar `openspec-apply-change` para ejecutar solo 5.5 de `crear-pedido`. Revisaré CA-18 y CA-6 y cómo comprobar los importes y la persistencia sin dejar pedidos temporales.
      ### 3. Compatibilidad REST transitoria (CA-19 y CA-20)
    $ docker compose exec -T app npm test 2>&1 | Select-String 'CA-18: conserva dos|CA-6: guarda 20|not ok|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "test $LASTEXITCODE"; docker compose exec -T app npm run typecheck; Write-Output "typecheck $LASTEXITCODE"
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 5.5 completada — 21/28 tareas (75 %).**
- `npm test` — ✅ 471/471.
- `npm run typecheck` — ✅
Sin cambios productivos, modificaciones de especificaciones ni tests anteriores. Sin commits.
[Contenido omitido por extensión]

## User
Continuá exclusivamente con la tarea 5.6 de crear-pedido mediante openspec-apply-change.
Confirmá que la implementación existente cumple CA-18 y CA-6, conservando cada renglón y cantidad al reconstruir el pedido desde la lectura en bloque.
    $ git status --short; openspec list --json | ConvertFrom-Json | Select-Object root; (openspec status --change crear-pedido --json | ConvertFrom-Json).schemaName; $a=openspec instructions apply --change crear-pedido --json | ConvertFrom-Json; $a.progress | Format-List; $a.tasks[21] | Format-List; $a.state; $a.lifecycle; $a.lifecycleError; $a.operationGuidance; $a.contextFiles.psobject.Properties.Value | ForEach-Object {Get-Content -Encoding UTF8 $_ | Select-String 'CA-18 |CA-6 |5.6 |deduplicación|52500|20 renglones' }; Get-Content -Encoding UTF8 src/services/pedidos.service.ts | Select-Object -Skip 148 -First 63; Get-Content -Encoding UTF8 tests/crear-pedido.test.ts -Tail 47; docker compose exec -T app npm test 2>&1 | Select-String 'CA-18: conserva dos|CA-6: guarda 20|not ok|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "test $LASTEXITCODE"
    description : 5.6 Implementar (verde) CA-18 y CA-6. Conservar cada renglón al reconstruir desde la lectura en bloque.
| CA-6 — 20 renglones y 400 unidades | ✅ |
[Contenido omitido por extensión]

## Assistant
✅ **Tarea 5.6 completada — 22/28 tareas (78,6 %).**
La implementación existente cumple el diseño aprobado. Solo se deduplican los identificadores durante la consulta SQL, conservando el orden, las cantidades y los renglones originales al persistir y devolver el pedido.
| `npm test` en Docker | ✅ 471/471 |
Sin modificar especificaciones ni tests. Sin commits.
[Contenido omitido por extensión]

## User
Continuá exclusivamente con la tarea 6.1 de crear-pedido mediante openspec-apply-change.
Agregá el test CA-22 de atomicidad conforme a la especificación y diseño aprobados.
    $ git status --short; openspec list --json | ConvertFrom-Json | Select-Object root; (openspec status --change crear-pedido --json | ConvertFrom-Json).schemaName; $a=openspec instructions apply --change crear-pedido --json | ConvertFrom-Json; $a.progress | Format-List; $a.tasks[22] | Format-List; $a.state; $a.lifecycle; $a.lifecycleError; $a.operationGuidance; $a.contextFiles.psobject.Properties.Value | ForEach-Object {Get-Content -Encoding UTF8 $_ | Select-String 'CA-22|6.1 |ROLLBACK|Error interno' -Context 0,3 }; Get-Content -Encoding UTF8 tests/crear-pedido.test.ts -First 10; Get-Content -Encoding UTF8 tests/crear-pedido.test.ts -Tail 17; Get-Content src/services/pedidos.service.ts | Select-Object -Skip 178 -First 38; Get-Content docker/initdb/01-esquema.sql | Select-Object -Skip 27 -First 17; Get-Content src/db.ts; rg -n 'TRIGGER|Client.prototype|pool.on\(' tests
    $ docker compose exec -T app npm run typecheck; Write-Output "typecheck $LASTEXITCODE"; docker compose exec -T app node --import tsx --test --test-name-pattern='CA-22:' tests/crear-pedido.test.ts
    $ docker compose exec -T app npm test 2>&1 | Select-String 'CA-22: revierte|not ok|cabeceras:|items: [01]$|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "test $LASTEXITCODE"; docker compose exec -T app npm run typecheck; Write-Output "typecheck $LASTEXITCODE"; git diff --check; git diff --numstat
[Contenido omitido por extensión]

## Assistant
🔴 **Tarea 6.1 completada — RED legítimo (23/28 tareas, 82,1 %).**
CA-22 confirmó la falta de atomicidad al provocar un fallo real de PostgreSQL durante la segunda inserción.
| Verificación | Resultado |
|---|---|
| `INTERNAL_SERVER_ERROR` y «Error interno.» | ✅ |
| Cabeceras parciales | 🔴 1, esperaba 0 |
| Ítems parciales | 🔴 1, esperaba 0 |
La comprobación utilizó otra conexión real, sin transacción externa. Los mocks se restauran y la limpieza quedó confirmada.
- `npm test` — 471 aprobadas, 1 fallo esperado. Sin regresiones.
- `npm run typecheck` — ✅
**Archivos modificados**
Sin cambios productivos, modificaciones de especificaciones ni tests anteriores. Sin commits.
[Contenido omitido por extensión]

## User
Continuá exclusivamente con la tarea 6.2 de crear-pedido mediante openspec-apply-change.
    $ git status --short; openspec list --json | ConvertFrom-Json | Select-Object root; (openspec status --change crear-pedido --json | ConvertFrom-Json).schemaName; $a=openspec instructions apply --change crear-pedido --json | ConvertFrom-Json; $a.progress | Format-List; $a.tasks[23] | Format-List; $a.state; $a.lifecycle; $a.lifecycleError; $a.operationGuidance; $a.contextFiles.psobject.Properties.Value | ForEach-Object {Get-Content -Encoding UTF8 $_ | Select-String 'CA-22|6.2 |ROLLBACK|REST transitoria' }; rg -n 'pool|aislar|prepararPedido|CA-\d+:' tests/crear-pedido.test.ts; Get-Content -Encoding UTF8 src/services/pedidos.service.ts | Select-Object -Skip 105 -First 116; rg -n 'pool.connect|ROLLBACK' src/services
La conexión dedicada no verá la desactivación de CA-17 y el rollback de los fixtures ya no limpiará los pedidos confirmados. ¿Aprobás adaptar solo la preparación y limpieza de aislarPedidoDeMesa (CA-2/5/12), prepararPedidoConCliente (CA-3/4/13/14) y aislarProductoActivo (CA-16/17)? Propongo productos temporales visibles entre conexiones, limpieza por ID y cierre y borrado del ADMIN temporal. Conservaré criterios, aserciones y CA-22 intactos.
CA-22 pasó sin cambios. La segunda conexión encontró cero cabeceras y cero ítems tras el fallo. CA-21 confirmó la persistencia tras el `COMMIT`, y CA-15 y `typecheck` también pasaron. Voy a ejecutar seguridad mientras queda pendiente la propuesta de ajuste de los fixtures.
        docker compose exec -T -e "PGOPTIONS=-c search_path=$schema" app npm test 2>&1 | Select-String 'CA-17: rechaza una unidad|CA-21: otra|CA-22: revierte|not ok|^# (pass|fail|tests|skipped)|passed| failed'; Write-Output "test $LASTEXITCODE"
[Contenido omitido por extensión]

## Assistant
🟡 **Tarea 6.2 implementada parcialmente — pendiente de aprobación de fixtures.**
Implementé la conexión dedicada, `BEGIN`, `COMMIT`, `ROLLBACK` y liberación mediante `finally`.
| CA-22 — Cero escrituras parciales y error protegido | ✅ |
| `npm run test:seguridad` | ✅ 134/134 |
[Contenido omitido por extensión]

## User
Apruebo la adaptación exclusivamente de los tres helpers identificados:

- aislarPedidoDeMesa
- prepararPedidoConCliente
- aislarProductoActivo

Utilizá datos temporales confirmados y visibles entre conexiones reales, con limpieza garantizada mediante finally o t.after.

Para CA-17, preferí un producto temporal inactivo antes que modificar permanentemente un producto del catálogo inicial.

Conservá todas las aserciones, criterios de aceptación y escenarios existentes. No elimines comprobaciones ni modifiques CA-22 para conseguir el GREEN.

Garantizá la limpieza de pedidos, productos, usuarios y sesiones temporales, incluso ante fallos. Evitá eliminaciones generales de datos.

Ejecutá nuevamente npm test, npm run test:seguridad y npm run typecheck en Docker.

Confirmá CA-17, CA-21 y CA-22 en verde y ausencia de regresiones. Marcá 6.2 únicamente si todas las verificaciones pasan.

Informá los cambios realizados en los fixtures y el servicio. No modifiques especificaciones, no hagas commits ni avances con la sección 7. Detenete para mi revisión.
[Contenido omitido por extensión]

## Assistant
🟢 **Tarea 6.2 completada — 24/28 tareas (85,7 %).**
- Una única conexión para `BEGIN`, lectura en bloque, inserciones y `COMMIT`.
- `ROLLBACK` ante rechazos o errores y liberación garantizada mediante `finally`.
- Validaciones previas, precios, permisos y contrato REST preservados.
Adapté exclusivamente los tres helpers autorizados. Utilizan productos temporales visibles entre conexiones y limpieza individual mediante `t.after`. CA-17 desactiva un producto temporal. Se conservaron los escenarios, las comprobaciones y CA-22 intacto.
| CA-21 — Persistencia tras COMMIT | ✅ |
| CA-22 — Cero escrituras parciales y error protegido | ✅ |
| `npm test` | ✅ 472/472 |
| `npm run test:seguridad` | ✅ 134/134 |
| `npm run typecheck` | ✅ |
[Contenido omitido por extensión]

## User
Completá exclusivamente la sección 7, tareas 7.1 a 7.4, de crear-pedido mediante openspec-apply-change.
    openspec\changes\gestion-pedidos\tasks.md:- [ ] 2.1 RED para CA-1, CA-2, CA-3 y CA-4. Incluir las pruebas en npm test. Con un doble del listado y una mesa de prueba aislada comprobar ambas rutas, roles, alias, fragmentos, listas vacías y propagación de null. Citar autorizacion-rol CA-1 a CA-5 y CA-17 a CA-19.
    openspec\changes\archive\2026-12-17-sesion\proposal.md:  - `tests/seguridad-sesion-graphql.test.ts`, en `test:seguridad`: CA-3 (GraphQL y REST), CA-4 a CA-6, CA-11 y CA-15 a CA-19.
    openspec\changes\archive\2026-12-17-sesion\design.md:- `tests/seguridad-sesion-graphql.test.ts` (`test:seguridad`): CA-3 (GraphQL y REST), CA-4 a CA-6, CA-11 y CA-15 a CA-19.
Pasaron las 134 pruebas de seguridad. Confirmé también que el PR #83 está integrado y que la suite funcional incluye CA-19 y CA-20 de REST. `test:todo` sigue en ejecución.
[Contenido omitido por extensión]

## Assistant
## ✅ Sección 7 completada
**OpenSpec: 28/28 tareas (100 %), estado `all_done`.**
Los 22 criterios de aceptación están aprobados tras integrar `dev`, incluido el PR #83.
| `npm test` | ✅ 472/472 |
| `npm run test:seguridad` | ✅ 134/134 |
| `npm run check:security` | ✅ 37/37 críticos |
| `npm run typecheck` | ✅ |
| `npm run codegen:check` | ✅ |
| `npm run test:todo` | ✅ 610/610 |
| `openspec validate crear-pedido --strict` | ✅ |
| `git diff --check` | ✅ |
La persistencia utiliza una única conexión con `BEGIN`, `COMMIT`, `ROLLBACK` y liberación garantizada.
**Evidencia de atomicidad (CA-22):** se provocó un fallo real de PostgreSQL durante la segunda inserción. Otra conexión confirmó cero cabeceras y cero ítems parciales. GraphQL devolvió `INTERNAL_SERVER_ERROR` con «Error interno.», sin exponer SQL ni trazas.
Los 22 criterios y las 610 pruebas de la suite completa pasaron correctamente.
[Contenido omitido por extensión]
