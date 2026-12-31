# Codex conversation
## User

Utilizá openspec-apply-change para consulta-pedido, exclusivamente con la tarea 1.1.

Revisá AGENTS.md, decisiones.md, la especificación aprobada y sus cuatro artefactos.

Confirmá la aprobación del PR #30 y las dependencias disponibles, teniendo en cuenta el archivado de catalogo-productos y crear-pedido, administracion-productos, graphql-codegen y la decisión 56 de base-testing.

Verificá la línea de base en Docker con npm test, test:seguridad, check:security, typecheck y codegen:check.

Identificá los resolvers y servicios reutilizables, los posibles conflictos contractuales y la dependencia pendiente de gestion-pedidos para las tareas 4.3 y 4.4.

Verificá que las pruebas utilicen un entorno seguro y datos aislados.

Marcá únicamente 1.1 si se cumplen sus condiciones.

No implementes código, no escribas tests nuevos, no modifiques especificaciones ni realices commits. Detenete antes de 2.1 para mi revisión.

Respondé de forma concisa.

[Contenido omitido por extensión]
## User

Continuá exclusivamente con la tarea 2.1 de consulta-pedido mediante openspec-apply-change.

Agregá un test por criterio para CA-12, CA-13 y CA-14, conforme a la especificación aprobada.

Verificá Pedido.cliente con alias, pedidos con y sin nombre y los cinco escenarios de autorización: sin sesión, CLIENTE, BARISTA, MOZO y ADMIN.

Reutilizá el resolver existente de crear-pedido. No conectes todavía Query.pedido al servicio ni introduzcas dobles en producción.

Incorporá los tests a npm test y sincronizá las selecciones aprobadas de Node cuando corresponda.

Mantené el entorno PostgreSQL aislado utilizado en 1.1 y garantizá la limpieza de datos temporales.

Ejecutá npm test y typecheck. Conservá como regresiones los criterios que ya pasen, sin forzar RED artificial.

Marcá 2.1 solo después de verificar los resultados. No modifiques código productivo, especificaciones ni tests anteriores. Sin commits. Detenete antes de 2.2.

[Contenido omitido por extensión]
## User

Continuá exclusivamente con la tarea 2.2 de consulta-pedido mediante openspec-apply-change.

Confirmá que Pedido.cliente está registrado en los resolvers reales y utiliza tieneRol conforme a CA-12, CA-13 y CA-14.

Verificá null sin errores para visitantes y CLIENTE, y lectura autorizada para BARISTA, MOZO y ADMIN.

Si la implementación existente cumple el contrato, no introduzcas cambios productivos innecesarios.

Ejecutá npm test en el entorno aislado de 1.1. Informá los totales exactos de pruebas Node y Vitest.

Marcá 2.2 únicamente si todas las verificaciones pasan.

No conectes todavía Query.pedido al servicio, no modifiques especificaciones ni tests anteriores. Sin commits. Detenete antes de 3.1.

[Contenido omitido por extensión]
## User

Continuá exclusivamente con la tarea 3.1 de consulta-pedido mediante openspec-apply-change.

Agregá los tests de CA-4, CA-5, CA-6, CA-8 y CA-18 según la especificación aprobada.

Comprobá:
- Ausencia de pedidos.
- Identificadores inválidos y coerción de ID!.
- Ausencia de SQL de pedidos, ítems y productos ante IDs inválidos, excluyendo consultas ajenas de infraestructura.
- Fallo inesperado de lectura y respuesta de error sanitizada.
- Compatibilidad REST, sin convertir la exposición del cliente en un requisito de prueba.

Prepará también la comprobación HTTP de CA-12, CA-13 y CA-14 con un pedido real para la futura tarea 3.2.

Utilizá el entorno PostgreSQL aislado y garantizá la limpieza de fixtures y mocks.

Ejecutá npm test y typecheck. Registrá los RED legítimos y conservá los casos que ya pasen.

Marcá 3.1 después de verificar los resultados. No implementes Query.pedido todavía, no modifiques especificaciones ni tests anteriores y no hagas commits. Detenete antes de 3.2.

[Contenido omitido por extensión]
Los cuatro RED son legítimos. Las pruebas anteriores de privacidad siguen pasando.
- **Node:** 188 aprobadas, 4 fallidas de 192.
- **Vitest:** 300/300 aprobadas.
- **Typecheck:** aprobado.
## User

Continuá exclusivamente con la tarea 3.2 de consulta-pedido mediante openspec-apply-change.

Implementá Query.pedido utilizando tipos generados y reutilizando obtenerConItems.

- Validá la cadena completa del ID y su rango de 1 a 2147483647 antes de consultar PostgreSQL.
- No aceptes decimales, exponentes ni espacios mediante conversiones permisivas.
- Devolvé null sin errores ante IDs fuera de dominio o pedidos inexistentes.
- Reutilizá formatError y los controles existentes de Pedido.cliente.
- Preservá el contrato REST y registrá su exposición del nombre del cliente como riesgo pendiente de revisión del equipo.

No utilices datos ficticios ni listas vacías para ocultar funcionalidad pendiente.

Confirmá CA-4, CA-5, CA-6, CA-8, CA-18 y las pruebas HTTP de CA-12 a CA-14. Para CA-4, comprobá que se consulte la cabecera y no se busquen ítems si el pedido no existe.

Ejecutá npm test, test:seguridad y typecheck en el entorno PostgreSQL aislado.

Marcá 3.2 únicamente si las verificaciones pasan.

No modifiques especificaciones ni tests anteriores. No implementes DataLoader ni el listado compartido de gestion-pedidos. Sin commits. Detenete antes de 3.3.

[Contenido omitido por extensión]
✅ **3.2 completada y marcada (5/13).** Detenido antes de 3.3.
| Node | 192/192 |
| Vitest | 300/300 |
| Typecheck | ✅ |

Pasaron CA-4, CA-5, CA-6, CA-8, CA-18 y CA-12 a CA-14 por HTTP.
## User

Continuá exclusivamente con la tarea 3.3 de consulta-pedido mediante openspec-apply-change.

Revisá los escenarios aprobados y agregá un test por criterio para CA-1, CA-2, CA-3, CA-7, CA-9, CA-10 y CA-11.

Verificá:
- Detalle completo del pedido por HTTP.
- Estados, mesa y fecha ISO.
- Parametrización de las consultas SQL.
- Conservación de importes históricos después de modificar los precios del catálogo.
- Recuperación de productos inactivos asociados al pedido.
- Conservación de renglones repetidos.
- Lectura de productos en bloque, sin una consulta por ítem.

Distinguí el precio actual de Producto.precio del subtotal calculado con el precio_unitario persistido y del total guardado en pedidos.

Utilizá productos y pedidos temporales en el entorno PostgreSQL aislado. Garantizá la limpieza y restauración de mocks.

Ejecutá npm test y typecheck. Registrá los RED legítimos y las regresiones que ya pasen.

Marcá 3.3 después de verificar los resultados. No modifiques código productivo, especificaciones ni tests anteriores. No implementes DataLoader ni hagas commits. Detenete antes de 3.4.

[Contenido omitido por extensión]
✅ **3.3 completada y marcada (6/13).** Detenido antes de 3.4.
Los cinco RED corresponden a funcionalidades pendientes de 3.4.
- **Node:** 194/199 aprobadas.
- **Vitest:** 300/300 aprobadas.
- **Typecheck:** aprobado.
## User

Continuá exclusivamente con la tarea 3.4 de consulta-pedido mediante openspec-apply-change.

Completá Query.pedido conforme a CA-1, CA-2, CA-3, CA-7, CA-9, CA-10 y CA-11.

- Mapear ID, estado, mesa, fecha ISO, cliente, total e ítems.
- Reutilizar obtenerConItems y los adaptadores existentes.
- Recuperar productos mediante una única consulta parametrizada por lote, incluyendo inactivos.
- Conservar el orden y los renglones repetidos.
- Usar Producto.precio para el precio actual del catálogo.
- Calcular cada subtotal con precio_unitario persistido por cantidad.
- Leer pedidos.total directamente, sin recalcularlo desde precios actuales.

Preservá la privacidad por roles, los errores sanitizados y el contrato REST. No expongas el historial de mesa ni introduzcas consultas por ítem.

Ejecutá npm test, test:seguridad y typecheck en el entorno PostgreSQL aislado.

Confirmá los cinco RED en GREEN y la ausencia de regresiones. Marcá 3.4 únicamente si todo pasa.

No modifiques especificaciones ni tests anteriores. No implementes DataLoader ni gestion-pedidos. Sin commits. Detenete antes de 4.1.

[Contenido omitido por extensión]
✅ **3.4 completada y marcada (7/13).** Detenido antes de 4.1.
Los cinco RED pasaron a GREEN (CA-1, CA-7, CA-9, CA-10 y CA-11). CA-2 y CA-3 siguen pasando.
| Node | 199/199 |
| Vitest | 300/300 |
| Seguridad | 156/156 |
| Typecheck | ✅ |
## User

Continuá exclusivamente con la tarea 4.1 de consulta-pedido mediante openspec-apply-change.

Agregá los tests de CA-15, CA-16 y CA-17 según la especificación aprobada.

Verificá:
- Mesa.pedidos sin sesión: UNAUTHENTICATED.
- Mesa.pedidos con CLIENTE: FORBIDDEN.
- Propagación del error hasta mesa y conservación de campos hermanos.
- Ausencia de llamadas al listado sin autorización.
- BARISTA, MOZO y ADMIN: delegación de mesa y argumentos al listado compartido mediante un doble de prueba, utilizando dos mesas.
- Uso de fragmentos y controles reales de autorización.

No sustituyas el resolver real por uno ficticio. Si todavía no existe un punto de inyección adecuado para probar la delegación, informá el bloqueo antes de modificar código productivo.

Ejecutá npm test y typecheck en el entorno PostgreSQL aislado. Conservá las regresiones y registrá los RED legítimos.

Marcá 4.1 únicamente si se cumplen sus condiciones. No implementes gestion-pedidos, no modifiques especificaciones ni tests anteriores y no hagas commits. Detenete antes de 4.2.

[Contenido omitido por extensión]
| CA-17 · Personal autorizado | 🔴 Historial vacío en los seis escenarios |
**Bloqueo:** `Mesa.pedidos` todavía carece de un punto de inyección para el listado compartido. Queda pendiente comprobar la delegación mediante un doble.
- Node: 201/202 aprobadas.
- Vitest: 300/300 aprobadas.
- Typecheck: aprobado.
## User

Revisá conjuntamente los artefactos aprobados de consulta-pedido y gestion-pedidos.

El test HTTP actual de CA-17 corresponde a la integración real de 4.3, mientras que 4.1 exige comprobar delegación mediante un doble.

Conservá íntegramente el test existente y su evidencia RED.

Proponé:
- Un contrato tipado común para el listado compartido por Query.pedidos y Mesa.pedidos.
- Un adaptador reutilizable de Pedido.
- Un mecanismo de inyección que permita probar el resolver real mediante un doble, sin introducir servicios ficticios en producción.
- Una estrategia de ramas y commits para adelantar el listado real de gestion-pedidos, completar consulta-pedido y continuar después con las transiciones de estado.

Respetá las especificaciones aprobadas, la decisión 50 y los límites de ambos changes.

No modifiques archivos ni hagas commits. Presentá una propuesta concisa para mi aprobación.

[Contenido omitido por extensión]
**El CA-17 HTTP existente corresponde a 4.3.** Propongo conservarlo íntegramente, junto con su evidencia RED de 201/202 pruebas Node aprobadas.
Propongo una fábrica de resolvers con dependencias explícitas.
| Orden | Rama | Alcance |
| 1 | `feat/consulta-pedido-impl` | Preservar el RED HTTP existente en un commit identificado como integración pendiente de 4.3. |
| 2 | `feat/gestion-pedidos-listado` | Partir del último GREEN `7f910e9`. Acordar contratos, extraer adaptador y desarrollar autorización y listado real de gestión, grupos 1–3. |
| 3 | `feat/consulta-pedido-impl` | Incorporar el listado y completar 4.1–4.2 con el doble. |
| 4 | `feat/consulta-pedido-impl` | Reejecutar el CA-17 HTTP existente, completar 4.3–4.4 y cerrar el grupo 5. |
**Recomiendo aprobar esta estrategia y comenzar por preservar el RED existente y preparar `gestion-pedidos` 1.1.**
## User

Apruebo la estrategia de integración propuesta.

Estamos en feat/gestion-pedidos-listado, creada desde el último GREEN de consulta-pedido.

Ejecutá exclusivamente la tarea 1.1 de gestion-pedidos.

Confirmá el contrato compartido del listado, el adaptador reutilizable de Pedido, la estrategia de inyección de dependencias y la compatibilidad con consulta-pedido.

Verificá la línea de base en Docker respetando la decisión 56.

No implementes código productivo, no adelantes tareas, no modifiques especificaciones y no realices commits.

Marcá 1.1 únicamente si se cumplen sus requisitos. Presentá un informe breve y detenete para mi revisión.

[Contenido omitido por extensión]
## User

Ejecutá exclusivamente la tarea 2.1 de gestion-pedidos siguiendo el flujo SDD → TDD y los artefactos aprobados.

Implementá los tests correspondientes a CA-1, CA-2, CA-3 y CA-4, verificando los permisos de Query.pedidos y Mesa.pedidos, incluidos alias, fragmentos y ausencia de delegación cuando no existe autorización.

Utilizá dobles tipados exclusivamente en pruebas. No introduzcas servicios ficticios en producción.

Ejecutá npm test en Docker respetando la decisión 56. Identificá los RED legítimos y las regresiones que ya pasan, sin provocar fallos artificiales.

Si necesitás modificar código productivo para habilitar la inyección, detenete y solicitá mi aprobación.

No modifiques especificaciones ni tests anteriores. No avances con 2.2 ni realices commits.

Presentá un informe conciso y detenete para mi revisión.

[Contenido omitido por extensión]
## User

Autorizo exclusivamente el refactor mínimo necesario para habilitar la inyección de dependencias acordada en 1.1.

Condiciones:
- Utilizar fábricas de resolvers y dependencias tipadas.
- Mantener el comportamiento productivo actual y los controles de autorización existentes.
- Utilizar dobles únicamente en los tests.
- No introducir servicios ficticios ni resultados simulados en producción.
- No implementar el listado real ni adelantar la lógica de autorización y delegación pendiente de 2.2.
- No modificar especificaciones ni tests anteriores.

Completá los tests de 2.1 para CA-1 a CA-4 y ejecutá npm test en Docker respetando la decisión 56.

Identificá los RED legítimos y las regresiones que ya pasan. No fuerces fallos artificiales.

Si no es posible separar el refactor de la implementación de 2.2, detenete y explicá el motivo.

No realices commits ni avances con 2.2. Presentá un informe conciso y detenete para mi revisión.

[Contenido omitido por extensión]
Implementé el refactor mínimo con fábricas de resolvers y dependencias tipadas, manteniendo el comportamiento productivo actual.
| CA-3 · Personal autorizado | 🔴 Falta delegación |
| CA-4 · Listas vacías | 🔴 Falta delegación |
- **Node:** 199/203 aprobadas, cuatro RED legítimos.
- **Vitest:** 300/300 aprobadas.
- **Typecheck:** aprobado.
## User

Ejecutá exclusivamente la tarea 2.2 de gestion-pedidos.

- Integrá requerirRol antes de delegar en Query.pedidos y Mesa.pedidos.
- Permití únicamente BARISTA, MOZO y ADMIN.
- Verificá que las solicitudes no autorizadas nunca invoquen el listado.
- Obtené la mesa exclusivamente del objeto padre en Mesa.pedidos.
- Conservá la protección de Pedido.cliente.
- Implementá la delegación tipada necesaria para pasar CA-1 a CA-4.
- Reutilizá el adaptador de Pedido evitando duplicar el mapeo existente.
- No implementes todavía el listado SQL real.
- No simules resultados en producción cuando falte la dependencia.

La dependencia opcional deberá quedar como una solución transitoria hasta conectar el servicio real.

Ejecutá npm test, test:seguridad y typecheck en Docker respetando la decisión 56.

No modifiques tests anteriores ni especificaciones. Marcá 2.2 únicamente si todas las verificaciones pasan.

No realices commits ni avances con 3.1. Presentá un informe conciso y detenete para mi revisión.

[Contenido omitido por extensión]
✅ **2.2 completada y marcada (3/18).** Detenido antes de 3.1.
- Autorización previa mediante `requerirRol` en ambos resolvers.
- Cero llamadas al listado para visitantes y CLIENTE.
- Delegación exclusiva para BARISTA, MOZO y ADMIN.
| Node | 203/203 |
| Vitest | 300/300 |
| Seguridad | 156/156 |
## User

Ejecutá exclusivamente la tarea 3.1 de gestion-pedidos siguiendo SDD → TDD.

Implementá los tests correspondientes a CA-5 a CA-9 conforme a la especificación aprobada.

Verificá filtros opcionales y nulos, límites de mesa, estados, combinación de filtros, orden numérico descendente y correspondencia entre el listado raíz y el anidado.

Utilizá PostgreSQL aislado conforme a la decisión 56 y fixtures con limpieza garantizada.

Respetá la decisión 50: no incorpores ASC ni modifiques el schema GraphQL.

Ejecutá npm test y typecheck. Identificá los RED legítimos y las regresiones que ya pasan, sin forzar fallos artificiales.

No implementes código productivo, no modifiques tests anteriores ni especificaciones, y no adelantes 3.2.

Marcá 3.1 únicamente si cumple sus requisitos. No realices commits. Presentá un informe conciso y detenete para mi revisión.

[Contenido omitido por extensión]
| CA-5 · Filtros opcionales y nulos | 🔴 RED |
| CA-6 · Mesas válidas | 🔴 RED |
| CA-7 · Mesas inválidas | 🔴 RED |
| CA-8 · Cinco estados | 🔴 RED |
| CA-9 · Filtros combinados y orden DESC | 🔴 RED |

CA-7 detectó tres delegaciones indebidas. Los demás fallan porque el listado real todavía no está configurado.
## User

Ejecutá exclusivamente la tarea 3.2 de gestion-pedidos.

Implementá los tests correspondientes a CA-10, CA-11, CA-12, CA-13, CA-14 y CA-27 conforme a la especificación aprobada.

Verificá:
- Más de 100 coincidencias aisladas.
- Límites predeterminados, nulos, válidos e inválidos.
- Orden numérico DESC antes del límite.
- SQL parametrizado y lecturas por lote.
- Importes históricos y productos inactivos.
- Error sanitizado ante estados persistidos desconocidos.
- Contrato previo de GET y PATCH REST.

Respetá las decisiones 49, 50 y 56. Ejecutá las variantes GraphQL por separado mediante selecciones mínimas para no exceder el costo permitido.

Conservá los cinco RED legítimos de 3.1 e identificá los nuevos fallos esperados y las regresiones que ya pasan.

Ejecutá npm test y typecheck en Docker.

No implementes código productivo, no modifiques tests anteriores ni especificaciones, y no incorpores DataLoader ni ASC.

Marcá 3.2 únicamente si cumple sus requisitos. Sin commits ni adelantar 3.3. Presentá un informe conciso y detenete para mi revisión.

[Contenido omitido por extensión]
✅ **3.2 completada y marcada (5/18).** Detenido antes de 3.3.
Se conservaron los cinco RED de 3.1. CA-12 detectó seis delegaciones indebidas.
- **Node:** 205/214 aprobadas, nueve RED legítimos.
- **Vitest:** 300/300 aprobadas.
- **Typecheck:** aprobado.
## User

Antes de confirmar 3.2, revisá un posible problema del fixture de tests/gestion-pedidos-limites.test.ts.

El mock de pool.query utiliza conexion.query.bind(conexion) antes de instalar el espía sobre Client.prototype.query en CA-13. Esto podría impedir que el espía intercepte las consultas.

Verificá experimentalmente si ocurre. Si se confirma, corregí únicamente el mecanismo de redirección del fixture para que utilice dinámicamente conexion.query y permita observar las consultas reales.

Comprobá que el espía detecte una consulta de control y que esta no contamine las mediciones del criterio.

Conservá todas las aserciones, escenarios y criterios de aceptación.

Repetí npm test y typecheck en Docker. Confirmá los nueve RED legítimos y la ausencia de regresiones.

No modifiques código productivo, especificaciones ni otros archivos. No avances con 3.3 ni realices commits.

Presentá un informe breve y detenete.

[Contenido omitido por extensión]
Confirmé el problema. PostgreSQL devolvió la misma fila en ambos casos, pero el espía registró cero consultas con `bind` y una con la redirección dinámica, incluido el parámetro `2001`. El control se ejecutó en un proceso separado de CA-13.
- **RED legítimos:** los mismos nueve, CA-5 a CA-13.
Solo modifiqué la redirección del fixture en `tests/gestion-pedidos-limites.test.ts`. Todas las aserciones permanecen intactas.
## User

Ejecutá exclusivamente la tarea 3.3 de gestion-pedidos.

Implementá el listado real compartido para CA-5 a CA-12 conforme al diseño aprobado.

- Normalizá y validá argumentos mediante Zod.
- Validá mesa de 1 a 20 y límite de 1 a 100 antes de delegar.
- Aplicá límite 50 ante omisión o null.
- Reutilizá el mapeo bidireccional de estados.
- Combiná filtros mediante SQL parametrizado.
- Ordená numéricamente por ID DESC antes de aplicar el límite.
- Conectá el servicio real compartido, conservando la autorización previa.
- Repetí CA-3 y CA-4 con el servicio real.
- Conservá el contrato REST y la privacidad.

Respetá las decisiones 49, 50 y 56. No introduzcas ASC, DataLoader, transiciones de estado ni cambios en el schema.

Ejecutá npm test, test:seguridad y typecheck en Docker.

Los ocho criterios CA-5 a CA-12 deben pasar. CA-13 puede permanecer en RED si depende exclusivamente de la implementación pendiente de 3.4.

No modifiques tests anteriores ni especificaciones sin mi autorización.

Marcá 3.3 únicamente si cumple sus requisitos. No avances con 3.4 ni realices commits.

Presentá un informe conciso y detenete para mi revisión.

[Contenido omitido por extensión]
✅ **3.3 completada y marcada (6/18).** Detenido antes de 3.4.
Los ocho criterios CA-5 a CA-12 pasaron a GREEN.
| Node | 213/214 |
**Único RED pendiente:** CA-13, por la lectura de ítems en lote correspondiente a 3.4. Sin regresiones detectadas.
## User

Ejecutá únicamente 3.4 de gestion-pedidos.

Resolver CA-13 mediante carga parametrizada por lote de ítems y productos, reutilizando la lógica de obtenerDetalle y pedidoAGraphQL sin duplicarla.

Restaurá el contrato compartido PedidoConDetalle[].
Conservá productos inactivos, renglones repetidos, orden e importes históricos.

Verificá CA-13, CA-14 y CA-27, privacidad y compatibilidad REST.

Ejecutá npm test, test:seguridad y typecheck en Docker respetando la decisión 56.

No modifiques tests ni especificaciones. Sin DataLoader, ASC, transiciones ni commits.

Marcá 3.4 solo si todo pasa.
Informe máximo de 150 palabras. Detenete para revisión.

[Contenido omitido por extensión]
✅ **3.4 completada y marcada (7/18).**
- **Node:** 214/214
- **Vitest:** 300/300
- CA-13, CA-14 y CA-27: aprobados. Privacidad y contrato REST verificados.
## User

Estamos en feat/consulta-pedido-impl con un merge en curso desde feat/gestion-pedidos-listado.

Resolvé exclusivamente el conflicto de package.json.

Conservá todos los tests de ambas ramas, incluidos consulta-pedido-mesa.test.ts y los tres archivos de gestion-pedidos.

Verificá que approved-node-selections.json, fusionado automáticamente, conserve todas las selecciones correspondientes.

Ejecutá npm test, test:seguridad y typecheck en Docker respetando la decisión 56.

Comprobá especialmente si CA-17 de consulta-pedido ahora pasa gracias al listado compartido.

No modifiques código productivo, tests existentes ni especificaciones. No marques nuevas tareas, no hagas commits ni push.

Presentá un informe conciso y detenete para revisión.

[Contenido omitido por extensión]
Resolví el único conflicto, en `package.json`. `npm test` conserva los 21 archivos funcionales de ambas ramas, incluidos `consulta-pedido-mesa.test.ts` y los tres de `gestion-pedidos`. Verifiqué que `approved-node-selections.json` coincide con las selecciones fusionadas.
**CA-17 de consulta-pedido pasó con el listado compartido.** BARISTA, MOZO y ADMIN recibieron solo el último pedido listo de cada mesa.
| `npm test` | 217/217 Node y 300/300 Vitest |
| `test:seguridad` | 156/156 |
## User

Ejecutá exclusivamente la tarea 4.1 de consulta-pedido.

El listado compartido y origin/dev ya están integrados.

Completá la cobertura mediante dobles tipados de CA-15, CA-16 y CA-17, reutilizando los tests existentes y verificando permisos, delegación, mesa, estado y límite.

Preservá el RED histórico de CA-17. No provoques RED artificiales.

Eliminá las líneas en blanco sobrantes al EOF de los tres tests de gestion-pedidos.

Ejecutá npm test, test:seguridad y typecheck en Docker respetando la decisión 56.

Marcá 4.1 únicamente si cumple sus requisitos. No modifiques código productivo ni especificaciones. Sin commits ni adelantar 4.2.

Informe conciso y detenido para revisión.

[Contenido omitido por extensión]
**4.1 completada y marcada (8/13).** CA-15 y CA-16 confirman con dobles tipados que las solicitudes rechazadas no invocan el listado. CA-17 verifica la delegación de mesa, estado y límite para BARISTA, MOZO y ADMIN en dos mesas.
El caso HTTP con el listado real sigue pasando. El RED histórico se conserva en `8c8f085`. Eliminé las líneas en blanco sobrantes al final de los tres tests de `gestion-pedidos`.

En Docker, con PostgreSQL aislado según la decisión 56, pasaron **218/218 pruebas Node, 300/300 Vitest, 160/160 de seguridad** y `typecheck`.
## User

Ejecutá exclusivamente la tarea 4.2 de consulta-pedido.

Verificá que Mesa.pedidos aplique requerirRol antes de delegar, conserve los campos hermanos y permita acceder al listado únicamente a BARISTA, MOZO y ADMIN.

Comprobá CA-15, CA-16 y CA-17 mediante los dobles existentes.

Si la implementación actual cumple todos los requisitos, no modifiques código productivo ni tests.

Ejecutá npm test en Docker respetando la decisión 56.

Marcá 4.2 únicamente si todas las comprobaciones pasan.

Sin modificaciones de especificaciones, commits ni avances en 4.3. Informe conciso y detenido para revisión.

[Contenido omitido por extensión]
**4.2 verificada y marcada (9/13).** `Mesa.pedidos` aplica `requerirRol` antes de delegar. Los dobles confirmaron que solo BARISTA, MOZO y ADMIN acceden al listado. Ante un rechazo, `mesa` queda en `null`, se conservan `id` y `estado`, y el listado recibe cero llamadas.
## User

Ejecutá exclusivamente 4.3 de consulta-pedido.

Verificá CA-17 por HTTP con el listado real compartido, las dos mesas y los tres roles autorizados.

Contrastá el resultado con el RED histórico del commit 8c8f085.

Ejecutá npm test en Docker respetando la decisión 56.

Si todo pasa, marcá 4.3. No fuerces RED artificiales ni modifiques código productivo, tests o especificaciones.

Sin commits ni adelantar 4.4. Informe conciso.

[Contenido omitido por extensión]
**4.3 verificada y marcada (10/13).** CA-17 pasó por HTTP con el listado compartido real. BARISTA, MOZO y ADMIN recibieron el último pedido listo de cada una de las dos mesas. En la copia aislada de `8c8f085`, las seis combinaciones devolvieron el historial vacío y reprodujeron el RED histórico.
`npm test` en Docker, con PostgreSQL aislado según la decisión 56, aprobó **218/218 pruebas Node y 300/300 Vitest**.
## User

Ejecutá exclusivamente 4.4 de consulta-pedido.

Confirmá la conexión al listado real compartido sin duplicar lógica.

Verificá CA-17 con ambas mesas y los tres roles autorizados, y CA-15 y CA-16 sin consultas adicionales.

Ejecutá npm test en Docker respetando la decisión 56.

Si todo pasa, marcá 4.4 sin modificar código, tests ni especificaciones.

Sin commits ni avances en 5.1. Informe conciso.

[Contenido omitido por extensión]
**4.4 verificada y marcada (11/13).** `Mesa.pedidos` y `Query.pedidos` delegan al mismo servicio `listarPedidos`, sin duplicar la lógica.
`npm test` en Docker con PostgreSQL aislado, conforme a la decisión 56, aprobó **218/218 pruebas Node y 300/300 Vitest**.
## User

Ejecutá exclusivamente 5.1 de consulta-pedido.

Verificá los 18 criterios de aceptación conforme a la especificación aprobada, incluyendo consulta pública, importes históricos, productos inactivos, privacidad, listado anidado y compatibilidad REST.

Ejecutá npm test y typecheck en Docker respetando la decisión 56.

Confirmá la cobertura de CA-1 a CA-18 y que no existan regresiones.

Marcá 5.1 únicamente si cumple todos sus requisitos.

No modifiques código, tests ni especificaciones. Sin commits ni avances en 5.2. Informe conciso.

[Contenido omitido por extensión]
**5.1 verificada y marcada (12/13).** Pasaron los 18 criterios, CA-1 a CA-18, incluidos la consulta pública, los importes históricos, los productos inactivos, la privacidad, el listado anidado y la compatibilidad REST.

En Docker, con PostgreSQL aislado conforme a la decisión 56, `npm test` aprobó **218/218 pruebas Node y 300/300 Vitest**, sin regresiones detectadas. `typecheck` también pasó.
## User

Ejecutá exclusivamente 5.2 de consulta-pedido.

Verificá los controles de seguridad, autorización por rol, privacidad, SQL parametrizado y sanitización de errores.

Ejecutá test:seguridad, check:security y las demás verificaciones exigidas por la tarea en Docker, respetando la decisión 56.

Validá consulta-pedido mediante OpenSpec strict y confirmá los requisitos de cierre.

Marcá 5.2 únicamente si todas las comprobaciones pasan.

No modifiques código, tests ni especificaciones. No archives, no hagas commits ni push.

Presentá un resumen breve de los resultados finales.

[Contenido omitido por extensión]
**5.2 verificada y marcada.** OpenSpec strict aprobó `consulta-pedido` y confirmó **13/13 tareas completas**.
- `test:seguridad` aprobó **160/160**, frente a 156/156 al inicio.
- `check:security` cerró con **✔ 37/37 controles críticos**. Quedan tres recomendaciones no bloqueantes, igual que al inicio.
- `npm test` aprobó **218/218 en Node y 300/300 en Vitest**. `typecheck` también pasó.

Confirmé la validación de entradas, el SQL parametrizado, la autorización por rol, la privacidad en GraphQL y la sanitización de errores. La exposición de datos del cliente por REST sigue documentada como riesgo pendiente en VUL-28.