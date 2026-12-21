# Playwright E2E · revisión aislada de 3.1 y 3.2

Rama feat/playwright-e2e-impl, HEAD 463dbbe, Windows y Node 22.23.3. Línea de base recibida de 144 pruebas con 122 aprobadas y 22 ERR_ASSERTION. No se editaron las 144 pruebas ni sus aserciones. El archivo de pruebas adicional se ejecuta por separado.

## Resultados observados

| Comando | Resultado | Salida |
| --- | --- | --- |
| node tests/infra-playwright/ejecutar.cjs | 144/144, sin canceladas, omitidas ni pendientes. Repetido fuera del sandbox por ENOMEM de tsx | 0 |
| node --test tests/infra-playwright/entrada.aislada.cjs | 17/17 en sandbox, sin tsx ni ejecución directa del script npm | 0 |
| npm.cmd run test:vitest en sandbox | 542/549. Siete fallos de las fixtures de agregación al iniciar tsx por uv_os_get_passwd ENOMEM | 1 |
| npm.cmd run test:vitest fuera del sandbox | 549/549 en 36 archivos, con la guardia de Vitest y sin DB_* heredadas | 0 |
| npm.cmd run typecheck | Ambos proyectos | 0 |
| npm.cmd run codegen:check | Generación verificada | 0 |
| openspec.cmd validate playwright-e2e --strict | Cambio válido | 0 |
| openspec.cmd validate --all --strict | 39/39 | 0 |
| git diff --check | Sin errores. Aviso de normalización LF a CRLF en lanzador.ts | 0 |
| git diff --exit-code HEAD -- tests/infra-playwright src openspec | Sin cambios en los archivos versionados de esas rutas | 0 |

En el primer pase del runner, el caso de puerto ocupado dejó activo el proceso de lanzador.check.ts. Tras comprobar PID, padre y comando se detuvo ese proceso. El runner informó 143/144 y salida 1. Ahora se espera el intento de escucha pendiente con plazo acotado antes de cerrar un servidor incompleto, sin sondear ni preparar. Los dos pases siguientes terminaron en 144/144.

El intento inicial de npm.cmd run test:e2e dentro del sandbox terminó en 1 al iniciar tsx por ENOMEM, antes de alcanzar el código del comando. No cuenta como rechazo de seguridad. Se interrumpió la solicitud de ejecución externa. No se volvió a pedir ni se ejecutó el comando fuera del sandbox.

## Evidencia del punto de entrada

tests/infra-playwright/entrada.aislada.cjs verifica el valor de test:e2e de package.json. Compila con TypeScript la entrada y sus módulos locales y los evalúa como módulo principal en node:vm. El proceso, el entorno y el disco de la aplicación son virtuales. El cargador permite solo los módulos necesarios y rechaza dependencias inesperadas, incluidos pg, la aplicación, net y el navegador. Se registran los intentos de lectura, carga de entorno, fetch, spawn y fork aunque el código capture un error.

El entorno vacío con un .env virtual completo se rechazó en configuración. No hubo intentos de lectura ni cambios del entorno. Se comprobó el rechazo sin reserva real. Solo en la máquina virtual se sustituyó la reserva para probar configuración, selección vacía, archivo ausente y argumentos ajenos. Cada prueba comprobó salida simulada 1, un único diagnóstico fijo y cero intentos de efectos externos. Esta comprobación no ejecuta npm, el cargador tsx ni el flujo real de éxito.

## Archivos y decisiones

| Archivos | Decisión |
| --- | --- |
| package.json, scripts/e2e/comando.ts y reserva.ts | El comando usa la entrada Node. La reserva queda sin definir hasta revisar puerto y archivos autorizados. No se deduce de DB_PORT. PORT identifica el puerto HTTP. Una selección vacía o no autorizada no llega al bloqueo. El listado exige un caso por archivo antes de conectar. |
| scripts/e2e/contratos.ts, validacion.ts, lanzador.ts y controlador.ts | Reutilización de validarEntornoTesting, validación de recursos en ejecución, señales combinadas, origen confirmado, dos POST JSON separados, corte por error y cierre en orden inverso. No hay delegación alternativa a navegador.ejecutar. |
| scripts/e2e/bloqueo.ts | Cliente dedicado, verificarPrivilegiosTesting, intento asesor sin espera, vigilancia de pg_locks y comprobación antes de cada preparación. Cierre o error inesperado cancela la ejecución. |
| scripts/e2e/servidor.ts y servidor-hijo.ts | Proceso propio con IPC, observación del listen de Node, cotejo de PID y puerto, confirmación del socket antes del POST y sonda yo. El hijo reutiliza iniciarTesting con sus resolvers y verificaciones por escritura. Se espera la terminación del proceso. |
| scripts/e2e/descubrimiento.ts, playwright.config.ts, playwright.ts y reporte.ts | Playwright con un trabajador y un test por proceso, Chromium propio en loopback, entorno de auxiliares por lista permitida, contexto estándar por test, salida temporal exclusiva y descarte de artefactos. El reporte comunica solo el éxito de un caso. |

## Pendiente de revisión humana

No se acreditan CA completos. Siguen abiertas 3.1 y 3.2. Se requiere revisar el puerto reservado, la selección y los contratos de los adaptadores antes de habilitar la integración. Faltan la prueba del bloqueo entre conexiones reales y su pérdida, privilegios efectivos, escucha e identidad por IPC, transporte HTTP real, cierre de procesos y conexiones, herencia de entorno, artefactos y aislamiento de contextos reales. La señal de escucha depende del canal de diagnóstico de Node 22. Si falta esa señal el arranque debe fallar por plazo.

No se ejecutaron PostgreSQL, Docker, Chromium, npm test del proyecto ni mutaciones reales. La batería de Vitest incluye fixtures de agregación en proyectos temporales. No se implementaron CA-11 y CA-12 ni se incorporaron recorridos sustitutos. Sin cambios en producción, frontend, guardas de base-testing o especificaciones. Sin commits ni push.
