# Diseño de la adopción reservada de seguridad

## Contexto

La revisión estática de `9206c1f` distingue los siguientes contratos y puntos de integración.

| Fuente | Aplicación en este change |
| --- | --- |
| `reserva-exclusiva-testing` | Marca persistente por destino, bloqueo PostgreSQL, canal de acreditación, guardas, pérdida y cierre supervisado. El delta agrega CA-15 a CA-26 a esa misma capacidad. |
| `base-testing` y decisión 56 | Base exclusiva con esquema preparado, rol dedicado de privilegios mínimos, configuración explícita y destino privado. Se verifica base, usuario efectivo y de sesión y privilegios en el cliente usado. |
| `infra-testing` | Runners separados, selección explícita, guard de pg antes del setup de estado y restauración de dobles. |
| `adopcion-reserva-limpieza-pedidos` | Precedente de selección cerrada, inventario de eventos de Node, preparación propia, escucha privada y cierre. Su permiso CA-19/20 y su preparación del catálogo son específicos de pedidos. |
| `adopcion-reserva-migracion-funcional-tp4` | Adopción aparte para los CA de migración, con recursos y selección propios y acuerdo independiente sobre runners. |
| `fixtures-usuario-uuid-externo` | Firma compatible, UUID v4 canónico, alta sin apropiación, identificación y baja verificadas, errores agregados. |
| `verificacion-autorizacion-campos` | Contrato de falla 30 para la creación de pedidos, con propiedad de recursos por caso y rol. |
| `adaptacion-tests-tp4-csrf-graphql` y `migracion-csrf-token-graphql` | Contrato de C para adaptar consumidores, con `Query.csrfToken` y GET transitorio de la decisión 17. En el árbol actual están el campo GraphQL, su lectura en el contexto y el GET transitorio. Su presencia en código requiere ratificar revisión y evidencia antes de habilitar los consumidores. |

La rama `feat/infra-reserva-compartida-impl` se inspeccionó por referencia Git. Allí `obtenerAccesoFixtureUsuario` vincula la fixture con el pool reservado fijado por `src/db.ts` y acota las consultas a preparación y limpieza. La fixture revisa el mapa real `sesiones` por coincidencia conjunta de id y username, detecta discordancias y retira las entradas propias antes de eliminar la fila. Con reserva, el alta incierta sigue la política del proveedor y de retención. La recuperación histórica por hash tiene su propio flujo. Esa rama sigue pendiente de integración y su fixture no confirma el fin del trabajo HTTP.

## Objetivo y límites

E entrega una entrada reservada, el límite HTTP, la coordinación con la fixture, las señales de pérdida y cierre, los puertos de acceso e instrucciones de acreditación. C registra los casos y subcasos, usa las interfaces, implementa sus auxiliares y agentes, y prepara, comprueba y limpia los recursos específicos. El protocolo de limpieza de C debe dejar tiempo al drenaje y aportar evidencia de propiedad. El cambio queda en el perímetro de testing.

## Decisiones

### Admisión y arranque

En el árbol actual, `scripts/testing/entrada-piloto-docker.ts` valida constancia y selección y compone el supervisor. `supervisor-piloto-docker.ts` distingue catálogo por defecto y pedidos por su opción explícita. La comparación vigente comprueba una ruta y sus capacidades. `control-piloto-docker.ts` acredita al hijo por IPC y solo despacha esos participantes. Ninguno admite todavía seguridad. `bootstrap-reserva.ts` espera acreditación, instala guarda y después autoriza carga. El participante de pedidos instala el proveedor, distingue preparación, petición, persistencia y limpieza, usa `node:test` en el proceso acreditado y controla la escucha y el cierre. Esos mecanismos son el precedente para la adopción.

La entrada de seguridad exige una selección explícita vinculada a la constancia y a la revisión. Su inventario declarativo se puede validar sin evaluar un módulo de la suite, hooks o dependencias con efectos. Vincular selección, archivo, bloque, casos padre, subcasos, capacidades, modo y recursos requeridos a la asignación del supervisor y a la solicitud del participante. Validar coincidencia exacta en la entrada, el despacho y el bootstrap. Acreditar canal, ejecución, instancia/base y proceso por PID e inicio. Revalidar vigencia entre pasos asíncronos. Denegar variables heredadas, precargas y modos incompatibles conforme a la guarda existente. Una marca, una variable o conocer el nombre de un archivo son insuficientes para acreditar el participante.

Secuencia del participante: acreditar → instalar guardas y proveedor antes de fijar `src/db.ts` → comprobar precondiciones de recursos y permiso de escucha privada → cargar por la ruta acreditada → ejecutar y observar el inventario exacto → drenar y limpiar → entregar evidencia al supervisor. El plano de control conserva sus propias sondas previas y su sesión de bloqueo según el protocolo vigente. La carga de la suite excluye registros de hooks históricos por la ruta reservada, incluso si Node omitiría sus casos. Un filtro de nombres o el análisis de eventos posterior sirven para comprobar ejecución, pero llegan tarde para impedir imports y hooks. Verificar antes de cargar que el punto de entrada registrado para la revisión contiene solo el grafo y el registro autorizados. Al terminar, comprobar cantidad, jerarquía, identidad y resultado por caso y subcaso.

El perfil concreto debe estar acreditado por la modalidad existente, hoy con un precedente operativo Docker Desktop/WSL bajo custodia. Mantener inventario de daemon, proyecto, contenedor, volumen, red y miembros autorizados, PostgreSQL sin puerto publicado y sin app externa activa. El bootstrap admite solo `NODE_ENV=test` con configuración explícita. No inferir de localhost, `db-test`, una constancia previa o una aprobación para pedidos que este destino o consumidor ya están habilitados. La entrada histórica de seguridad, la delegación de introspección y los scripts generales conservan su alcance vigente.

### Falla 30

Selección calificada por change `verificacion-autorizacion-campos`, capacidad `autorizacion` y archivo `tests/seguridad-graphql.test.ts`. Los casos nuevos aún no están registrados. Los identificadores siguientes expresan criterios y roles, con los títulos exactos de Node a fijar con C cuando existan.

| CA | Unidad de evidencia | PostgreSQL y sesión |
| --- | --- | --- |
| CA-24 | Un caso de privacidad de cliente anónimo | Producto y pedido propios, sin sesión. |
| CA-25 | Un caso de privacidad de cliente con CLIENTE | Producto, pedido y fixture CLIENTE propios. |
| CA-26 | Padre y subtests secuenciales independientes MOZO, BARISTA y ADMIN | Producto, pedido, usuario y sesión independientes por rol. |
| CA-27 | Un caso anónimo de autorización de pedidos de mesa | Producto y pedido propios, sin sesión. |
| CA-28 | Un caso de autorización de pedidos de mesa con CLIENTE | Producto, pedido y fixture CLIENTE propios. |
| CA-29 | Padre y subtests secuenciales independientes MOZO, BARISTA y ADMIN | Producto, pedido, usuario y sesión independientes por rol. |

Actualmente el archivo contiene otros CA-24 a CA-28 sobre servidor REST e introspección. El `before(conservarDestino)` raíz verifica configuración y caché y puede ser incompatible con una carga ya inicializada por un auxiliar. El `beforeEach` raíz carga app y resolvers por la ruta histórica. La delegación en `entorno-seguridad.ts` puede lanzar workers en desarrollo y el bloque de introspección usa un hijo. La selección reservada registra su bloque independiente y evita esos hooks y delegaciones, con las validaciones de destino provistas por la reserva. La delegación histórica puede conservar sus guardas y su modo en su ruta propia. Evitar importar `helpers.ts` solo para obtener un cierre del pool. Su `after` global puede adelantarse a la limpieza y su grafo alcanza app, db e inicializador. El participante supervisa el cierre del pool tras los cierres por caso.

C conserva el UUID por caso y rol, el registro de recursos antes de escribir, los ids y las comprobaciones de vínculo y propiedad de `verificacion-autorizacion-campos`. La sesión sintética donde corresponda se registra en el mapa real. El candidato a pedido después de una respuesta incompleta se comprueba conforme a ese change, aun cuando la mutación haya devuelto un error de campo.

### CSRF TP4 y cookies

Dar autorizaciones explícitas separadas a los recorridos de `tests/seguridad.test.ts` y de `tests/seguridad-sesion-cookies.test.ts`. Al acordar cada selección, fijar su conjunto exacto de criterios y subcasos, con recursos compatibles. Esta tabla usa los criterios del change de adaptación y distingue las comprobaciones que podrían aislarse del estado actual de importación. La selección requiere títulos exactos cuando C los registre. Los índices son referencias a casos heredados, no títulos futuros.

| Capacidad y criterio de la adaptación | Archivo y referencia actual | Recurso para un recorrido real y posibilidad de aislar |
| --- | --- | --- |
| `sesion` CA-66 y CA-67 | `seguridad.test.ts`, cobertura nueva del lector | Las observaciones de transporte y cancelación admiten dobles. La comprobación HTTP de lectura puede usar el mapa real con sesión sintética o sin sesión y no necesita SQL propio. El grafo y los hooks actuales impiden declarar ese archivo aislado. |
| `sesion` CA-68 y CA-69 | `seguridad.test.ts`, cobertura nueva de respuestas y verbos | Dobles aislados para errores y observación de peticiones. Una escritura real de un auxiliar depende del recurso de su ruta y se acredita por su recorrido. |
| `sesion` CA-70 | `seguridad.test.ts`, cobertura nueva de envío directo | La ausencia de consulta previa admite doble. Las comprobaciones de respuesta con login válido o alta/cambio real de pedido requieren PostgreSQL. El transporte GraphQL JSON conserva sus controles y el requisito SQL de la operación concreta. |
| `sesion` CA-71 | `seguridad.test.ts`, logout heredado | PostgreSQL para fixture y login REST real. Logout REST y observación del mapa real. |
| `crear-pedido` CA-72 | `seguridad.test.ts`, alta REST con y sin token | PostgreSQL para login, producto activo, persistencia y limpieza por propiedad. El producto de la selección de pedidos no se presume disponible. |
| `imagenes-ruta` CA-73 y CA-74 | `seguridad.test.ts`, rechazo heredado y caso de confinamiento nuevo | PostgreSQL para fixture y login. Árbol de archivos propio, ruta canónica y confinamiento comprobado. El rechazo de formato y el alta permitida se acreditan por separado. |
| `administracion` CA-75 y CA-76 | `seguridad.test.ts`, validaciones heredadas de conexión | PostgreSQL para fixture y login. Proceso aislado, con el límite de lanzamiento de procesos observado y sin delegar a procesos reales, conforme al contrato de C. Se conservan ruta y validadores reales. |
| `sesion-cookies` CA-1 y CA-2 | `seguridad-sesion-cookies.test.ts`, dos casos existentes | CA-1 usa una sesión sintética en el almacén real y CA-2 no necesita sesión válida. El bloque actual prepara base y crea usuario con login, por lo que hoy arrastra PostgreSQL aun para CA-2. Separar esos hooks es requisito para acreditar una ejecución sin SQL. CA-3 mantiene su contrato y CA-4 a CA-9 conservan su cobertura histórica. |

`seguridad.test.ts` importa db y helpers a nivel de módulo. Su `before` raíz llama a `limpiarDatosDePrueba`. Los grupos de CSRF, validación, autenticación y conexión tienen `before` con `prepararBase` y `after` con limpieza global. `helpers.ts` importa app, db e `inicializarBase`, registra el `after` que termina el pool y contiene altas con actualización en conflicto y bajas colectivas. `seguridad-sesion-cookies.test.ts` importa app, sesiones y helpers estáticamente, y comparte un `before` con usuario fijo y un `after` que lo borra y cierra sesiones por id. En estas dos suites, aislar registro y dependencias de los recorridos de C y dejar fuera los hooks históricos del recorrido reservado. Importar app puede alcanzar db aun si las solicitudes previstas no consultan SQL. Para dobles revisar también `tests/vitest/helpers/doubles.ts`, cuyos loaders llegan a servicios que importan db. La viabilidad aislada de una comprobación no habilita una modalidad operativa adicional.

Para los casos autenticados, C conserva un único agente Supertest y la misma sesión efectiva desde el login hasta la operación. Usar POST JSON a GraphQL para la consulta nombrada del token propio y conservar el transporte REST previsto para la escritura, con el token en `X-CSRF-Token` y mismo origen según la decisión 17 y el contrato de adaptación. Los flujos anónimos y negativos deliberados conservan su semántica. Preservar `Secure`, `HttpOnly`, `SameSite`, origen, sesión, rol, validación CSRF y `csrfPrevention` de Apollo. El transporte privado existente permite loopback con puerto efímero y puede acreditar su cierre. El doble de procesos de C observa el límite de efectos del sistema operativo, con aislamiento, calibración y restauración a cargo de C. Los controles HTTP siguen siendo reales. Las selecciones de archivos requieren fijar el árbol propio antes de cargar configuración, comprobar confinamiento y acreditar limpieza y preservación de artefactos ajenos. E entrega los límites de recursos y ciclo de vida, y C prepara las verificaciones específicas.

### Sesiones, drenaje y cierre

#### Recorrido reservado de CA-31 de la migración CSRF

Fabricio confirmó la selección independiente de `migracion-csrf-token-graphql`, capacidad `imagenes-ruta`, para CA-31 con rol ADMIN. El archivo es `tests/reservados/seguridad-csrf-ca31.test.ts`. El bloque `Seguridad · Migración CSRF reservada` es un `describe` de nivel 0 número 1. Contiene un solo caso directo de nivel 1 número 1 con el título literal `CA-31: rechaza el token CSRF de otra sesión ADMIN y acepta el propio`. El registro carece de subcasos y hooks de Node. La selección `imagenes-ruta` de `adaptacion-tests-tp4-csrf-graphql` conserva su inventario CA-73 y CA-74 y su confirmación de cierre.

Grafo provisional:

- `tests/reservados/seguridad-csrf-ca31.test.ts`
- `tests/imagenes-csrf-ca31.ts`
- `tests/imagenes-tp4-reservadas.ts`
- `tests/transporte-csrf-tp4.ts`
- Composición reservada de E y utilidades nativas necesarias.

La admisión operativa permanece bloqueada hasta acreditar las dependencias transitivas y las huellas efectivas del grafo para la revisión y los recursos del perfil autorizado. C conserva el consumidor y sus aserciones. E asume la composición, la admisión y la acreditación.

Mantener un solo pendiente, una fixture ADMIN con UUID propio, un listener y un árbol acreditado. Dos logins secuenciales sin cookie previa producen dos sesiones simultáneamente vigentes. Correlacionar como máximo un alta con cada login observado, comprobando `sid` nueva, identidad por `id`, `username` y rol en el mismo almacén efectivo y tokens distintos leídos por GraphQL. Ante pérdida de respuesta, conciliar tras el drenaje solo con atribución inequívoca al login observado. Una entrada extra o discordante, una `sid` duplicada o un cambio ajeno dejan la propiedad incierta. La fixture existente retira las sesiones acreditadas antes de la baja del usuario.

Ambos POST usan la cookie B, el mismo origen y el mismo PNG. Solo cambia `X-CSRF-Token`, primero el de A y luego el de B. Envolver cada envío observado por `observarIntentoImagenTp4` con la confirmación del handler y su trabajo asociado mediante `esperar` y `esperarRespuestaObservada`. Tras el primer POST, confirmar el drenaje sin cerrar la admisión y observar el árbol antes del segundo envío. Si el fin resulta incierto, detener el recorrido, preservar el fallo original e impedir bajas dependientes. Al finalizar, cerrar la admisión, drenar globalmente y comprobar la propiedad antes de limpiar el archivo propio, retirar ambas sesiones y dar de baja la fixture. El supervisor confirma un único caso cerrado con el árbol restaurado, el listener cerrado y los recursos ajenos preservados. Cualquier incertidumbre conserva la barrera conforme al ciclo vigente.

Mantener `conUsuarioExclusivo(rol, caso, opciones?: Readonly<{ uuid: string }>): Promise<void>` y `{ id, username, password }` en el callback. El UUID externo canónico se conserva íntegro en `fx_<uuid>` y correlaciona recursos. La propiedad exige evidencia adicional de id, username y hash de la creación para la baja del usuario. Las operaciones del fixture pasan por el acceso del proveedor asociado al pool fijado. Preparación, petición, persistencia y limpieza conservan sus propósitos y sus guardas por conexión y despacho. No se permite el fallback al pool histórico en una selección reservada.

La aplicación real y la fixture comparten proceso y la misma instancia de `src/middleware/sesion.ts`. REST y el contexto GraphQL leen ese módulo. El participante debe poder acreditar la identidad del mapa y observar que una sesión creada por el servidor se retira desde ese mismo mapa, incluso si se pierde la respuesta de login. La coincidencia por id y username permite retirar esas sesiones sin depender de la recepción de la cookie. Identidades discordantes impiden bajas inseguras. Conservar entradas ajenas y revalidar el proveedor y la propiedad antes de la baja parametrizada y de la comprobación posterior de ausencia.

El guard de `listen` de pedidos aporta control de bind y cierre de listeners. Para seguridad hace falta observar además el trabajo pendiente del servidor por caso. Cerrar primero la admisión de peticiones del caso. Esperar el fin acreditado de las solicitudes admitidas y su trabajo asociado antes de limpiar recursos dependientes y antes de devolver el control a la fase de baja de la fixture, también en los caminos de aserción fallida, cancelación y respuesta perdida. Ni el cierre del socket ni la resolución de la promesa del cliente acreditan por sí solos que terminó un handler. El límite de infraestructura debe poder expresar fin confirmado o incertidumbre sin cambiar la firma del auxiliar. En un cierre incierto, impedir la limpieza dependiente y la fase de baja de la fixture, bloquear nuevo trabajo y conservar la marca. Un cierre forzado posterior contiene recursos, pero no confirma la seguridad de una baja.

Registrar ids propios antes de aserciones y limpiar en orden de dependencias. Conservar errores originales y agregar fallos independientes de drenaje, limpieza y cierre. Ante pérdida de canal o bloqueo, privilegios, destino o custodia, bloquear despachos y bajas afectados, sin reintentar escrituras inciertas. Si se acredita que una operación independiente sigue permitida, su cierre no se omite por un fallo anterior. Ante colisión, evidencia contradictoria o residuo, conservar lo dudoso y señalizar al supervisor. El proceso puede contener y cerrar sus recursos propios aun cuando se prohíban bajas. El supervisor confirma retiro individual, listeners, procesos/descendientes, pools/clientes/backends y sesión de control según el protocolo de `cierre-reserva.ts`. La barrera solo se retira al final de un cierre positivo. Una marca retenida sigue el procedimiento de recuperación autorizado.

### TDD aislado y acreditación posterior

Ejercitar los mecanismos reales con puertos simulados de canal, instalación y carga, conexiones, HTTP, recursos y cierre. Registrar una traza trazable por CA. Inyectar aceptación, rechazo, pérdidas entre pasos, respuestas perdidas con handler todavía activo, duplicados y cierres incompletos. Usar fixtures sin credenciales y detectores de `Pool`, `Client`, red y lanzamiento de procesos, sin usar la app ni las suites reales para el RED/GREEN de E. Mantener `NODE_ENV=test`, ausencia de `DB_*`, guard de pg antes del setup de estado y restauración. Clasificar por separado los criterios de conservación ya verdes y los fallos auténticos de mecanismos nuevos.

Una vez aprobada e integrada la especificación, las adaptaciones de E pueden desarrollarse sobre `feat/infra-reserva-compartida-impl`. Presentar la infraestructura completa requerida por C a revisión e integración conjunta. Revisar todos los mecanismos de la rama compartida y de la adopción, incluida su evidencia aislada, antes de la acreditación operativa.

Tras integrar esa revisión, E acredita sus interfaces mediante un recorrido controlado, específico y autorizado que pueda ejecutarse sin que estén implementados los casos de C. Usar un perfil existente acreditado, un destino privado autorizado, custodia vigente y una selección exacta aprobada para ese recorrido. Verificar continuidad de reserva, proveedor y almacén de sesiones, transporte, drenaje, limpieza propia y cierre positivo. Registrar revisión, alcance, resultado y evidencia saneada. Esta acreditación precede al trabajo dependiente de C y tiene alcance limitado a las interfaces evaluadas.

La validación posterior de los consumidores reales exige su propia selección exacta y revisada, guardas y hooks compatibles, ventana coordinada, custodia vigente y conformidad del equipo. Registrar revisión, modo, selección y capacidades, resultado de cada caso/rol, código de salida, propiedad y limpieza y cierre positivo, sin secretos. Una falla del consumidor, un arranque inválido y un cierre no acreditado se reportan con su causa. El recorrido de E y las validaciones de C usan las modalidades existentes dentro de sus respectivas autorizaciones. Los runners generales tienen su propio acuerdo de integración.

## Decisiones pendientes y dependencias operativas

- Fabricio confirmó la firma de la fixture, UUID, propiedad, sesiones propias aun con respuesta de login perdida, admisión explícita de falla 30, selecciones persistentes CSRF y coordinación de ventanas. Quedan pendientes la revisión e integración conjunta de la infraestructura completa de E y la acreditación de sus interfaces. Las excepciones de verde inicial de los changes de C requieren aprobación grupal específica.
- `verificacion-autorizacion-campos` describe PostgreSQL local, mientras que el precedente operativo revisado es Docker privado. Confirmar con C y el equipo qué perfil existente y acreditable satisface el contrato antes de autorizar una corrida de falla 30. Mientras tanto se puede diseñar y verificar aisladamente su selección. No se habilita un perfil nuevo.
- Los inventarios exactos de Node y las ventanas se cierran con C sobre la revisión integrada. La selección afectada queda denegada mientras falte evidencia de registro exclusivo, hooks seguros o recursos compatibles. Confirmar que CA-72 dispone del producto activo exigido con una provisión individual autorizada o una fila existente cuya preservación sea verificable. Si la ruta REST deja de estar disponible, el recorrido queda bloqueado hasta la coordinación que exige la adaptación. No se adopta un sustituto automáticamente.

## Riesgos y mitigaciones

- La coincidencia parcial por número admite casos homónimos. Usar la identidad completa de la selección y comprobar su inventario.
- Una respuesta perdida o un socket cerrado puede ocultar actividad pendiente. Mantener cerradas la admisión y las bajas hasta recibir evidencia del servidor.
- El estado global de módulos puede mezclar mapa, hooks o configuración. Cargar tras acreditar, en el proceso asignado por el supervisor y con el grafo revisado.

## Contrato de ciclo de vida implementado

La infraestructura reservada conserva la firma de conUsuarioExclusivo(rol, caso, opciones?) y el soporte de UUID externo. La preparación y limpieza utilizan el proveedor acreditado y quedan limitadas a los recursos cuya propiedad puede comprobarse.

El transporte HTTP privado comparte el almacén efectivo de sesiones con la fixture. El cierre de cada caso impide nuevas peticiones y exige confirmar la finalización del handler y del trabajo asociado antes de retirar las dependencias, sesiones propias y usuario exclusivo, incluso si se pierde la respuesta del login.

Las sesiones ajenas se preservan. La coincidencia parcial de identidad, la pérdida de vigencia, la incertidumbre de escritura o drenaje y los residuos de limpieza impiden continuar con las bajas afectadas y requieren conservar la barrera. Los errores originales y de limpieza se mantienen sin informar éxito ante un fallo contractual capturado por la suite.

La entrada, el participante IPC y el supervisor comparten el alcance autorizado. Los resultados individuales acompañan la confirmación de cierre. La decisión final de liberación de la marca permanece bajo responsabilidad del supervisor existente.

La implementación y sus regresiones fueron verificadas de forma aislada. La activación operativa continúa condicionada a CA-26, al perfil aprobado, a la revisión integrada, al destino privado, a la custodia y a la ventana autorizada. No se habilitan automáticamente las selecciones de C ni las baterías generales.

C conserva la responsabilidad de adaptar sus casos, agentes, hooks, auxiliares CSRF, preparar recursos exclusivos y efectuar la limpieza específica de sus escenarios.
