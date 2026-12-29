## 1. Revisión previa

- [x] 1.1 Obtener revisión humana de esta spec y registrar después de la aprobación el cambio `spec: playwright-e2e`. Mantener pendientes todas las tareas en esta propuesta.
- [ ] 1.2 Para iniciar pruebas sin conexión, obtener aprobación de la spec y herramientas necesarias. Registrar versiones, plataforma, resultados y códigos de salida previos de la sección 4, incluido CA-22 de `tests/administracion.test.ts` por ping en Windows.
- [x] 1.3 Antes de conectar, confirmar aprobación e integración de base-testing, reservar la base y verificar destino y permisos. Seguir por separado su validación Docker pendiente.
- [x] 1.4 Antes de ejecutar y acreditar CA-11 y CA-12, confirmar aprobación de Playwright y Chromium, servidor propio y disponibilidad de sesión, catálogo, carrito, creación, seguimiento, cola y cambios de estado GraphQL. Verificar el DOM integrado.

## 2. Fase roja

- [x] 2.1 Escribir pruebas de CA-1 a CA-6 con nombres que citen cada CA. Verificar descubrimiento, rechazo previo a escrituras, puerto ocupado, concurrencia entre invocaciones E2E que comparten bloqueo, salida y cierre. Usar destinos descartables de testing para casos de integración y validar configuraciones inválidas sin conectar a destinos reales ajenos.
- [x] 2.2 Escribir pruebas de CA-7 a CA-10 para orden, corte en cada paso, confidencialidad y contextos nuevos. Probar el validador de respuestas con entradas inválidas fuera del recorrido real.
- [x] 2.3 Escribir los dos recorridos CA-11 y CA-12 con sus aserciones visibles, transporte real y preparación independiente. Identificar cada prueba con su CA.
- [ ] 2.4 Escribir verificaciones reproducibles de CA-13 a CA-15 para Windows local, arranque habitual de Compose y comparación con la línea de base. Registrar los fallos esperados de comportamiento en `test: playwright-e2e (rojo)`. Un entorno incompleto o una dependencia ausente no demuestran el rojo. No ejecutar mutaciones hasta tener las guardas verificadas.

### Evidencia parcial de 2.1 y 2.2 sin PostgreSQL

Evidencia aportada en la revisión humana de Windows con Node 22.23.3, npm 12.2.0 y TypeScript 5.9.3. PR #145 aprobado, @playwright/test 1.66.1 aprobado e instalado y Chromium 161.0.8219.4 instalado. Se informaron typecheck y codegen:check aprobados, Vitest 390/390, checklist 37/37 críticos y cinco vulnerabilidades preexistentes. En esta revisión solo se repitieron el runner aislado, typecheck y OpenSpec estricto. No se ejecutó Chromium.

`node tests/infra-playwright/ejecutar.cjs` inicia Node con lista permitida de variables del sistema, fuera de las suites habituales. En este entorno se ejecutó fuera del sandbox por ENOMEM de os.userInfo en tsx. Ese error de arranque se excluyó del recuento. A las 79 pruebas iniciales se sumaron 13 con promesas controladas. Resultado TAP tras la revisión con salida 1 sobre 92 pruebas, 2 aprobadas, 90 fallidas por ERR_ASSERTION, sin canceladas ni omitidas.

| CA | Pasan | Rojas | Qué se contrastó o se exige |
| --- | ---: | ---: | --- |
| CA-1 | 2 | 1 | Inspección estática de listas y glob de Node y listado real de Vitest con fixtures. Playwright por defecto lista los tres señuelos .test.ts y omite los dos .e2e.ts. |
| CA-2 | 0 | 29 | Rechazo explícito antes de conectar. Puerto 5432 autorizado solo en la fixture local. |
| CA-3 | 0 | 2 | Veto del verificador y espera de la validación antes de adquirir el bloqueo. |
| CA-4 | 0 | 2 | Listener local efímero ajeno y falta de confirmación dentro del plazo. |
| CA-5 | 0 | 3 | Espera de la adquisición y rechazo de otra invocación mientras se ejecutan los casos con bloqueo en memoria. |
| CA-6 | 0 | 8 | Salida en éxito, fallo, excepción e interrupción. Espera de navegador, servidor, liberación y desconexión. Se intenta otra invocación durante el cierre con bloqueo retenido. |
| CA-7 | 0 | 6 | Orden para uno y dos casos. Espera de transporte y cuerpo JSON en cada mutación antes de avanzar. |
| CA-8 | 0 | 32 | Dieciséis respuestas o errores por etapa. Corte sin reintento y códigos seguros. |
| CA-9 | 0 | 3 | Centinelas en sonda, argumentos, entorno, cabeceras, cuerpos, consola y resultado. |
| CA-10 | 0 | 4 | Contextos en memoria en ambos órdenes y espera de su creación y cierre. |

`scripts/e2e/contratos.ts` define los tipos asíncronos. Los tests importan directamente `lanzador.ts`, `controlador.ts` y `descubrimiento.ts` de ese directorio. El verde debe completar y consumir esos mismos módulos desde el comando y los recorridos. Los dobles solo sustituyen dependencias externas. Hoy las entradas inertes terminan antes de alcanzar las operaciones retenidas y la configuración está vacía. Los rojos no acreditan esperas ni integración real.

Ningún CA acreditado. Quedan pendientes los listados definitivos incluido test:db, servidor y procesos propios, exclusión real y pérdida del bloqueo, verificación efectiva por conexión y escritura, reset y seed autorizados, navegador, almacenamiento, salidas y artefactos reales. Se mantienen 1.3, 1.4, 2.3, 2.4 y la regresión completa, incluido ping CA-22. No se ejecutaron npm test, suites con PostgreSQL ni Docker. Las comprobaciones locales npm run typecheck y openspec validate playwright-e2e --strict pasaron con salida 0.

## 3. Fase verde

- [x] 3.1 Para CA-1 a CA-6 incorporar dependencia aprobada y bloqueo de versiones, configuración estricta, comando aislado, exclusión, validación del destino y ciclo de vida del servidor propio. Comprobar primero los rechazos seguros.
- [x] 3.2 Para CA-7 a CA-10 habilitar preparación GraphQL desde Node, comprobaciones estrictas, protección de secretos y contextos efímeros. Verificar fallos sin filtrar datos.
- [x] 3.3 Para CA-11 y CA-12 completar la preparación auxiliar y localizadores sobre la interfaz integrada. Ejecutar ambos casos individualmente, juntos y en orden inverso. No alterar tests para hacerlos pasar.
- [ ] 3.4 Para CA-13 a CA-15 completar ejecución portátil y documentación de instalación, variables sin valores sensibles, reserva exclusiva sin `test:db` concurrente, advertencia de borrado y ejecución local desde Git Bash o PowerShell. Documentar Chromium en Docker solo si el equipo aprueba esa opción y su imagen aislada.

### Evidencia verde parcial de 3.1 y 3.2

`npm run test:vitest` pasó 390/390 en 29 archivos con guardia activa y sin DB_* heredadas, salida 0. Tanto Vitest como el ejecutor aislado se repitieron fuera del sandbox por ENOMEM de uv_os_get_passwd en tsx.

Windows, Node 22.23.3, sobre el rojo e61caaf sin modificar las pruebas. `node tests/infra-playwright/ejecutar.cjs` terminó con salida 0, 92/92 aprobadas, sin cancelaciones ni omisiones. Se verificaron descubrimiento con señuelos, rechazo local de configuración, orden y esperas del lanzador, puerto ocupado en loopback, cierres, preparación GraphQL con transporte inyectado, diagnósticos con centinelas y contextos en memoria. `npm run typecheck` y `npm run codegen:check` terminaron con salida 0.

Se mantienen abiertas 3.1 y 3.2 y ningún CA queda acreditado en integración. Sin comando E2E habilitado ni adaptadores reales hasta integrar y validar base-testing. Pendientes la identidad y los permisos efectivos por conexión y escritura, exclusión y pérdida del bloqueo real, servidor propio, reset y seed autorizados, Chromium, aislamiento y artefactos reales. No se ejecutaron PostgreSQL, mutaciones reales, Docker ni recorridos CA-11 y CA-12.

Revisión humana del verde parcial: queda pendiente vincular el controlador al servidor propio previamente verificado y garantizar el cierre efectivo de procesos ante errores antes de liberar el bloqueo de la base. Estas garantías deberán acreditarse durante la integración real. No se consideran completados CA-5, CA-6 ni CA-9.

## 4. Regresión y cierre futuro

- [ ] 4.1 Ejecutar `npm test`, `npm run test:node`, `npm run test:vitest`, `npm run test:node:todo`, `npm run test:todo`, `npm run test:seguridad`, `npm run check:security`, `npm run typecheck` y `npm run codegen:check`. Verificar `docker compose up -d --build` y la operación habitual sin requerir Chromium. Repetir funcionales, seguridad y checklist con `docker compose exec app` según AGENTS.md. Verificar guardia de PostgreSQL de Vitest.
- [x] 4.2 Ejecutar por separado `npm run test:db` según base-testing en su entorno autorizado y luego `npm run test:e2e` en Windows local. Probar Chromium en Docker solo si se aprueba, conservando el aislamiento de base-testing. Comparar por entorno y caso, conservar salidas saneadas y códigos reales, informar CA-22 sin omitirlo ni modificarlo y bloquear el cierre ante nuevas regresiones.
- [ ] 4.3 Validar OpenSpec, revisar permisos, validación y errores, y registrar `feat: playwright-e2e (verde)` solo con verificaciones completas. Reservar refactor para un paso posterior si corresponde.

### Evidencia de validación local — 21/12/2026

Implementación integrada mediante PR #164.

Los recorridos CA-11 y CA-12 se ejecutaron con PostgreSQL
y Chromium reales, individualmente, juntos y en orden inverso.

[Evidencia de validación local](../../../docs/sesiones/ailen-playwright-e2e-validacion-local-final.md).

Las tareas **3.1 y 3.2** se cierran con los adaptadores reales integrados por
el PR #164, las verificaciones aisladas de CA-1 a CA-10 y la ejecución sobre
`3fa198e`. Esa corrida verificó identidad, permisos, exclusión, preparación
GraphQL, Chromium y cierre del servidor propio. El cierre ante fallos del
árbol se verificó por separado con procesos señuelo.

En ese corte quedaron pendientes la regresión completa de seguridad y la
validación Docker. `43b1733` acredita las baterías comunes, con los resultados
de Windows y el fallo de ping CA-22 conservados en el registro histórico.
Las verificaciones que exigen 1.2, 2.4, 3.4, 4.1 y 4.3 mantienen su alcance.
[Acreditación de la revisión común](../../../docs/base-testing.md#acreditación-integral-de-la-revisión-común).

### Conciliación de evidencia por revisión

| Revisión o etapa | Comprobación acreditada | Alcance |
| --- | --- | --- |
| Antes de la implementación, PR #145 | Spec aprobada. Windows con Node 22.23.3, npm 12.2.0, Playwright 1.66.1 y Chromium 161.0.821.4. Vitest 390/390, typecheck y Codegen aprobados y checklist con 37/37 críticos informados. | Para **1.2** falta identificar la constancia previa por comando y código de salida de la matriz de 4.1. La corrida posterior de Windows registra CA-22 con su resultado real. [Línea de base y RED](../../../docs/sesiones/ailen-tdd-playwright-e2e-infra-rojo-abreviada.md). |
| Windows local, `3fa198e`, PR #164 | `test:db` de lectura, salida `0`, y `test:db` con reset y seed, salida `0`. Los dos recorridos Playwright aprobaron juntos, separados y en orden inverso, con salida `0` en todos los casos. | **4.2** satisfecha para Windows con PostgreSQL privado y Chromium. El funcional Node quedó en 307/308, salida `1`, por el ping CA-22. Seguridad quedó en 187/188, salida `1`, por un fallo de carga. Ambos resultados siguen en el registro original. [Registro saneado de la validación](../../../docs/sesiones/ailen-playwright-e2e-validacion-local-final.md). |
| Windows local, `d7148c6` | Ambos recorridos Playwright aprobaron, salida `0` y sin marca pendiente. El checklist informó 37/37 críticos y tres recomendaciones, salida `0`. | Corrobora los recorridos existentes y su cierre. [Validación local del 23/12](../../../docs/base-testing.md#validaciones-locales-de-integración--23122026). |
| Revisión común `43b1733` | `npm test` y `npm run test:seguridad` aprobaron con sus cierres confirmados. | Cubre esas dos baterías de **4.1**. Los comandos específicos de Docker y Playwright conservan su propia evidencia. [Acreditación integral](../../../docs/base-testing.md#acreditación-integral-de-la-revisión-común). |
| WSL2 privado sin Docker, `c899660`, integrado en la documentación por el PR #292 | `npm test` salió `0`, con Node 304/304, Vitest 2184/2184 y reserva liberada. | Actualiza la evidencia agregada de **4.1**. [Constancia del funcional](../../../docs/base-testing.md#validación-integral-de-e-sobre-c899660). |
| Windows mediante WSL y Docker Desktop, `aa398b6`, merge del PR #292 | Compose habitual construido y operativo sin Chromium. Checklist en `app` con ✔ 37/37 críticos, salida `0` y los avisos históricos `AUTH-13`, `AUTH-15` y `CFG-05`. | **CA-14** acreditado. **CA-15** acreditado para el checklist de **4.1** en Compose. [Constancia del arranque y checklist](../../../docs/playwright-e2e.md#continuidad-del-compose-habitual-en-aa398b6). |

- **2.4 y 3.4.** El registro de Windows cubre CA-13 y la guía documenta instalación, reserva exclusiva, advertencia de borrado y ejecución desde Git Bash. `aa398b6` aporta la verificación reproducible de CA-14. Para **2.4** faltan los fallos esperados de CA-13 a CA-15 en la fase roja. Se conservan los rojos de CA-1 a CA-10 y de la integración complementaria. Para **3.4** falta completar el cotejo de CA-15 por comando y plataforma. [Guía Playwright](../../../docs/playwright-e2e.md).
- **4.1.** La guarda de Vitest tiene cobertura aislada y la evidencia común cubre `npm test` y seguridad. `3fa198e` registra Vitest por separado. Se conservan el checklist local ✔ 37/37, typecheck de `8edbf85` y Codegen de `254b669`, con entradas equivalentes a `43b1733`. `aa398b6` cubre el arranque habitual y el checklist mediante `exec app`. Falta conciliar `test:node` y `test:vitest` como comandos separados en el corte final, `test:node:todo`, `test:todo` y las invocaciones exactas `docker compose exec app npm test` y `docker compose exec app npm run test:seguridad`. Los tres tramos privados de CA-5 de `integracion-runners-reserva` conservan su alcance en `d7829a6`. El resultado registrado de CA-22 en Windows sigue asociado a su revisión original. [Verificaciones estáticas](../../../docs/base-testing.md#verificaciones-estáticas-con-entradas-equivalentes).
- **4.3.** Queda la revisión final de permisos, validación, errores y trazabilidad de los commits una vez conciliados los resultados de 4.1. Chromium en Docker sigue siendo opcional y sujeto a aprobación según CA-14.
