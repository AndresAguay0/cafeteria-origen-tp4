## 1. Revisión previa

- [x] 1.1 Obtener revisión humana de esta spec y registrar después de la aprobación el cambio `spec: playwright-e2e`. Mantener pendientes todas las tareas en esta propuesta.
- [ ] 1.2 Registrar la aprobación de la spec y las herramientas, la plataforma, las versiones y la evidencia previa disponible de la sección 4. Identificar por comando y plataforma los resultados o códigos de salida históricos que faltan. Conservar CA-22 de Windows con su revisión, diagnóstico y salida reales cuando consten. Usar una referencia posterior autorizada, identificada como tal, para el cotejo prospectivo de los tramos sin línea de base previa.
- [x] 1.3 Antes de conectar, confirmar aprobación e integración de base-testing, reservar la base y verificar destino y permisos. Seguir por separado su validación Docker pendiente.
- [x] 1.4 Antes de ejecutar y acreditar CA-11 y CA-12, confirmar aprobación de Playwright y Chromium, servidor propio y disponibilidad de sesión, catálogo, carrito, creación, seguimiento, cola y cambios de estado GraphQL. Verificar el DOM integrado.

## 2. Fase roja

- [x] 2.1 Escribir pruebas de CA-1 a CA-6 con nombres que citen cada CA. Verificar descubrimiento, rechazo previo a escrituras, puerto ocupado, concurrencia entre invocaciones E2E que comparten bloqueo, salida y cierre. Usar destinos descartables de testing para casos de integración y validar configuraciones inválidas sin conectar a destinos reales ajenos.
- [x] 2.2 Escribir pruebas de CA-7 a CA-10 para orden, corte en cada paso, confidencialidad y contextos nuevos. Probar el validador de respuestas con entradas inválidas fuera del recorrido real.
- [x] 2.3 Escribir los dos recorridos CA-11 y CA-12 con sus aserciones visibles, transporte real y preparación independiente. Identificar cada prueba con su CA.
- [ ] 2.4 Mantener verificaciones reproducibles de CA-13 a CA-15 y registrar los fallos de comportamiento del corte rojo que estén documentados para cada criterio. Declarar los faltantes del rojo específico y acreditar el comportamiento mediante las verificaciones de compatibilidad en un perfil autorizado según 3.4 y 4.1. Los problemas de entorno o dependencias se registran aparte.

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
- [ ] 3.4 Documentar instalación, variables sin valores sensibles, advertencia de borrado y ejecución local desde Git Bash o PowerShell. Acreditar CA-13 en Windows con base privada reservada y sin `test:db` concurrente, CA-14 en el Compose habitual sin Chromium y CA-15 conforme a 4.1. Mantener la reserva local y el bloqueo entre invocaciones E2E del perfil aprobado. La adopción de la reserva compartida y Chromium en Docker requieren aprobación separada.

### Evidencia verde parcial de 3.1 y 3.2

`npm run test:vitest` pasó 390/390 en 29 archivos con guardia activa y sin DB_* heredadas, salida 0. Tanto Vitest como el ejecutor aislado se repitieron fuera del sandbox por ENOMEM de uv_os_get_passwd en tsx.

Windows, Node 22.23.3, sobre el rojo e61caaf sin modificar las pruebas. `node tests/infra-playwright/ejecutar.cjs` terminó con salida 0, 92/92 aprobadas, sin cancelaciones ni omisiones. Se verificaron descubrimiento con señuelos, rechazo local de configuración, orden y esperas del lanzador, puerto ocupado en loopback, cierres, preparación GraphQL con transporte inyectado, diagnósticos con centinelas y contextos en memoria. `npm run typecheck` y `npm run codegen:check` terminaron con salida 0.

Se mantienen abiertas 3.1 y 3.2 y ningún CA queda acreditado en integración. Sin comando E2E habilitado ni adaptadores reales hasta integrar y validar base-testing. Pendientes la identidad y los permisos efectivos por conexión y escritura, exclusión y pérdida del bloqueo real, servidor propio, reset y seed autorizados, Chromium, aislamiento y artefactos reales. No se ejecutaron PostgreSQL, mutaciones reales, Docker ni recorridos CA-11 y CA-12.

Revisión humana del verde parcial: queda pendiente vincular el controlador al servidor propio previamente verificado y garantizar el cierre efectivo de procesos ante errores antes de liberar el bloqueo de la base. Estas garantías deberán acreditarse durante la integración real. No se consideran completados CA-5, CA-6 ni CA-9.

## 4. Regresión y cierre futuro

- [ ] 4.1 Acreditar la matriz de regresión definida abajo, incluidos los inventarios funcional, de seguridad y de las selecciones directas y amplias, en sus perfiles autorizados. Conservar comando efectivo, revisión, plataforma, resultados por caso, código de salida y cierre aplicable. Verificar que el Compose habitual arranca sin Chromium y conserva el checklist, y que Vitest mantiene su guarda de PostgreSQL.
- [x] 4.2 Ejecutar por separado `npm run test:db` según base-testing en su entorno autorizado y luego `npm run test:e2e` en Windows local. Probar Chromium en Docker solo si se aprueba, conservando el aislamiento de base-testing. Comparar por entorno y caso, conservar salidas saneadas y códigos reales, informar CA-22 sin omitirlo ni modificarlo y bloquear el cierre ante nuevas regresiones.
- [ ] 4.3 Validar OpenSpec y revisar permisos, validación, errores y trazabilidad de las evidencias por revisión. Registrar `feat: playwright-e2e (verde)` cuando estén acreditados CA-13 a CA-15 y la matriz de 4.1, incluidos los faltantes históricos registrados conforme a 1.2 y 2.4. Reservar refactor para un paso posterior si corresponde.

### Matriz de regresión de 4.1

| Alcance | Entrada o evidencia admisible |
| --- | --- |
| Funcional local | `npm test` en el perfil local autorizado, con constancia de reserva y cierre. |
| Funcional en Docker | Los tres tramos de CA-5 de integración de runners sobre la misma revisión. Piloto reservado de pedidos, complemento histórico en el destino privado de `app-test` con `test:node:docker` y Vitest aislado sin red. |
| Seguridad | `npm run test:seguridad` desde el orquestador autorizado en WSL, con acreditación y cierre de cada reserva y del complemento histórico. |
| Selecciones directas y amplias | Inventarios de `test:node`, `test:vitest`, `test:node:todo` y `test:todo`. Acreditar cada uno con su entrada si el perfil admite el inventario completo, o mediante resultados equivalentes en los perfiles aprobados. |
| Verificaciones estáticas | `npm run check:security`, `npm run typecheck` y `npm run codegen:check`. Verificar la guarda de PostgreSQL de Vitest. |
| Compose habitual | `docker compose up -d --build` sin Chromium y `docker compose exec app npm run check:security`. |

Para aceptar equivalencia, cotejar el inventario por caso, la configuración efectiva, la plataforma y las entradas relevantes entre revisiones. Dentro de cada inventario, acreditar cada caso una vez, incluidas las selecciones adicionales de los comandos amplios. Conservar la salida de cada tramo y su cierre cuando corresponda. Un total agregado por sí solo es insuficiente. Los casos pendientes de equivalencia siguen sujetos a un perfil autorizado y se registran como faltantes hasta acreditarlos. Las comparaciones de CA-22 conservan el resultado real de Windows en su revisión.

Las baterías que escriben se acreditan en los perfiles aprobados de reserva e integración. El servicio `app` del Compose habitual se usa para acreditar continuidad y checklist. [Reserva exclusiva](../reserva-exclusiva-testing/specs/reserva-exclusiva-testing/spec.md) · [Integración de runners](../archive/2026-12-29-integracion-runners-reserva/specs/integracion-runners-reserva/spec.md).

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
| Antes de la implementación, PR #145 | Spec aprobada. Windows con Node 22.23.3, npm 12.2.0, Playwright 1.66.1 y Chromium 161.0.821.4. Vitest 390/390, typecheck y Codegen aprobados y checklist con 37/37 críticos informados. | Para **1.2** falta la matriz previa completa por comando y código de salida. La evidencia humana identifica herramientas, Vitest 390/390 y checklist 37/37, pero declara que no se corrió npm test; la constancia final posterior registra CA-22 (307/308, salida 1). [Línea de base y RED](../../../docs/sesiones/ailen-tdd-playwright-e2e-infra-rojo-abreviada.md). |
| Windows local, `3fa198e`, PR #164 | `test:db` de lectura, salida `0`, y `test:db` con reset y seed, salida `0`. Los dos recorridos Playwright aprobaron juntos, separados y en orden inverso, con salida `0` en todos los casos. | **4.2** satisfecha para Windows con PostgreSQL privado y Chromium. El funcional Node quedó en 307/308, salida `1`, por el ping CA-22. Seguridad quedó en 187/188, salida `1`, por un fallo de carga. Ambos resultados siguen en el registro original. [Registro saneado de la validación](../../../docs/sesiones/ailen-playwright-e2e-validacion-local-final.md). |
| Windows local, `d7148c6` | Ambos recorridos Playwright aprobaron, salida `0` y sin marca pendiente. El checklist informó 37/37 críticos y tres recomendaciones, salida `0`. | Corrobora los recorridos existentes y su cierre. [Validación local del 23/12](../../../docs/base-testing.md#validaciones-locales-de-integración--23122026). |
| Revisión común `43b1733` | `npm test` y `npm run test:seguridad` aprobaron con sus cierres confirmados. | Cubre esas dos baterías de **4.1**. Los comandos específicos de Docker y Playwright conservan su propia evidencia. [Acreditación integral](../../../docs/base-testing.md#acreditación-integral-de-la-revisión-común). |
| WSL2 privado sin Docker, `c899660`, integrado en la documentación por el PR #292 | `npm test` salió `0`, con Node 304/304, Vitest 2184/2184 y reserva liberada. | Actualiza la evidencia agregada de **4.1**. [Constancia del funcional](../../../docs/base-testing.md#validación-integral-de-e-sobre-c899660). |
| Windows mediante WSL y Docker Desktop, `aa398b6`, merge del PR #292 | Compose habitual construido y operativo sin Chromium. Checklist en `app` con ✔ 37/37 críticos, salida `0` y los avisos históricos `AUTH-13`, `AUTH-15` y `CFG-05`. | **CA-14** acreditado. **CA-15** acreditado para el checklist de **4.1** en Compose. [Constancia del arranque y checklist](../../../docs/playwright-e2e.md#continuidad-del-compose-habitual-en-aa398b6). |

- **3.4.** Los recorridos de Windows acreditan CA-13. La guía documenta instalación, reserva exclusiva, advertencia de borrado y ejecución desde Git Bash. `aa398b6` acredita CA-14. Queda pendiente el cotejo completo de CA-15 por comando y plataforma. [Guía Playwright](../../../docs/playwright-e2e.md).
- **4.1.** La guarda de Vitest tiene cobertura aislada y la evidencia común cubre `npm test` y seguridad. `3fa198e` registra Vitest por separado. Se conservan el checklist local ✔ 37/37, typecheck de `8edbf85` y Codegen de `254b669`, con entradas equivalentes a `43b1733`. `aa398b6` cubre el arranque habitual y el checklist mediante `exec app`. Las 304/304 Node y 2172/2172 Vitest de `npm test` en `43b1733` acreditan el inventario funcional reservado y la selección habitual de Vitest. `test:node` directo usa otra entrada y el resultado agregado no acredita esa invocación. `test:vitest` tiene evidencia independiente en `0b57f3e` (2174/2174, salida `0`) y evidencia agregada en `c899660` (2184/2184, `npm test` con salida `0`). Queda pendiente la equivalencia para el corte final y el alcance autorizado de `test:node:todo` y `test:todo`. Las invocaciones `docker compose exec app npm test` y `docker compose exec app npm run test:seguridad` son incompatibles con los perfiles aprobados actuales y no deben ejecutarse como sustituto: `app` es el Compose habitual, mientras la spec de runners exige el destino privado `app-test` y seguridad usa reservas por consumidor orquestadas desde WSL. Los tres tramos privados de CA-5 de `integracion-runners-reserva` conservan su alcance en `d7829a6`. El resultado registrado de CA-22 en Windows sigue asociado a su revisión original. [Verificaciones estáticas](../../../docs/base-testing.md#verificaciones-estáticas-con-entradas-equivalentes).
- **4.3.** Queda la revisión final de permisos, validación, errores y trazabilidad de los commits una vez conciliados los resultados de 4.1. Chromium en Docker sigue siendo opcional y sujeto a aprobación según CA-14.

### Avance de la revisión sobre `43c8960`

- **2.4 y 3.4.** La [guía de compatibilidad](../../../docs/playwright-e2e.md#verificación-de-compatibilidad) reúne los procedimientos para CA-13 a CA-15, las comprobaciones esperadas y los datos que deben conservarse. Para 2.4 sigue faltando evidencia de los fallos esperados en el corte rojo. Para 3.4 queda la comparación completa de CA-15.
- **4.1 y 4.3.** En Windows con Node 22.23.3 y npm 12.2.0, `npm run typecheck`, `npm run codegen:check` y `openspec validate playwright-e2e --strict` terminaron con salida `0`. `npm run check:security` terminó con ✔ 37/37 críticos, los tres avisos históricos y salida `0`. `npm run test:vitest -- tests/vitest/reserva-guardas.vitest.test.ts tests/vitest/reserva-pg-guard.vitest.test.ts` aprobó 7/7 con salida `0`. Esta ejecución acredita la guarda. La selección habitual completa se coteja según la matriz de 4.1.
- **4.1, comandos de Compose.** En este corte el funcional local usa su constancia. Las acreditaciones Docker y de seguridad conservan sus entradas y cierres de los perfiles privados según la matriz de 4.1.

### Alcance de la evidencia histórica

**1.2.** El registro exportado de la sesión roja confirma que, antes del verde, se habían aprobado mediante PR #145 la spec y Playwright 1.66.1. En Windows constan Node 22.23.3, npm 12.2.0 y Chromium 161.0.8219.4. La línea de base informada incluye typecheck, Codegen, Vitest 390/390, checklist 37/37 críticos y cinco vulnerabilidades preexistentes. El mismo registro dice que no se ejecutó `npm test` ni suites dependientes de PostgreSQL y no aporta totales ni códigos previos por comando de la matriz de 4.1. La corrida final posterior conserva el resultado real de CA-22, 307/308 Node y salida `1`, cuya única falla se identificó como el ping preexistente de Windows. Esa corrida se conserva como referencia posterior. [Registro exportado de la fase roja](../../../docs/sesiones/ailen-tdd-playwright-e2e-infra-rojo-abreviada.md) · [Validación E2E final](../../../docs/sesiones/ailen-playwright-e2e-validacion-local-final.md).

**2.4.** En `ab3806c` se registraron 22 fallos de aserción sobre 144 pruebas, con salida `1`. Los nueve rojos de `5c2abf2` corresponden a CA-4 a CA-10 de composición y cierre. Sigue faltando un registro rojo específico de CA-13 (recorridos en Windows), CA-14 (arranque del Compose habitual) y CA-15 (comparación con la línea de base). La guía ya reúne los procedimientos reproducibles y los resultados posteriores conservan el alcance de sus propias revisiones. [Registro de integración en rojo](../../../docs/sesiones/ailen-tdd-playwright-e2e-integracion-rojo.md).

### Faltantes conservados en la conciliación

- **1.2 y 2.4.** Quedan asentados los faltantes de la línea de base y del rojo específico. Los procedimientos aprobados y las constancias posteriores se cotejan en sus cortes reales.
- **3.4 y 4.1.** Sigue pendiente cotejar por caso las selecciones directas y amplias con la matriz. La evidencia Docker y de seguridad se conserva por perfil y alcance.
- **4.3.** El cierre queda sujeto a completar la matriz y la revisión final. La adopción de la reserva compartida por Playwright conserva su coordinación separada. [Tareas de reserva exclusiva](../reserva-exclusiva-testing/tasks.md).
