# Tareas pendientes

## 1. Aprobaciones previas a TDD

- [x] 1.1 Esperar revisión, aprobación grupal e integración del PR de especificación. Revalidar las 28 filas de design.md sobre la revisión integrada, incluida la cobertura combinada de D3.
- [x] 1.2 Obtener aprobación expresa del tratamiento de verdes iniciales y de la secuencia de commits. Sin acuerdo, detenerse. Conservar evidencia real y distinguir fallos funcionales, de infraestructura y de limpieza.
- [x] 1.3 Coordinar con C el estado de adaptacion-tests-tp4-csrf-graphql y migracion-csrf-token-graphql, los hooks y los turnos de uso exclusivo de la base. Cualquier modificación de auxiliares compartidos requiere coordinación previa con C y alcance aprobado por separado.
- [x] 1.4 Verificar la resolución independiente e integrada de la incidencia REST de pedidos CA-19 y CA-20 antes de cualquier ejecución afectada, directa o indirecta, incluida npm test. Mantener ambas regresiones y sus aserciones. No cerrar esta tarea por ausencia de colisiones.

## 2. Preparación segura de la fase posterior

- [x] 2.1 Acordar el runner Node, selección explícita, referencia de selecciones aprobadas y compatibilidad con el descubrimiento global. Revisar los procesos hijos y las guardas según design.md. No trasladar PostgreSQL a Vitest ni alterar runners sin aprobación.
- [x] 2.2 Acreditar el entorno privado de base-testing, destino y privilegios efectivos, catálogo, exclusividad y estado previo antes de inicializar o escribir. Confirmar que el proceso de conUsuarioExclusivo recibe NODE_ENV=test y que un entorno incompatible impide su uso. Bloquear ante cualquier duda.
- [x] 2.3 Revisar el recorrido de preparación de CA-1 a CA-7 sin REST, con agentes independientes, variables tipadas y limpieza por propiedad incluso ante fallo. Mantener intactas las guardas y evitar hooks de borrado general.

## 3. Regresiones propuestas para después de la aprobación

- [x] 3.1 Escribir la prueba CA-1 de login ADMIN real, identidad, sid y yo.
- [x] 3.2 Escribir la prueba CA-2 de logout MOZO con sesión comprobada, cookie vencida y reutilización de la sid anterior.
- [x] 3.3 Escribir la prueba CA-3 de nombres exactos y seis precios literales en la lista pública.
- [x] 3.4 Escribir la prueba CA-4 de Ana, mesa 3, dos líneas, 13980 y privacidad por rol.
- [x] 3.5 Escribir la prueba CA-5 de tres filtrados por 20100.
- [x] 3.6 Escribir la prueba CA-6 de lectura autorizada por ID del pedido de Caro por 11140.
- [x] 3.7 Escribir la prueba CA-7 de facturación ADMIN antes y después de crear el pedido, diferencias +10040 y +1 y recuperación de la línea de base. Rechazar valores no finitos y aserciones omitidas.
- [x] 3.8 Documentar el primer resultado auténtico de CA-1 a CA-7 según el acuerdo de 1.2. No inducir fallos, modificar tests para que pasen ni cambiar la aplicación. Elevar divergencias reales al equipo.

## 4. Validación futura y acreditación

- [x] 4.1 Comprobar por caso ausencia de llamadas REST nuevas, ejecución efectiva sin omisiones, limpieza individual, sesiones retiradas e igualdad de filas previas tras éxito o fallo. Ante propiedad dudosa, detener y reportar sin borrar.
- [x] 4.2 Con los bloqueos resueltos y el entorno autorizado, verificar npm test, npm run test:seguridad, npm run check:security (✔), npm run typecheck y npm run codegen:check. Conservar el aislamiento de Vitest, las delegaciones aprobadas y la separación de test:db y E2E. No marcar tareas completas antes de npm test.
- [x] 4.3 Adjuntar evidencia por fila de las 17 equivalencias existentes, ocho filas complementadas por siete pruebas y tres contratos HTTP. Revisar permisos, privacidad, validación, errores, CSRF y compatibilidad REST por separado. Confirmar con C las dependencias históricas pendientes antes de cualquier retiro futuro.

## Evidencia de cierre documental

- **1.2 y 2.1.** El acuerdo expreso en `36b5b45`, integrado por PR #262, conserva los verdes iniciales auténticos para CA-1 a CA-7 y los ciclos RED/GREEN para los mecanismos nuevos. El mismo acuerdo fija Node en serie, `NODE_ENV=test` desde el arranque del hijo y la entrada reservada independiente.
- **1.4.** Los PR #196 y #224 integraron la corrección de CA-19 y CA-20 y sus regresiones. El piloto `05eb5e6` acreditó la selección correspondiente antes de la ejecución de la migración. [Registro del piloto](../../../../docs/base-testing.md#piloto-reservado-de-pedidos-en-ubuntu-wsl-2).
- **2.2, 2.3 y 3.1–3.8.** El PR #262 integró los siete casos y su preparación GraphQL con agentes independientes y recursos propios. La acreditación en `0249f29` registró el primer resultado auténtico de los siete casos, salida `0` y reserva liberada. [Acreditación operativa del 27/12](../../../../docs/base-testing.md#acreditación-operativa-de-la-migración-funcional-tp4-del-27122026).

- **1.1.** El PR #172 integró la aprobación en `177874b`, antes de `aba2439`. Se cotejaron las 28 filas sobre `51d73a5`, incluida D3 por composición de acceso, filtros y barra. [Matriz revalidada](design.md#revalidación-de-las-28-filas-sobre-la-revisión-integrada).

### Conciliación de la validación final

- **4.1.** El recorrido restringe las siete pruebas a `POST /graphql`. `0249f29` registra los siete resultados sin omisiones y el cierre supervisado. Las comprobaciones con dobles documentan las vías de fallo de los cuerpos reales por CA. [Recorrido](../../../../tests/migracion-funcional-recorrido.ts#L94) · [Evidencia de fallo y respuesta parcial](#evidencia-de-fallo-y-respuesta-parcial-de-41).
- **4.2.** Funcional y seguridad están acreditados en `43b1733`, con sus selecciones y cierres. El checklist se ejecutó en un árbol con entradas equivalentes y terminó con ✔ 37/37 críticos y salida `0`. Se reutilizan las aprobaciones de typecheck en `8edbf85` y de Codegen en `254b669`, tras cotejar las entradas de cada comando. Se mantiene la separación de Vitest, `test:db`, E2E y la selección propia de los siete casos. [Verificaciones estáticas](../../../../docs/base-testing.md#verificaciones-estáticas-con-entradas-equivalentes) · [Acreditación de la revisión común](../../../../docs/base-testing.md#acreditación-integral-de-la-revisión-común).
- **4.3 y 1.3.** La matriz enlaza la evidencia por fila y deja identificados permisos, privacidad, validación y errores. Fabricio confirmó el inventario de consumidores indirectos, los contratos vigentes, los hooks y las condiciones de las ventanas exclusivas. La selección reservada de la migración y el retiro del GET transitorio tienen sus propios registros. [Trazabilidad y compatibilidad](design.md#revalidación-de-las-28-filas-sobre-la-revisión-integrada) · [Constancia de coordinación con C](#constancia-de-coordinación-con-c).

### Constancia de coordinación con C

Mensaje completo de Fabricio Maida, integrante C, registrado en `1e6a447` y reutilizado para las tareas 1.3 y 4.3 de esta migración y 1.4 de [adopción reservada](../2026-12-29-adopcion-reserva-migracion-funcional-tp4/tasks.md#1-revisión-y-aprobación).

> Revisé migracion-tests-funcionales-tp4/design.md y las modificaciones incorporadas desde la revisión 43b1733.
>
> Confirmo mi conformidad, como integrante C, con:
>
> - El inventario de consumidores indirectos de REST.
> - Los contratos de sesión y CSRF, incluido el retiro del GET transitorio mediante el PR #280.
> - La conservación de los contratos REST que todavía permanecen vigentes.
> - La compatibilidad de los hooks compartidos con las garantías de aislamiento, propiedad y limpieza.
> - Las condiciones de las ventanas exclusivas de ejecución y la coordinación de las selecciones reservadas.
>
> Podés registrar esta comunicación como constancia de coordinación con C para las tareas 1.3 y 4.3 de migración funcional TP4 y 1.4 de adopción reservada.
>
> No considero necesario repetir las validaciones ya acreditadas para esta coordinación. Cualquier retiro adicional de REST deberá respetar los contratos vigentes y los acuerdos correspondientes.

### Evidencia de fallo y respuesta parcial de 4.1

Sobre el árbol de `c2ce79f`, las verificaciones aisladas ejecutaron los cuerpos de `casosMigracion` con el recorrido real y los dobles de transporte, usuarios y persistencia. Se conserva la acreditación operativa de los siete éxitos y del cierre supervisado sobre `0249f29`, así como la ejecución independiente de Vitest sobre `0b57f3e` (2174/2174, salida `0`). [Validación operativa](../../../../docs/base-testing.md#L568).

| CA | Fallo simulado y evidencia observada |
| --- | --- |
| CA-1 | Se crea la sesión ADMIN y se pierde la respuesta del login. Se propaga el error original. La fixture real retira la sesión antes de la baja y conserva el usuario y la sesión ajenos. [Prueba](../../../../tests/vitest/usuario-exclusivo-reserva.vitest.test.ts#L244). |
| CA-2 | El logout devuelve una respuesta parcial con la sesión MOZO todavía activa. El caso rechaza la respuesta y la fixture retira la sesión antes de la baja. Los recursos previos se preservan. [Prueba](../../../../tests/vitest/usuario-exclusivo-reserva.vitest.test.ts#L252). |
| CA-3 | La consulta de catálogo devuelve datos con `errors` y el caso falla sin consultar ni modificar pedidos. La preparación retira solo el alta propia que había incorporado y el catálogo vuelve al estado previo. [Prueba](../../../../tests/vitest/adopcion-reserva-migracion-funcional-tp4.vitest.test.ts#L278). |
| CA-4 | Falla la lectura MOZO después de acreditar el pedido. Se retiran el pedido y sus ítems, la sesión y el usuario de prueba. Se comparan y preservan las filas y sesiones previas. [Prueba](../../../../tests/vitest/usuario-exclusivo-reserva.vitest.test.ts#L279). |
| CA-5 | Si la respuesta parcial trae un ID acreditable, se restituye la instantánea de pedidos e ítems. Si falta el ID, se conservan el error del caso y el de conciliación, se retiene la reserva y se preservan el alta incierta y los registros previos sin enviar un borrado. [Pruebas](../../../../tests/vitest/migracion-funcional-recorrido.vitest.test.ts#L75). |
| CA-6 | Tras la lectura de CLIENTE, falla la lectura BARISTA del mismo pedido. Se comprueba la retirada de ambas fixtures y sesiones, además de la restitución de pedidos e ítems. [Prueba](../../../../tests/vitest/usuario-exclusivo-reserva.vitest.test.ts#L279). |
| CA-7 | La segunda lectura de facturación devuelve datos parciales con el alta aún presente. Después de limpiar el pedido y sus ítems, el caso vuelve a consultar y verifica los valores iniciales. Se retira la sesión ADMIN y se preserva el estado ajeno. [Prueba](../../../../tests/vitest/usuario-exclusivo-reserva.vitest.test.ts#L296). |

La corrida focalizada de los tres archivos enlazados, con `NODE_ENV=test`, el entorno de base filtrado y `--maxWorkers=1`, aprobó 59/59 pruebas con salida `0`, incluidas las ocho verificaciones nuevas. Pasaron `npm run typecheck`, `openspec validate --all --strict` (48/48) y `git diff --check`. El resultado inicial de las verificaciones nuevas fue verde. El PR #290 integró esas verificaciones en `c899660` y la salida `0` de `npm test` en esa revisión completa el requisito formal de 4.1. [Flujo de OpenSpec](../../../config.yaml#L27) · [Validación integral de E](../../../../docs/base-testing.md#validación-integral-de-e-sobre-c899660).
