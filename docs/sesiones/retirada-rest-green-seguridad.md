# GREEN aislado de seguridad y checklist

Base `6590243`, tareas 4.2 y 4.4 de `retirada-rest`. La [matriz RED](retirada-rest-red-seguridad.md) conserva la correspondencia de las fallas 1 a 32 y sus acreditaciones pendientes.

## Selección reservada

| Caso | Contrato vigente y justificación |
| --- | --- |
| CA-66/67/68 | La consulta única del token usa GraphQL y conserva la cookie explícita. Las respuestas nulas, mal formadas o ambiguas cancelan el POST de imágenes antes del envío. |
| CA-69 POST | La subida conserva la cookie y el token de la misma sesión. Se comprueban el cambio de sid, su duplicación, el vencimiento y la ausencia de token. CA-31 mantiene su selección exclusiva y comprueba el token cruzado entre dos sesiones ADMIN. |
| CA-69 PUT | La edición de productos usa GraphQL. El verbo REST perdió su ruta de negocio. La protección de Apollo y el alcance de edición se comprueban en sus suites vigentes. |
| CA-69 PATCH | El cambio de estado usa una mutación. CA-70 conserva el rechazo anónimo y la transición acreditada por el personal. |
| CA-69 DELETE | La baja lógica usa GraphQL. Los casos de baja y la protección de Apollo conservan las aserciones aplicables. |
| CA-70 | El login inicial y repetido, `yo`, el cierre, el alta pública y el cambio de estado viajan como operaciones GraphQL nombradas. La transición anónima exige `UNAUTHENTICATED`. El paso autorizado usa la fixture BARISTA y conserva la propiedad, los estados persistidos y la limpieza de pedido, ítem y producto. |
| CA-71 | `logout` vence la cookie, quita la sid del almacén efectivo y deja `yo` y el token en `null`. El rechazo posterior de la subida se comprobó en la selección HTTP aislada. El registro dejó de atribuirle automáticamente CA-69 al resultado de logout. |
| CA-72 | El doble intento sin y con token pertenecía al alta REST de pedidos. Se retiró del inventario reservado, su admisión y su registro Node. La exclusión histórica mantiene fuera del complemento aquel cuerpo REST. El alta pública permanece en CA-70 y la protección de mutaciones permanece en la batería de Apollo. |
| Cookies CA-1/2 | Se conservan los dos órdenes aplicables, la identidad GraphQL y la lectura de token. Una sid no decodificable sigue produciendo `null` explícito. Las lecturas REST eran equivalentes retirados. |
| Cookies CA-3 | `yo` conserva el reconocimiento de la sid con espacio codificado. |
| CA-31/73/74 | El login de preparación pasa a GraphQL. La escritura conserva el POST de imágenes con origen, cookie y token propios. Se mantienen observación y confinamiento, drenaje antes de limpiar y restitución de archivos propios. |
| CA-75/76 | La especificación aprobada exige `probarConexion` con ADMIN, rechazo fijo y cero llamadas al ejecutor para cada entrada original. El participante histórico aún usa el POST REST retirado. La regresión aislada verifica el contrato GraphQL con entradas inocuas y el doble de proceso. El traslado de los dos escenarios originales sigue pendiente. |
| Recorrido E | El único login autorizado usa GraphQL con documento y variables del plan. Se mantiene la identidad exclusiva. La revocación y la baja se comprueban tras drenar las solicitudes y el trabajo de Apollo. |

El observador coteja el cuerpo previsto antes de delegar a Apollo. La habilitación de SQL se limita al login de las capacidades autorizadas y al alta y cambio de estado de CA-70. Una petición fuera del plan, la pérdida de vigencia y el cierre incierto impiden acreditar el recorrido. Falla 30 conserva su observación independiente de Apollo, sus roles y sus comprobaciones de cierre.

El manifiesto deja de enumerar los routers retirados y conserva los hashes de las fuentes acreditadas. Las regresiones de despacho simulado verifican esas huellas contra los blobs de la revisión histórica `fbd9022`. Otra regresión usa el árbol actual y confirma que la admisión se corta antes de la guarda y la escucha. La huella de la revisión final y su acreditación operativa siguen pendientes, incluida la revisión del grafo propio de falla 30.

## Checklist

CFG-03 comprueba que falta el montaje del diagnóstico y que existe el 404 JSON de `/api`. CFG-04 comprueba la ausencia de una operación de diagnóstico en el SDL y el formateo de errores de GraphQL. Los controles de imágenes comprueban el montaje y las protecciones efectivas de sesión, rol, origen, CSRF, extensión, firma y tamaño. Los controles trasladados también verifican reseñas, IDs, límite de login, logout, errores uniformes, cambio de rol y conectividad. CSRF-03 y AUTH-15 quedaron como controles críticos.

## Seguimiento de CA-75 y CA-76

El traslado del transporte reservado corresponde a 4.2. La verificación estática del rol, la lista exacta y la llamada sin shell corresponde a 4.4. La especificación conserva dos escenarios distintos, cada uno con su entrada original, sesión ADMIN, calibración del contador y cero invocaciones al ejecutor tras el rechazo. [Especificación aprobada](../../openspec/changes/archive/2026-12-31-retirada-rest/specs/administracion/spec.md#requirement-validación-graphql-de-host-en-las-regresiones-tp4)

La regresión HTTP aislada comprueba que la ruta anterior devuelve el 404 JSON con sesión ADMIN y que GraphQL calibra con una llamada al proceso simulado usando argumentos separados y `shell: false`. Después comprueba `BAD_USER_INPUT` con mensaje fijo, sin reflejar la entrada y sin llamadas, trabajos pendientes ni cambios de identidad para dos hosts inocuos fuera de la lista. CMD-03 ahora exige los dos hosts permitidos por la decisión 43 y rechaza entradas adicionales en la lista. Esta evidencia cubre el contrato defensivo aislado y la precarga.

La migración de CA-75 y CA-76 queda bloqueada. La especificación exige trasladar a `/graphql` la reproducción de las dos entradas históricas de inyección de comandos. El uso del ejecutor simulado no cambia ese requisito. Se conservan los dos casos y sus aserciones originales, y ninguno queda acreditado.

En la verificación aislada anterior pasaron **9/9** pruebas con la guarda activa, tres de [conectividad HTTP aislada](../../tests/vitest/retirada-rest-conexion-seguridad.vitest.test.ts) y seis de [precarga y drenaje](../../tests/vitest/precarga-conexion-tp4.vitest.test.ts). El checklist local conservó **39/39** controles críticos. Pasaron `typecheck`, OpenSpec estricto y `git diff --check`.

## Verificación aislada

La selección RED pasó **165/165** con la guarda de PostgreSQL. El checklist estático local pasó **39/39 controles críticos**. Se mantuvieron los avisos recomendados AUTH-13 y CFG-05. No se repitieron esas corridas al retomar porque sus archivos no cambiaron.

Con la guarda activa se ejecutaron diez suites de Vitest de admisión, inventario, CA-31, integración TP4, recorrido E, ciclo HTTP, revocación, transporte y registro. La primera corrida detectó fixtures históricas desalineadas y un timeout del proceso hijo. Tras los ajustes pasaron **155/155** en las cuatro suites afectadas. La última comprobación del observador HTTP y del recorrido E pasó **48/48**. Estas selecciones se solapan. También pasaron **19/19** casos del transporte puro con dobles mediante `node --import tsx --test tests/transporte-csrf-tp4.test.ts`. Pasaron `typecheck`, OpenSpec estricto y `git diff --check`.

Quedan pendientes las verificaciones de persistencia, el recorrido reservado de conectividad, la acreditación final de fuentes y los perfiles reales de seguridad y checklist. No se usaron Docker ni PostgreSQL real. Las tareas 4.2 y 4.4 quedan abiertas por esas acreditaciones.

### Estado posterior de CA-75 y CA-76

Ambos casos reservados siguen pendientes. La prueba defensiva de conectividad reutiliza el transporte GraphQL común para los dos hosts inocuos y la calibración de loopback. Sus 3 casos aprobaron con la guarda PostgreSQL, con las aserciones de sesión ADMIN, estado y tipo de respuesta, mensaje fijo, cero llamadas al ejecutor tras el rechazo y ausencia de trabajo pendiente. El cambio no incorpora las entradas históricas ni acredita los dos casos reservados. La validación por selección y cierre de CA-26 queda pendiente. No se modificaron las huellas ni las autorizaciones.
