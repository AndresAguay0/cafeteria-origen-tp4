## 1. Aprobación y preparación

- [x] 1.1 Aprobar la propuesta/spec y resolver los pendientes señalados en `design.md` antes de fijar valores operativos. Aprobadas y mergeadas por PR #88 y #91; valores operativos de testing registrados en el design.
- [x] 1.2 Inspeccionar el esquema PostgreSQL, foreign keys, secuencias, manejo de sesiones y bootstrap; documentar la lista cerrada de objetos de reset. Inspección de `docker/initdb/01-esquema.sql`, `src/db.ts`, `src/config.ts`, `src/server.ts`, `src/app.ts`, `src/inicializar.ts` y `src/middleware/sesion.ts`: `pedido_items.pedido_id` referencia `pedidos.id` con `ON DELETE CASCADE` y `pedido_items.producto_id` referencia `productos.id` sin cascade; por tanto `pedidos` y `productos` sí reciben FK entrantes desde `pedido_items`, que no tiene FK entrantes en este conjunto. Las cinco tablas usan `SERIAL`. Lista fija: `pedido_items`, `pedidos`, `comentarios`, `productos`, `usuarios`; secuencias SERIAL correspondientes. El servidor actual ejecuta `inicializarBase()` antes de escuchar y escribe usuarios/catálogo; sesiones en `Map` de memoria.
- [x] 1.3 Registrar la línea de base de tests, seguridad,
  typecheck y codegen:check utilizando una base autorizada
  para las suites que necesiten PostgreSQL.
  No ejecutar reset ni seed de la nueva infraestructura. Evidencia manual de la sesión en `557ebe6` (anterior a `c7131a4`): Windows, Node v22.23.3, npm 12.2.0, PostgreSQL 16.16; `npm test` 471/472 (171/172 Node y 300/300 Vitest) y `npm run test:todo` 609/610 (309/310 Node y 300/300 Vitest), ambos solo con el fallo preexistente CA-22 en `tests/administracion.test.ts` (ping Windows); `npm run test:seguridad` 134/134; `npm run check:security` 37/37 controles críticos, 3 recomendados pendientes; typecheck y codegen:check correctos; ambas auditorías con las mismas cinco vulnerabilidades preexistentes (4 altas, 1 moderada). No se ejecutó reset ni seed.
- [x] 1.4 Preparar base/rol dedicados mediante procedimiento administrativo separado; comprobar grants y ausencia de privilegios sobre bases habituales. Evidencia manual: base `origen_test`, rol `origen_test_app`, conexión a 127.0.0.1:5432; identidad efectiva y `session_user` verificados. Rol sin privilegios superuser/CREATEDB/CREATEROLE/REPLICATION/BYPASSRLS y sin membresías adicionales. `postgres` sin tablas de usuario; el rol no tiene CREATE en esa base ni en `public`. Las cinco tablas y secuencias pertenecen al rol dedicado; TRUNCATE concedido. Cambios de propiedad hechos en transacción administrativa limitada a `origen_test`. Validación Docker pendiente porque Docker no funciona en Windows para la integrante E.

## 2. Contratos de aislamiento (TDD)

- [x] 2.1 Tests CA-1/CA-2. La app por defecto excluye ambas mutaciones en los tres entornos. El arranque se prueba con 45 configuraciones inválidas, 15 rechazos por identidad o privilegios y dos destinos válidos sin bootstrap.
- [x] 2.2 Tests CA-3/CA-4. Tres rechazos de token antes de conectar. Quince escenarios de rechazo tanto en la verificación directa como dentro de la transacción, más confirmación y reversión con el mismo cliente.
- [x] 2.3 CA-5. Integración de solo lectura ejecutada contra PostgreSQL 16.16 local, base `origen_test` y rol `origen_test_app`. Resultado: 1 aprobado, 0 fallidos, 0 omitidos, código de salida 0. Evidencia administrativa local registrada en 1.4. La conexión no certifica los ACL de objetos de otras bases en otros entornos. Validación Docker pendiente.
- [x] 2.4 Registrar evidencia roja y commit `test: base-testing aislamiento (rojo)`.
- [x] 2.5 Implementar configuración fail-closed, composición SDL de testing y controles; producción conserva SDL y resolvers actuales.
- [x] 2.6 Verificar tests de CA-1 a CA-5 y registrar evidencia verde; commit `feat: base-testing aislamiento (verde)`.

Evidencia verde local sobre `5e4f7ba` con cambios sin commit. Node v22.23.3, Vitest con guard activo, `NODE_ENV=test` y sin variables `DB_*` heredadas. Pasaron 100/100 casos de aislamiento (CA-1 3/3, CA-2 62/62, CA-3 3/3, CA-4 32/32). Pasaron typecheck, codegen:check, validación estricta de OpenSpec y git diff --check. Comprobación adicional en memoria con Apollo, pool y escucha simulados: ambas mutaciones denegadas antes de conectar sin token y con rollback y liberación tras verificar un token válido. Se usó transpilación en memoria por un error de Windows en tsx (uv_os_get_passwd).

Durante la implementación con Codex no se abrieron conexiones reales a PostgreSQL. Posteriormente se completó la validación humana local, documentada debajo. Quedan pendientes la validación Docker por otro integrante y la implementación funcional de reset y seed.

Evidencia en `c7131a4` con cambios locales, Node v22.23.3, Vitest aislado en `NODE_ENV=test` sin `DB_*`. De 100 casos pasaron los 3 de CA-1 con `BAD_USER_INPUT`. Fallaron 62 de CA-2 por el centinela de arranque, 3 de CA-3 por el de operación y 32 de CA-4 (15 de verificación y 17 de operación). Los centinelas aún impiden observar los comportamientos exigidos. Typecheck estricto y compilación sin emisión de la integración correctos. CA-5 ejecutado posteriormente contra PostgreSQL dedicado local: 1/1 aprobado, código de salida 0. Identidad efectiva y session_user verificados previamente mediante psql. No se ejecutó reset ni seed. El aviso MODULE_TYPELESS_PACKAGE_JSON no impidió la ejecución.

Validación humana de la fase verde: CA-5 reejecutado contra PostgreSQL 16.16 local, 1/1 aprobado, código de salida 0. El servidor rechazó el arranque con TEST_RESET_TOKEN vacío (código 1) y arrancó correctamente con configuración válida en 127.0.0.1:3107. Las peticiones HTTP a resetear y sembrar sin token, y a resetear con token incorrecto, devolvieron FORBIDDEN. No se ejecutaron operaciones destructivas. Validación Docker y comprobaciones funcionales de reset/seed pendientes.

## 3. Reset/seed transaccionales (TDD)

- [x] 3.1 Tests rojos CA-6/CA-7: tablas autorizadas vacías, secuencias reiniciadas, sesiones invalidadas tras commit y repetición segura.
- [x] 3.2 Tests rojos CA-8/CA-11: inyección de fallos demuestra rollback total y sesión conservada si reset no confirma; no se filtran SQL/stack/secretos.
- [x] 3.3 Tests rojos CA-9/CA-10: catálogo y cuentas estables, bcrypt verificable, seed idempotente y estado lógico reproducible.
- [x] 3.4 Registrar evidencia roja y commit `test: base-testing reset y seed (rojo)`.
- [x] 3.5 Implementar servicio transaccional con conexión única, comprobaciones dentro de transacción, SQL fijo/parametrizado, liberación garantizada y auth previa.
- [x] 3.6 Verificar CA-6 a CA-11 con base dedicada; registrar evidencia y commit `feat: base-testing reset y seed (verde)`.

Evidencia roja sobre `fdebf29` sin commit. Node v22.23.3 y Vitest 5.0.5 con guard activo, `NODE_ENV=test` y sin `DB_*` heredadas. Pasaron 104/112 y fallaron 8 (salida 1). Aislamiento CA-1 a CA-4 intacto, 100/100. En los 12 nuevos, CA-6, CA-7, CA-9 y CA-10 tuvieron un fallo cada uno por `FORBIDDEN` con token válido. CA-8 y CA-11 tuvieron cada uno dos aprobados (sin token y privilegios incompatibles) y dos fallos esperados (escritura y commit). El bloqueo actual impide llegar a las escrituras simuladas y a los fallos inyectados. Queda por demostrar la reversión de cambios. Pasaron typecheck, OpenSpec estricto y git diff --check.

En la fase roja quedaron pendientes de ejecución manual los seis subtests de `tests/integration/base-testing-reset-seed.integration.test.ts`. Son destructivos, requieren ejecución exclusiva, activación específica `TEST_BASE_TESTING_RESET_SEED=1` y las verificaciones de arranque y transacción del destino autorizado. La bandera de CA-5 no los habilita. Durante la fase roja no se abrió PostgreSQL ni se ejecutaron reset o seed reales. Revisión humana completada: los datos de prueba son compatibles con el esquema PostgreSQL y los criterios de aceptación aprobados. Integración destructiva validada posteriormente en fase verde, según la evidencia registrada debajo.

Verificación humana sin activación explícita (`TEST_BASE_TESTING_RESET_SEED=0`): 1 test omitido, 0 fallidos, código de salida 0.

Evidencia verde unitaria sobre `71a8c29`, sin commit. Node v22.23.3 y Vitest 5.0.5 con guard activo y sin variables `DB_*` heredadas. Pasaron 112/112 (salida 0). Aislamiento CA-1 3/3, CA-2 62/62, CA-3 3/3 y CA-4 32/32. Reset y seed CA-6 1/1, CA-7 1/1, CA-8 4/4, CA-9 1/1, CA-10 1/1 y CA-11 4/4. Pasaron `npm run typecheck`, compilación independiente de la integración con `tsc --strict --noEmit`, `npm run codegen:check`, `openspec validate base-testing --strict` y `git diff --check`.

Validación humana de la fase verde contra PostgreSQL 16.16 local, base origen_test y rol origen_test_app. Identidad efectiva y session_user verificados previamente mediante psql. Los seis subtests CA-6 a CA-11 y el test contenedor aprobaron: 7/7, 0 fallidos, 0 omitidos, código de salida 0. Se comprobó vaciado, reinicio de secuencias, invalidación de sesiones, autenticación, idempotencia, conservación de registros ajenos y rollback efectivo. Los mensajes genéricos de error interno correspondieron a fallos inyectados intencionalmente. Validación Docker pendiente.

## 4. Integración local/Docker (TDD)

- [x] 4.1 Tests rojos CA-12/CA-13 cubren variables explícitas, selección del destino autorizado y aislamiento de recursos; la prueba local solo usa la base dedicada.
- [x] 4.2 Verificación de no regresión CA-14:
  ejecutar Vitest mediante el agregador con variables DB_*
  presentes en el padre y confirmar el aislamiento
  y el guard existente de pg.Pool.
  No provocar fallos artificiales en comportamientos
  previamente implementados.
- [x] 4.3 Verificar CA-15: los comandos generales
  no ejecutan las nuevas mutaciones de testing y
  la integración destructiva permanece separada.
- [x] 4.4 Registrar evidencia roja y commit `test: base-testing integración (rojo)`.
- [x] 4.5 Incorporar comando explícito `test:db`, preparación/documentación PostgreSQL local y compose testing con nombres/red/volumen/base/rol propios y sin puerto db publicado.
- [x] 4.6 Verificar CA-12 a CA-15; ejecutar los tests de integración únicamente contra la base dedicada y el entorno Docker separado.
- [x] 4.7 Registrar evidencia y commit `feat: base-testing integración (verde)`.

Evidencia roja sobre `3478b14`, sin commit. Node v22.23.3 y Vitest 5.0.5. Pasaron los 112 casos previos de aislamiento, reset y seed (salida 0). De los 17 nuevos pasaron 15 y fallaron 2 (salida 1). Pasaron typecheck, OpenSpec estricto y git diff --check.

- CA-12, 6/7. El arranque con doble acepta el destino local dedicado y rechaza cinco configuraciones incompletas o no autorizadas antes de conectar. Falta el comando `test:db` de 4.5.
- CA-13, 0/1. Falta el compose separado de testing. La comprobación estática no llegó a evaluar los servicios, las credenciales, los puertos, la red ni el volumen.
- CA-14, 3/3. Se ejecutó el agregador real con ambas selecciones y variables `DB_*` sintéticas. Un sustituto de la CLI de npm comprobó el entorno del hijo Node sin lanzar sus suites y ejecutó Vitest con el guard real. Vitest no recibió variables `DB_*`. El guard rechazó query y connect antes y después de restaurar mocks.
- CA-15, 6/6. Se comprobaron scripts, patrones de selección y listas funcionales y de seguridad aprobadas. Se interceptó el registro de node:test para comprobar la omisión predeterminada y la activación independiente de cada integración sin ejecutar sus callbacks.

Durante la fase roja no se ejecutaron Docker, suites generales con base, conexiones PostgreSQL ni operaciones destructivas. Los resultados de 4.1 a 4.3 no sustituyen las comprobaciones reales de 4.6.

Evidencia verde parcial sobre `75a842b`, cambios locales sin commit. Node v22.23.3 y Vitest 5.0.5, guard activo y sin `DB_*` heredadas. Pasaron los 129/129 casos (salida 0), incluidos los 112 previos, CA-12 7/7, CA-13 1/1 estático, CA-14 3/3 y CA-15 6/6. Pasaron typecheck, codegen:check, OpenSpec estricto y git diff --check.

En Windows, `tsx` falló dentro del sandbox con `uv_os_get_passwd`. Fuera del sandbox, `npm run test:db` con entorno limpio y host inválido rechazó la configuración antes de conectar (salida 1 esperada). Se comprobaron además seis escenarios en memoria con procesos simulados, incluidas la lectura predeterminada, la activación explícita y la interrupción ante un fallo de CA-5.

Durante la implementación verde con Codex no se ejecutaron Docker, conexiones a PostgreSQL ni integraciones destructivas. La validación local fue realizada posteriormente por Ailén. Queda pendiente que otro integrante valide el arranque, los recursos, los privilegios de Docker, la integración aislada y la convivencia con el compose habitual, siguiendo docs/base-testing.md.

Revisión humana completada: las comprobaciones mantienen separadas las integraciones destructivas, conservan el guard de Vitest y verifican estáticamente el compose de testing. Validación local completada según la evidencia siguiente. Validación efectiva Docker pendiente.

Validación humana de la fase verde contra PostgreSQL 16.16 local, base origen_test y rol origen_test_app. Identidad efectiva y session_user verificados mediante psql. npm run test:db con TEST_BASE_TESTING_RESET_SEED=0: CA-5 aprobado, salida 0, sin operaciones destructivas. Con TEST_BASE_TESTING_RESET_SEED=1: CA-5 y los siete tests de reset/seed aprobados, 8/8 en total, salida 0. No se ejecutó Docker por la limitación del entorno Windows de la integrante E. Validación efectiva Docker pendiente por otro integrante.

## 5. No regresión y documentación

- [x] 5.1 Ejecutar `npm test`, `npm run test:vitest`, `npm run test:todo`, `npm run test:seguridad` y `npm run check:security`.
- [x] 5.2 Ejecutar `npm run typecheck` y `npm run codegen:check`; confirmar que producción no incorpora SDL/tipos de mutaciones de testing.
- [x] 5.3 Documentar variables, generación de secretos, preparación administrativa, comandos local/Docker, reset/seed, exclusión de producción y serialización de E2E.
- [x] 5.4 Registrar resultados, riesgos y uso de IA; ningún log/evidencia debe contener secretos.
- [x] 5.5 Ejecutar npm audit y npm audit --omit=dev,
  comparar con la línea de base y registrar nuevos avisos.

  Validación de no regresión local: npm test 783/784 (Node 297/298 y Vitest 486/486); npm run test:todo 994/995 (Node 508/509 y Vitest 486/486). Ambas ejecuciones presentan únicamente el fallo preexistente CA-22 de tests/administracion.test.ts, relacionado con ping en Windows. npm run test:vitest 486/486; npm run test:seguridad 207/207; npm run check:security 37/37 controles críticos y tres recomendados pendientes, sin cambios respecto de la línea de base. Typecheck, codegen:check y OpenSpec estricto aprobados. Sin modificaciones del SDL ni Codegen de producción. Ambas auditorías mantienen cinco vulnerabilidades preexistentes (cuatro altas y una moderada), sin nuevos avisos. No se ejecutaron actualizaciones forzadas de dependencias.

### Corrección de permisos TEMPORARY — CA-5

La validación Docker sobre cce2ce1 detectó 14 fallos PostgreSQL 42501 en fixtures que requieren tablas temporales.

Fase roja f9a06e7: la regresión estática confirmó la ausencia del privilegio TEMPORARY.

Fase verde: se modificó preparar.sql para conceder exclusivamente CONNECT y TEMPORARY sobre origen_test a origen_test_app, sin ampliar permisos en otras bases.

Validación local: regresión 1/1, Vitest 520/520, typecheck, codegen:check, OpenSpec estricto y 37/37 controles críticos aprobados.
Se detectaron seis fallos ENOENT por ausencia de node_modules/.cache, resueltos mediante la creación del directorio, sin modificar pruebas.

PostgreSQL 16.16: identidad efectiva y permiso TEMPORARY verificados mediante psql. CA-5 aprobado mediante npm run test:db en modo de solo lectura, 1/1, salida 0.

Pendiente: repetir la validación Docker y npm test completo sobre la versión corregida.

### Ampliación de limpieza final (CA-16 a CA-20)

La aprobación de 1.1 corresponde al alcance anterior. Según informó el equipo, Fabricio Maida aprobó formalmente CA-16 a CA-20 en el PR #149 (`198f558`). Tras integrar `dev` en `1f2cc42`, el equipo informó que pasaron typecheck, Codegen y OpenSpec estricto.

La revisión humana confirmó que npm test se ejecutó dentro de app-test con NODE_ENV=test, inmediatamente después de la integración destructiva. Resultados: Node Test Runner 257/303 y Vitest 519/520, salida general 1.
Se verificaron mediante SQL los 20 productos inactivos y una reseña residual con campos nulos. La atribución individual de los fallos sigue pendiente de revalidación.

- [x] 5.6 Obtener aprobación formal del equipo para CA-16 a CA-20 antes de iniciar TDD.
- [x] 5.7 Preparar y registrar el rojo aislado con una prueba por criterio, sin PostgreSQL. Cubrir éxito, fallo de prueba, orden de cierre, guardas, solo lectura y errores de limpieza individuales y simultáneos.
- [x] 5.8 Implementar la limpieza final en la suite destructiva y verificar el verde aislado sin modificar las aserciones existentes ni `inicializarBase()`.
- [x] 5.9 Con autorización para la integración real, verificar en exclusiva el estado de CA-16 tras ambas confirmaciones y ejecutar después las pruebas funcionales en la misma base descartable con el modo destructivo desactivado. Registrar resultados sin secretos.

#### Evidencia de 5.7 sobre `1f2cc42` con cambios locales

Node v22.23.3 y Vitest 5.0.5. Se ejecutó `npm run test:vitest -- base-testing` sin variables `DB_*` heredadas y con el guard de Vitest activo. Salida 1, 136 aprobados y 19 fallidos de 155. Los 130 casos previos pasaron. En `tests/vitest/base-testing-limpieza.vitest.test.ts` se observaron los siguientes resultados.

| Criterio | Aprobados | Fallidos | Cobertura prevista |
| --- | ---: | ---: | --- |
| CA-16 | 0 | 1 | Éxito y orden de las confirmaciones y los cierres |
| CA-17 | 0 | 2 | Subtest fallido y excepción propagada |
| CA-18 | 0 | 6 | Token, identidad y privilegios en ambas operaciones |
| CA-19 | 6 | 0 | Solo lectura, configuración inválida y fallo de CA-5 |
| CA-20 | 0 | 10 | Excepción o falta de confirmación, con y sin fallo previo |

Se ejecutaron el cuerpo de la suite y sus hooks con subtests y cliente de base simulados. Para CA-19 se sustituyó la creación de procesos de `test:db`. Tras el subtest simulado de CA-11 solo se observaron los cierres del pool y Apollo. Faltaron ambas mutaciones. Por eso CA-18 y CA-20 fallaron antes de alcanzar los rechazos y errores inyectados. Quedan por acreditar esas ramas en 5.8 y el estado real de las filas en 5.9. Pasaron typecheck y Codegen en modo de comprobación. No se ejecutaron Docker, PostgreSQL ni `npm test`.

#### Ampliación de 5.7 tras la revisión humana del rojo

El equipo aprobó la fase roja inicial. Se conservaron los 25 casos y se agregaron dos de CA-20 para los cierres del apartado 8 del diseño. Una comprobación mínima con Node v22.23.3 confirmó que, al rechazar el primer `t.after`, el segundo no se ejecuta. El doble reproduce esa interrupción. Si la suite omite Apollo, el propio test libera el servidor fuera del registro de intentos.

| Fallo simulado | Intentos observados en la suite | Resultado |
| --- | --- | --- |
| `servidor.stop()` | Pool y luego Apollo | Aprobado |
| `pool.end()` | Solo pool | Fallido, falta el intento de cierre de Apollo |

En la nueva ejecución aislada de `npm run test:vitest -- base-testing` se aprobaron 137 de 157 casos y fallaron 20 (salida 1). El archivo de limpieza suma 7 aprobados y 20 fallidos de 27. CA-20 suma 1 aprobado y 11 fallidos. Los otros 130 casos de base-testing pasaron. Typecheck pasó. La implementación de 5.8 sigue pendiente.

### Verde aislado de 5.8

Con Node v22.23.3, Vitest 5.0.5, la guarda de PostgreSQL activa y sin variables `DB_*` heredadas, pasaron 157/157 casos de `base-testing`, incluidos los 27 de CA-16 a CA-20. El primer Vitest completo pasó 541/548. Siete casos del agregador fallaron dentro del sandbox de Windows al cargar `tsx` (`uv_os_get_passwd`, ENOMEM). La repetición autorizada fuera del sandbox pasó 548/548 en 35 archivos. También pasaron typecheck, codegen:check, OpenSpec estricto para base-testing y `git diff --check`.

El hook final reutiliza las mutaciones protegidas después de restaurar los interceptores. Solo intenta sembrar tras confirmar el reset. Registra los fallos de limpieza y cierre con mensajes fijos y conserva el fallo de prueba. No se ejecutaron Docker, PostgreSQL ni el agregado funcional `npm test`, que inicializa la base. La comprobación de las filas reales queda pendiente en 5.9.

#### Validación real de 5.9

PostgreSQL 16.16 local, base origen_test y usuario origen_test_app.
CA-5 en modo de solo lectura aprobado, salida 0.

Integración destructiva: 8/8 pruebas aprobadas, salida 0.
Después de la limpieza final se verificaron mediante SQL 20/20 productos activos, las dos cuentas de testing con sus roles correctos y cero pedidos, items y comentarios residuales.

Se ejecutó npm test con NODE_ENV=test y el modo destructivo desactivado, sin modificar manualmente los datos preparados.
Resultados: Node Test Runner 307/308 y Vitest 548/548. El único fallo fue CA-22 de administracion.test.ts por ping en Windows, conocido en la línea de base. Salida general 1.

La revalidación Docker permanece pendiente.

### Corrección del empaquetado Docker — CA-15

La validación Docker sobre 5a91b0a detectó ENOENT al leer
docker/testing/preparar.sql dentro de la imagen de aplicación.

Fase roja 69e460a: la regresión estática confirmó la ausencia
de la instrucción COPY.

Fase verde: se incorporó la copia individual del archivo al
Dockerfile compartido por app y app-test, sin modificar permisos,
redes, credenciales ni la lógica de producción.

Validación local: 2/2 pruebas específicas y Vitest 549/549,
ambas con salida 0.

En ese momento, la comprobación efectiva de la imagen reconstruida quedaba pendiente de validación Docker..

### Revisión final de las correcciones

El integrante C (Fabricio Maida) informó resultados satisfactorios de las comprobaciones Docker y de los tests después de las correcciones de limpieza final y empaquetado SQL.

La validación fue comunicada por el integrante, sin adjuntar salidas detalladas ni cantidades individuales de pruebas.

Tras actualizar la rama con dev en b3208e2, se verificaron localmente 549/549 pruebas de Vitest, typecheck, codegen:check, OpenSpec estricto y git diff --check, con resultados satisfactorios.

No se ejecutó nuevamente Docker desde el entorno local de E.

## 6. Entrega

- [x] 6.1 Ejecutar `openspec validate base-testing --strict`.
- [x] 6.2 Abrir PR de implementación con evidencias de cada CA y revisión de seguridad.
- [x] 6.3 Obtener aprobación e integrar según el flujo del equipo.
  - El PR #149 integró la implementación en `2168327`. La entrega se registra en esa revisión.
- [x] 6.4 Archivar el cambio mediante el proceso de documentación aprobado.
