# Playwright E2E · rojo complementario de 2.1 y 2.2

## Revisión adicional de salida y composición

Se conservaron las 131 pruebas y sus aserciones. Se agregaron 13 regresiones aisladas en dos archivos. El primer pase con diez nuevas dio 122/141 y salida 1. Tras cubrir también la ausencia simultánea de casos y transporte y las llamadas directas al controlador, `node tests/infra-playwright/ejecutar.cjs` fuera del sandbox dio **122 aprobadas y 22 rojas sobre 144**, salida 1. Persisten las nueve rojas anteriores y fallan las trece nuevas por ERR_ASSERTION. Cero canceladas, omitidas o pendientes. `npm.cmd run typecheck` terminó con salida 0 en ambos pases.

### CA-9 y directorios de salida

En suites.check.ts se imponía outputDir para aislar el señuelo. Eso no prueba la elección de salida. En salida.check.ts se importa descubrimiento sin sobrescribir outputDir y se ejecutan dos invocaciones independientes de Playwright sin navegador. Cada una registra info.project.outputDir. El paquete temporal encierra también la salida predeterminada. Se compara identidad, fecha de modificación y contenido de cada centinela.

Ambas usaron la misma salida test-results del paquete temporal. No se conservaron intactos ajeno.txt, .last-run.json ni anterior.txt creado tras la primera invocación. El centinela de otra-ejecucion quedó intacto. Todos eran archivos sintéticos del recinto temporal. El descarte de artefactos propios por sí solo no protege la salida compartida.

### CA-4, CA-6, CA-7, CA-8 y CA-9

En integracion.check.ts ya se comprobaban el destino discrepante, la preparación de dos casos y el cierre con error. composicion.check.ts agrega doce casos.

- Cinco eliminan individualmente casos, enviar, origen de escucha o fin de cada proceso. Otro omite casos y transporte juntos con procesos de integración y un ejecutor que devuelve cero.
- Dos llaman al controlador desde la ruta de integración sin origen verificado o con uno distinto. Otro cambia el origen después de la sonda y admite abortar o conservar el destino comprobado.
- Uno exige que la preparación automática alcance el reset simulado y se detenga ante el rechazo del token aunque el ejecutor anterior informe éxito.
- Dos retienen fin después de que cerrar resuelve con éxito. Se exige esperar antes de liberar o desconectar y completar el caso preparado antes de informar éxito.

Las pruebas describen el contrato de integración. La configuración definitiva del comando y la composición de adaptadores reales todavía no existen. Queda pendiente comprobar que su punto de entrada use el mismo contrato y directorio exclusivo sin desvíos. No se ejecutaron PostgreSQL, mutaciones reales, Chromium ni Docker. Sin cambios de implementación ni commits.

## Evidencia previa a la revisión adicional

Windows, Node 22.23.3, rama feat/playwright-e2e-impl, HEAD 5c2abf2. Se comprobó con git merge-base --is-ancestor 2168327 HEAD que base-testing está integrado (salida 0).

| Comprobación | Resultado | Salida |
| --- | --- | --- |
| node tests/infra-playwright/ejecutar.cjs en sandbox | tsx no inició por ENOMEM en uv_os_get_passwd. Excluido del rojo | 1 |
| Mismo comando fuera del sandbox, antes de agregar casos | 92/92 | 0 |
| Mismo comando, primera ampliación | 121/128 | 1 |
| Mismo comando, primer ensayo del centinela | 123/131, falso positivo del centinela | 1 |
| Mismo comando, salida temporal explícita | 122/131, 9 ERR_ASSERTION, 0 canceladas, omitidas o pendientes | 1 |
| npm.cmd run typecheck final | Ambos proyectos TypeScript aprobados | 0 |

Se agregaron 39 pruebas. Pasaron las 92 originales y 30 nuevas. No se editaron pruebas previas.

## Archivos y alcance

- tests/infra-playwright/integracion.ts conecta lanzar y prepararYRecorrer con validarEntornoTesting, arrancarServidorTesting, verificarPrivilegiosTesting y ejecutarOperacionTesting. Valida los documentos contra los SDL combinados. El transporte, los clientes, las escrituras, los procesos y los contextos son dobles. No se ejecutan resolvers ni servicios de datos.
- tests/infra-playwright/integracion.check.ts cubre configuración, 24 vetos de identidad o privilegios, transacciones por conexión, token inválido, diagnósticos, exclusión en memoria, origen, pérdida de disponibilidad y cierres.
- tests/infra-playwright/suites.check.ts evalúa scripts/test-db.ts en memoria sustituyendo spawnSync en ambas modalidades. Examina configuración y ejecuta un señuelo Playwright sin navegador. El primer ensayo dejó el centinela y .last-run.json en test-results por el directorio predeterminado del paquete. Se retiraron ambos y se aisló outputDir sin cambiar la aserción.
- Este registro documenta la ejecución. OpenSpec y sus casillas se mantienen intactos.

## Nueve rojos para revisión

| CA | Fallos | Observación |
| --- | ---: | --- |
| 7 y 10 | 1 | Sin la llamada manual desde el doble del navegador, el lanzador termina sin preparar ni abrir los dos casos seleccionados. |
| 4 y 9 | 2 | Se sondea pese a una escucha informada en otro puerto y se permiten envíos a otro origen local. |
| 4 y 5 | 2 | La caída del servidor o pérdida del bloqueo durante reset permite enviar seed. |
| 6 | 2 | Si falla el cierre del navegador o del servidor, se libera antes de confirmar el fin del proceso. |
| 9 | 2 | Falta una política explícita de descarte y se conserva el archivo sintético. No demuestra una fuga de credenciales reales. |

Se proponen solo en los dobles los campos casos, enviar, origen de escucha, origenVerificado, perdida, caida y fin. Revisar esos contratos antes del verde. El descarte total de salida es una decisión de prueba conservadora para CA-9, no un requisito nuevo de OpenSpec.

Quedan pendientes los adaptadores reales, identificación del proceso y su señal, prueba efectiva del bloqueo asesor y su conexión, exclusión entre procesos, permisos reales, transporte HTTP contra resolvers, reset y seed reales, terminación del árbol de procesos, inspección del entorno y artefactos reales, almacenamiento de Chromium y listados definitivos. No se acreditan CA completos. Sin PostgreSQL, Docker, Chromium, npm test, test:db real, mutaciones ni recorridos. Sin cambios de producción, guardas, frontend, dependencias ni commits. Se detiene antes de 3.1 y 3.2.
