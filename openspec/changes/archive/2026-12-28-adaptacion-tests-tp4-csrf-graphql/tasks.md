## 1. Adecuación SDD y aprobación

### Estado operativo al 26/12/2026

El PR #225 integró los consumidores de C en `8574fde`. El PR #256 integró el despacho de las selecciones TP4. E acreditó su composición y ejecución reservada en `a9d6c5b` (PR #260), con 12/12 casos aprobados en las cinco selecciones y sus cinco reservas liberadas. E confirmó que CA-69 HTTP se acredita dentro del resultado de CA-71, sin un caso reservado adicional. La batería completa informó seis reservas liberadas, cierre confirmado, salida 0, registro persistente vacío, ausencia de residuos de pilotos y 20 archivos históricos aprobados. [Acreditación de E](../../../../docs/base-testing.md#acreditación-operativa-de-seguridad-del-26122026) y [atribución de CA-69](../2026-12-29-integracion-runners-reserva/tasks.md)

La composición, la observación y el cierre operativo están acreditados para esa revisión y perfil. El PR #261 integró la evidencia y la base histórica `a5657a0` (PR #262) añadió la integración reservada de la migración funcional TP4. C comunicó la aprobación grupal del PR #225 fuera de GitHub y el acuerdo de verde inicial para los casos correspondientes. En la base de cierre `1411fb6` se informaron typecheck y checklist aprobados, este último con 37/37 controles críticos, tres recomendaciones pendientes y salida 0. Quedan pendientes el cotejo completo de aislamiento y limpieza por caso y las baterías integrales finales. [Consolidación de C](../../../../SEGURIDAD-GRAPHQL.md#65-consolidación-documental-de-c-sobre-1411fb6)

- [x] 1.1 Obtener revisión de B y E y aprobación grupal de la adecuación SDD antes de implementar. Confirmar la conservación de los deltas de CA-66 a CA-76 y cookies CA-1 a CA-3, además de CA-4 a CA-9 históricos.
- [x] 1.2 Confirmar con E las interfaces entregadas, los límites de la acreditación de E y los accesos y puertos requeridos. Registrar los bloqueos específicos de perfil, custodia, inventario, provisión de productos, precarga de dobles y observación del trabajo de servidor.
- [x] 1.3 Confirmar con B el campo `Query.csrfToken`, sus tipos y loaders y las rutas transitorias aplicables. Registrar el alcance aprobado de la excepción de verde inicial y la secuencia de commits aplicable. Si falta aprobación para un caso, mantener pendiente su aplicación.

## 2. Preparación de tests y consumidores de C

Preparar pruebas con CA-N en el título. Las tareas de esta etapa excluyen la ejecución persistente. Los cambios de auxiliares bajo prueba siguen la secuencia de la sección 5.

- [x] 2.1 Preparar pruebas de registro para CA-66, CA-67, CA-70 a CA-76 y cookies CA-1 a CA-3 y para CA-69 HTTP si corresponde. Comprobar carga exclusiva, ausencia de hooks históricos y separación de los casos con dobles.
- [x] 2.2 Separar las rutas reservada e histórica según el diseño, con registro e imports diferidos, sin el grafo de efectos de `tests/helpers.ts` en el recorrido reservado. Mantener los hooks de CA-4 a CA-9 históricos y la cobertura de los demás bloques TP4.
- [x] 2.3 Preparar CA-66 y CA-67 en HTTP real con sesiones propias, presente, ausente y destruida, y comprobación de cancelación. Preparar CA-68 y CA-69 de dobles con todos los fallos, los cuatro verbos y sus invariantes. Confirmar el consumidor real de CA-69 y su registro con E.
- [x] 2.4 Preparar CA-70 con observación de envío directo y respuestas reales para login REST, pedidos anónimos y GraphQL JSON de sesión. Usar recursos propios en cada flujo persistente.
- [x] 2.5 Preparar CA-71 y CA-72 con logout BARISTA y comparación de escritura ADMIN, conservando respuestas exactas, cuerpo y efectos.
- [x] 2.6 Preparar CA-73 y CA-74 con árbol propio, inventario y comparación de escrituras y bytes. Preparar CA-75 y CA-76 con HTTP real y doble de ejecución aislado y calibrado antes de la carga pertinente.
- [x] 2.7 Preparar cookies CA-1 a CA-3 con HTTP real, mapa efectivo y cabeceras exactas, y cotejar los contratos históricos CA-4 a CA-9.
- [x] 2.8 Integrar por selección los consumidores del proveedor, la fixture con UUID, los puertos HTTP y las rutinas de registro, persistencia, conciliación y limpieza por propiedad previstas. Usar accesos aprobados y comprobar fin de solicitudes y de trabajo antes de cualquier baja dependiente.

## 3. Integración del inventario con E

- [x] 3.1 Extraer del código efectivo el inventario por selección, incluidos archivos, módulos, bloques, capacidades, títulos, padres, subcasos, roles y hooks. Entregarlo a E junto con propósitos, necesidades de preparación y observación de resultados. Conciliar CA-69 aplicable y la separación de las comprobaciones de solo dobles.
- [x] 3.2 Confirmar con E la integración de ese inventario para la revisión exacta, la prueba de rechazo antes de la carga ante cualquier diferencia y la conservación de las delegaciones históricas sin omisiones ni duplicados. Cotejar los puertos compuestos para cada selección con el diseño.

## 4. Acreditación y autorización

- [x] 4.1 Confirmar con E el perfil concreto, la identidad y los privilegios comprobables, esquema, destino privado, custodia y registro. Cuando corresponda al perfil local autorizado, exigir las condiciones de constancia y evidencia del host del PR #217, dentro de su alcance.
- [x] 4.2 Obtener de E la autorización explícita para la selección, la revisión y la ventana coordinada. Confirmar recursos, grafo y guardas. CA-5 por sí solo es insuficiente. Mantener bloqueada cualquier ejecución persistente hasta satisfacer estas precondiciones.

## 5. Ejecución y resultados observados

- [x] 5.1 Ejecutar por las vías autorizadas los CA de cada selección y las comprobaciones aisladas. Registrar evidencia por CA y variante, estado de Node, revisión, perfil, códigos de salida y estado de cierre. Clasificar rojo contractual, verde inicial o ejecución inválida según la evidencia.
- [x] 5.2 Formalizar el commit de pruebas correspondiente conforme a los resultados observados y la excepción grupal aplicable. Preservar las aserciones y evitar fallos artificiales y commits vacíos. Si un fallo real exige cambiar producción o el contrato, consultar el alcance con B y el grupo.
- [x] 5.3 Para CA-66 a CA-70 y los consumidores de CA-71 a CA-76 y cookies CA-1 a CA-3, implementar el lector y el transporte tras la etapa de pruebas que corresponda. Retirar sondeos y usar cabecera exclusiva en escrituras autenticadas, manteniendo flujos directos, negativos deliberados y contratos previos.
- [x] 5.4 Revalidar el verde selectivo y los consumidores indirectos, el tipado y la limpieza. Guardar el commit funcional separado cuando corresponda y un refactor solo si se requiere.

## 6. Aislamiento, cierre y coordinación

- [x] 6.1 Verificar aislamiento de los recorridos con dobles y exclusión real de hooks históricos. En los recorridos reservados, verificar propiedad, ausencia de residuos propios, preservación de recursos ajenos y cierre positivo por E. Registrar fallos y retenciones con evidencia saneada.
- [x] 6.2 Con E y por las entradas integradas y autorizadas, verificar las baterías funcional y de seguridad y el checklist de seguridad. Registrar `npm test`, `npm run test:seguridad` y `npm run check:security` con sus resultados reales y el cierre, y revisar validación, permisos y errores.
- [x] 6.3 Coordinar con B y D la verificación de CA-30 y CA-31 de la migración. Repetir el inventario de consumidores y entregar evidencia antes del retiro. Confirmar en el cambio de migración su CA-32 y que CA-24 a CA-31 siguen verdes.
  - CA-31 quedó acreditado inicialmente en `2e48096`. El PR #280 integró el retiro del GET en `1411fb6`, con árbol equivalente a `a9c8ecb`, revisión del GREEN informado de CA-32 y de las regresiones CA-24 a CA-31, incluida la selección CA-30 de 36/36 y CA-31 con reserva liberada. [Evidencia de migración](../2026-12-28-migracion-csrf-token-graphql/tasks.md#evidencia-de-cierre)
- [x] 6.4 Registrar la evidencia de revisión, selección, perfil, resultados, limpieza y cierre. Validar estrictamente, verificar la consolidación de `imagenes-ruta` y la secuencia de archivo con `sesion`. Marcar tareas solo con evidencia y archivar cuando corresponda.

### Observaciones históricas de implementación de C

- El transporte de pruebas quedó separado de `helpers.ts` en `tests/transporte-csrf-tp4.ts`. Los dobles de `tests/transporte-csrf-tp4.test.ts` preparan las comprobaciones de lectura y cancelación, respuestas inesperadas, cuatro verbos y envíos directos. El recorrido aislado se registra en Node y su grafo de ejecución alcanza solo módulos nativos y el transporte.
- Los consumidores históricos eligen el modo de escritura. El login REST y los pedidos anónimos se envían directamente. La batería histórica usa la lectura GraphQL en los casos que antes sondeaban REST o HTML. Cookies CA-1 y CA-2 verifican el contrato GraphQL y CA-3 a CA-9 conservan sus casos y hooks históricos. El logout histórico comprueba el éxito efectivo, el vencimiento de `sid`, la baja en memoria y la reutilización de la sid anterior. Estas adaptaciones históricas siguen sujetas al registro histórico.
- El flujo protegido del logout funcional utiliza un cliente sin jar y una única sid explícita por recorrido. El login general usa el jar de Supertest, y POST y PATCH anónimos salen por un cliente sin jar. Los dobles adicionales verifican la reacción a `Set-Cookie` durante la lectura, el login repetido y fallido, la separación anónima y el vencimiento de la cookie tras logout.
- `tests/registro-tp4-reservado.ts` define doce casos directos en cinco selecciones independientes. `registroNodeTp4Reservado` entrega archivo, bloque, títulos, números e identidades lógicas para `observarRegistroSeguridad`. Los dos archivos de entrada registran la suite reservada desde el archivo acreditado y antes de evaluar app, db, helpers o hooks históricos. Sus cuerpos de pruebas históricas conservan los escenarios y aserciones.
- CA-66, CA-67 y cookies CA-1 a CA-3 emplean el mapa efectivo, el transporte de E y agentes sin jar, sin fixture persistente ni SQL propio. CA-67 mantiene las variantes ausente y destruida. CA-70 conserva los dos recorridos BARISTA independientes y el alta y PATCH anónimos. CA-72 conserva el rechazo y el alta ADMIN, la continuidad de sesión y el cotejo de persistencia y propiedad con producto exclusivo.
- CA-71 mantiene un único logout REST por el auxiliar protegido. Antes de verificar la invalidación, espera la traza de la lectura GraphQL y el POST, con la misma sid, origen, token exclusivo en cabecera y cuerpo vacío. E confirmó la atribución del resultado HTTP de CA-69 a CA-71 en la ejecución reservada de `a9d6c5b`. Los cuatro verbos y la cancelación se mantienen en dobles aislados.
- CA-73 y CA-74 usan fixtures ADMIN propias y observan cada POST mediante `observarIntentoImagenTp4` hasta confirmar el fin del handler y del trabajo registrado. CA-73 coteja ambas variantes por separado. CA-74 coteja respuesta, URL, identidad, confinamiento y bytes. La restauración acreditada queda a cargo del ciclo compartido de E después del drenaje.
- CA-75 y CA-76 usan la instancia de `crearDobleConexionTp4` que C entrega a `cargarDobleConexionTp4`. Calibran y reinician los contadores por criterio. El doble registra el trabajo en la ventana del handler, omite procesos reales y exige cero llamadas en cada rechazo. Para imágenes y conexión, `confirmarFinCasosAdmin` comprueba cierres de listener, fixtures terminadas y ausencia de trabajo pendiente antes de que E cierre el recurso de la selección.
- E debe conectar `prepararRegistroTp4Reservado` a la admisión y su ciclo. Una instancia por selección provee `abrirCasoHttp`, `conRegistro` y, para administración, `cargarDobleConexionTp4`. En imágenes y administración ofrece `confirmarFinCasosAdmin` sobre el mismo alcance. Quedan a cargo de E el grafo efectivo, mapa real, escucha privada, acreditación del árbol, observación del fin efectivo del handler por ruta y denegación de SQL donde no corresponde. Sesión y pedidos necesitan además las fachadas reservadas de producto y pedido por propósito. El recorrido Docker controlado de E para login conserva su alcance.
- Las tres huellas de falla 30 coinciden con el grafo de E y sus fuentes se conservan intactas. El recorrido de C drena solicitudes y trabajo antes de las bajas, verifica el cierre del listener y retiene la barrera ante incertidumbre. Queda por observar la transacción GraphQL y, en CA-29, el loader, incluidos los caminos con desconexión y la propagación del cierre supervisado. La CLI y el despacho de E quedan fuera de esta implementación.
- Se comprobaron las tres pruebas aisladas tras revisar sus imports efectivos y las cargas diferidas que no invocan. No se ejecutaron selecciones persistentes. La evidencia aislada no acredita ningún criterio operativo y las tareas permanecen abiertas.

Validación local sobre `da68d16` con los cambios de C en el árbol de trabajo. Node 26.12.0, npm 11.20.0, TypeScript 5.9.3, tsx 4.23.15 y OpenSpec 2.4.1.

- `git diff --check` y `openspec.cmd validate adaptacion-tests-tp4-csrf-graphql --strict` finalizaron con código 0.
- `npm.cmd run typecheck` devolvió código 2 desde antes de los cambios por falta de `@playwright/test` y sus tipos en las entradas E2E. El chequeo acotado con la API de TypeScript y las opciones del proyecto cubrió nueve entradas y sus dependencias, con código 0 y cero diagnósticos.
- `node --import tsx --test --test-isolation=none --test-reporter=tap tests/transporte-csrf-tp4.test.ts tests/cierre-tp4-reservado.test.ts tests/evidencia-tp4-reservada.test.ts` devolvió código 7 en el arranque de tsx por `uv_os_get_passwd ENOMEM`. Se cargaron los mismos tres archivos con `node -` y un cargador CommonJS en memoria basado en `typescript.transpileModule`. El runner nativo informó 39 aprobadas, cero fallos y código 0.

### Revisión de cierre sobre `3579fa1`

Los resultados finales de PR #281 y la distinción entre evidencia histórica, resultados informados y extractos pendientes de verificación constan en el [informe de C](../../../../SEGURIDAD-GRAPHQL.md#66-cierre-documental-de-c-sobre-3579fa1).

| Tarea | Evidencia o condición pendiente |
|---|---|
| 1.1–1.3 | PR #151 (contratos), #219 (reserva), #225 (consumidores y acuerdo comunicado por C) y #160 (campo GraphQL y fase transitoria). PR #256 y #260 resuelven las precondiciones de composición y perfil integradas. |
| 2.1–2.8 | `ba02347` y `1aee053`, registro de doce casos, consumidores HTTP, transporte y suite de dobles. Las 39 comprobaciones aisladas y la acreditación de `a9d6c5b` cubren sus respectivos alcances. CA-69 HTTP está incluido en CA-71. |
| 3.1, 3.2 | Inventario `tests/registro-tp4-reservado.ts`, PR #256, acreditación de PR #260 y pruebas aisladas de rechazo de grafo o inventario antes de carga descritas en `integracion-runners-reserva`. |
| 4.1, 4.2 | Admisión operativa, ejecución y cierre del perfil y las cinco selecciones acreditados en `a9d6c5b`. |
| 5.1–5.3 | PR #225 registra casos y dobles, PR #260 acredita 12/12 y cierres, y `1aee053` integra el lector y transporte GraphQL. Los antecedentes registran los resultados aislados y las incidencias de reserva. |
| 5.4, 6.1–6.4 | Estado actualizado en el cotejo siguiente. |

### Cotejo sobre `9009f1f`

El [cotejo de extractos](../../../../SEGURIDAD-GRAPHQL.md#66-cierre-documental-de-c-sobre-3579fa1) confirma el verde selectivo, CA-69 dentro de CA-71 y el cierre de las cinco reservas. El funcional integral y el typecheck local documentado completan la revalidación de 5.4, con el cambio funcional separado en `1aee053`.

Para 6.1, el verde reservado se contrastó con los controles ejecutados: en CA-70 y CA-72, `PedidoTp4Reservado.limpiar` verifica propiedad, baja de pedido e ítems, ausencia de producto y equivalencia del estado previo. Sesión, autenticación y cookies verifican la identidad y la preservación de entradas ajenas, con baja de usuario y sesiones donde hay fixture. En CA-73 y CA-74, el confinamiento exige identidad de las altas, retiro tras el drenaje y vuelta al inventario inicial, incluidos destinos externos vigilados. En CA-75 y CA-76, el doble calibrado registra trabajo y exige cero llamadas en los rechazos. Los recorridos aislados y las pruebas de integración TP4 cubren exclusión de hooks, conservación de errores, pérdida de socket y retención de imágenes ante cierre incierto. Las retenciones operativas anteriores tienen su propia [constancia de E](../../../../docs/base-testing.md#acreditación-operativa-de-seguridad-del-26122026).

C confirmó que coordinó con D el alcance de CA-30 antes de intervenir en las pruebas del panel y que compartió con B y D la comprobación de los consumidores migrados antes del retiro del GET. La confirmación proviene de comunicaciones externas a GitHub. Con la acreditación de CA-30 y CA-31 y la regresión CA-24 a CA-32 del PR #280 ya referenciadas, esto completa 6.3.

### Cierre de 6.4 sobre `c461512`

El cotejo de `9009f1f` documenta la revisión de los extractos y los controles de drenaje, limpieza por propiedad y preservación de recursos ajenos descritos arriba. La constancia de E del PR #282 acredita la ejecución integral en `43b1733` (PR #281), con el perfil `docker-desktop-wsl2-default` y modo `test`. El funcional aprobó 304/304 pruebas Node y 2172/2172 Vitest. Seguridad aprobó los 12/12 casos de las cinco selecciones TP4, con CA-69 HTTP dentro de CA-71. Ambas baterías terminaron con salida 0 y registros vacíos. Seguridad liberó seis reservas y confirmó el cierre del complemento histórico de 20 archivos. La acreditación anterior de `a9d6c5b` (PR #260), las comprobaciones aisladas y el checklist de 37/37 controles críticos informado sobre `3579fa1` conservan sus alcances y revisiones.

El PR #287, integrado en `c461512`, completó 1.0, 3.4 y 4.4 de `imagenes-ruta` y consolidó sus dos requisitos con CA-1 a CA-12. CA-73 y CA-74 agregan el cotejo de escrituras y confinamiento sobre la misma ruta, con los controles de sesión, rol, origen y token. La base `sesion` ya estaba consolidada por el PR #58 (`c018a35`). El orden es consolidar esas bases, archivar adaptación TP4 y dejar el delta de migración para el cierre de `migracion-csrf-token-graphql`. Los requisitos y números de criterio de su delta de `sesion` son distintos de los de adaptación TP4.

El cotejo con los deltas aprobados en el PR #151 confirma que se pueden incorporar íntegramente CA-66 a CA-76 en sus cuatro capacidades. En `sesion-cookies`, el requisito modificado sustituye CA-1 a CA-3, conserva íntegro CA-3 y elimina las referencias al GET de CSRF de CA-1 y CA-2. Los otros dos requisitos y CA-4 a CA-9 se preservan íntegros.
