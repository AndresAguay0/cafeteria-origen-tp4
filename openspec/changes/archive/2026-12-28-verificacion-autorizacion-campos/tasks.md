## 1. Adecuación SDD y referencia

La especificación funcional y la excepción de verde inicial cuentan con aprobación grupal. La adecuación SDD de C, preparada sobre `afd784d60f51ace06fcbb4b4503f36c11a081022`, fue aprobada por el grupo e integrada por el PR #216 (spec `c295d2e`). La implementación comenzó el 23/12/2026 en `dev`, con el árbol limpio y HEAD y `origin/dev` en `d7598366e589f832652639ee17d0c4f8d9712db8`. La acreditación documentada en `docs/base-testing.md` corresponde al recorrido de E.

### Estado de la adaptación de C al 23/12/2026

- **Implementado y revisado estáticamente**. Los puntos 2.1 a 2.7 y 3.1 a 3.3 tienen código para diez escenarios. Para 3.4 y 3.5 se implementaron los controles de drenaje, propiedad, limpieza y comunicación de fallos. La comprobación operativa de esas garantías sigue pendiente. Se mantienen las casillas abiertas según `openspec/config.yaml` hasta poder realizar las verificaciones requeridas.
- **Pendiente con E**. Para 1.1, 1.2, 3.5 y 4.1 a 4.3 falta revisar juntos los accesos, el límite de trabajo GraphQL y el inventario, integrar la selección, acreditar el perfil y coordinar la autorización. Se obtuvo el inventario del código para entregar a E. El PR #214 no activa estos casos.
- **Pendiente de ejecución**. Toda la sección 5. No hay resultado inicial, comprobación de residuos ni acreditación operativa de C.

### Estado operativo al 26/12/2026

E acreditó en `a9d6c5b` (PR #260) la composición y ejecución reservada de falla 30, incluida la observación de Apollo que había impedido acreditar el cierre en `138ad83` (PR #259). Se aprobaron 10/10 escenarios de CA-24 a CA-29, con 12 registros de resultado incluidos los padres CA-26 y CA-29. El cierre fue confirmado dentro de la batería, con seis reservas liberadas, salida general 0, registro persistente vacío y ausencia informada de residuos de los pilotos. Las retenciones de los intentos anteriores fueron incidencias operativas. El verde acreditado es el observado por E. [Registro documental de E](../../../../docs/base-testing.md#acreditación-operativa-de-seguridad-del-26122026)

La evidencia integrada por el PR #261 identifica `a9d6c5b` como la revisión ejecutada y se incorporó al informe sobre la base histórica `a5657a0` (PR #262). Para la base de cierre `1411fb6` se informó typecheck aprobado y checklist con 37/37 controles críticos, tres recomendaciones pendientes y salida 0. Quedan pendientes las baterías integrales finales y el cotejo de propiedad, limpieza y preservación de recursos ajenos por caso, incluidas las vías de fallo o respuesta parcial. La aprobación grupal de la adecuación SDD de falla 30 y el acuerdo metodológico de verde inicial constan en los antecedentes de este cambio, incluida la integración del PR #216. [Consolidación de C](../../../../SEGURIDAD-GRAPHQL.md#65-consolidación-documental-de-c-sobre-1411fb6)

- [x] 1.1 Obtener y registrar la aprobación grupal de la adecuación SDD antes de implementar. Revisar con E la compatibilidad de los consumidores de CA-24 a CA-29 y el reparto de responsabilidades.
- [x] 1.2 Registrar HEAD y estado Git al iniciar la implementación. Revisar estáticamente las dependencias de la selección, las fases de acceso y las precondiciones de recursos con E. Dejar la verificación operativa de destino, identidad, privilegios y esquema para la entrada autorizada.

## 2. Registro y tests de CA-24 a CA-29

Implementar esta sección y sus auxiliares sin ejecutar pruebas persistentes. La selección reservada de `tests/seguridad-graphql.test.ts` conserva el recorrido HTTP con la aplicación real.

- [x] 2.1 Registrar exclusivamente el bloque de falla 30 y sus hooks en la ruta reservada. Separar los hooks raíz, imports con efectos, esquemas de prueba y delegaciones históricas según el diseño. Diferir la carga hasta completar la admisión y la instalación de guardas.
- [x] 2.2 CA-24 verificar creación anónima, persistencia real del nombre, cliente nulo y ausencia del nombre y de errores en la respuesta.
- [x] 2.3 CA-25 verificar lo mismo con CLIENTE mediante alias y fragmento.
- [x] 2.4 CA-26 comprobar el nombre exacto en subtests secuenciales independientes de MOZO, BARISTA y ADMIN.
- [x] 2.5 CA-27 comparar el error público UNAUTHENTICATED exacto, mesa nula, campos públicos conservados y ausencia de historial y detalles internos.
- [x] 2.6 CA-28 comprobar el mismo alcance con CLIENTE y FORBIDDEN exacto mediante fragmento y alias.
- [x] 2.7 CA-29 comprobar número y lista conforme al SDL sin fijar contenido en subtests secuenciales independientes de MOZO, BARISTA y ADMIN.

## 3. Consumidores compartidos y recursos de CA-24 a CA-29

- [x] 3.1 Preparar un UUID v4 y un registro de recursos y cierre por escenario efectivo y rol antes de toda operación creadora. Insertar sin sobrescribir un producto válido y propio por el acceso de preparación. Capturar el alta confirmada y registrar los intentos que puedan requerir conciliación.
- [x] 3.2 Usar `conUsuarioExclusivo(rol, caso, { uuid })` para los roles autenticados, el almacén de sesiones real y un agente propio por caso en el transporte privado compartido. Comprobar por `yo` id, usuario y rol para los autenticados y `null` para el visitante sin cookie.
- [x] 3.3 Capturar el id de pedido antes de las aserciones, verificar propiedad y leer la persistencia por los accesos previstos. Contemplar datos parciales y respuesta perdida, con conciliación de recursos inequívocamente propios únicamente cuando se confirme el drenaje y la reserva permita las consultas.
- [x] 3.4 Vincular el cierre HTTP y la limpieza dependiente al ciclo de la fixture y aplicar las interfaces de drenaje a los casos anónimos. Al confirmar el fin de solicitudes y trabajo del servidor, borrar pedidos propios y comprobar la cascada de ítems antes de retirar el producto. Verificar el retiro de sesiones y usuario por la fixture. Comprobar ausencia de residuos propios y preservación de recursos ajenos.
- [x] 3.5 Conservar errores originales y de limpieza o cierre. Comunicar pérdida de reserva, propiedad dudosa, incertidumbre o residuos al cierre compartido, preservando los recursos dudosos y respetando la retención de la barrera. Confirmar con E el límite de trabajo GraphQL y la composición de los puertos para el cierre.

## 4. Inventario y autorización operativa

- [x] 4.1 Obtener y entregar a E el inventario efectivo para la revisión integrada, con archivos, grafo, bloques, hooks, títulos, jerarquía, roles y subcasos de Node. Cotejar los diez escenarios y los doce registros de admisión, incluidos los padres CA-26 y CA-29.
- [x] 4.2 Confirmar con E que la selección exacta quedó integrada y explícitamente autorizada para su revisión y perfil existente acreditado, con el grafo exclusivo, las capacidades y los recursos requeridos. El avance de runners y la acreditación del recorrido de E conservan su alcance propio.
- [x] 4.3 Coordinar la ventana con E y el equipo. Confirmar custodia, destino privado de testing según la decisión 56, esquema disponible y entrada supervisada. Delegar las comprobaciones operativas del destino, identidad y privilegios a las guardas existentes. Mantener bloqueada la ejecución mientras falte una precondición.

## 5. Primera ejecución, verificación final y evidencia

- [x] 5.1 Ejecutar los diez escenarios por primera vez únicamente mediante la entrada integrada y autorizada para la ventana coordinada. Registrar los resultados reales por CA y rol, la observación de los padres, el código de salida y el estado de limpieza y cierre.
- [x] 5.2 Clasificar los resultados inesperados según su causa y analizar cualquier incumplimiento real con el grupo antes de corregir. Si todos pasan, registrar el verde inicial real conforme a la excepción aprobada y el commit de regresión posterior a la spec. Conservar las aserciones y controles, sin fases artificiales ni commits vacíos.
- [x] 5.3 Verificar propiedad, ausencia de residuos propios, conservación de recursos ajenos y cierre positivo, incluso en los caminos de aserción fallida o respuesta parcial. Si corresponde repetir en serie, coordinar la autorización y la ventana de la repetición.
- [x] 5.4 Completar las verificaciones integrales de seguridad y funcionales, el checklist de seguridad y el typecheck por las vías integradas y autorizadas que correspondan. Verificar la conservación de los bloques históricos en sus selecciones aprobadas. Los comandos históricos de Docker, el Node directo, CA-5 y los filtros de nombres son insuficientes para habilitar una ejecución persistente.
- [x] 5.5 Registrar revisión, selección, perfil, totales, omisiones, códigos de salida y evidencia saneada de aislamiento y cierre. Revisar el diff y cerrar el cambio con las verificaciones requeridas.

### Revisión de cierre sobre `3579fa1`

Los resultados finales de PR #281 y la distinción entre evidencia histórica, resultados informados y extractos pendientes de verificación constan en el [informe de C](../../../../SEGURIDAD-GRAPHQL.md#66-cierre-documental-de-c-sobre-3579fa1).

| Tarea | Evidencia o condición pendiente |
|---|---|
| 1.1, 1.2 | PR #216, inicio registrado en `d759836` y revisión integrada de accesos y recursos por E en PR #260. |
| 2.1–2.7 | `acc8533` registra de forma diferida la selección y sus casos. La acreditación de `a9d6c5b` confirma los criterios CA-24 a CA-29, con los roles y padres del inventario. |
| 3.1–3.3 | `tests/falla-30.ts` y `tests/falla-30-recursos.ts` registran UUID, fixture, identidad, capturas y conciliación condicionada a propiedad y vigencia. El verde operativo acredita la ejecución de los casos previstos. |
| 3.4 | El ciclo de cada caso ejecuta el drenaje y la limpieza dependiente, y comprueba cierre del listener, ausencia del usuario propio, estado de sesiones y preservación de presencias previas. Los diez casos pasaron en la ejecución acreditada de E con cierre positivo. |
| 3.5 | Evidencia de error y retención pendiente según el cotejo siguiente. |
| 4.1–4.3 | Inventario y ventana acreditados por PR #260 y #261. |
| 5.1, 5.2 | Regresión posterior a la spec en `acc8533`, incidencia de observación en PR #259 y verde en PR #260. |
| 5.3, 5.5 | Condiciones de cierre detalladas abajo. |
| 5.4 | Integrales de PR #281 y validaciones locales informadas para `3579fa1`. |

### Cotejo sobre `9009f1f`

El JSONL de `43b1733` acredita los diez escenarios y los padres CA-26 y CA-29, salida 0 y liberación para el perfil Docker acreditado. [Cotejo de extractos](../../../../SEGURIDAD-GRAPHQL.md#66-cierre-documental-de-c-sobre-3579fa1)

| Pendiente | Evidencia faltante y alcance |
|---|---|
| 3.5 | Las pruebas `participante-falla-30` e `integracion-falla-30` cubren drenaje de Apollo, aserción fallida observada por el participante y retención por cierre incierto. El consumidor implementa agregación de fallos y comprobaciones de vigencia. Falta observar en el consumidor la combinación de fallo original y de cierre o propiedad incierta, con propagación del motivo y conservación del recurso dudoso. Corresponde a C, con el límite de observación y la retención supervisada de E. |
| 5.3 | Los diez verdes exigen cierre positivo y comparación final de sesiones y presencias previas. Falta una comprobación del consumidor con aserción fallida o respuesta parcial que muestre el drenaje y la eliminación de recursos propios o, ante incertidumbre, su preservación y retención, incluyendo el recorrido anidado de CA-29. Corresponde a C. Una repetición operativa requiere una ventana autorizada con E. |
| 5.5 | Revisión, perfil, inventario, totales, salidas y liberación ya cotejados. Falta completar la evidencia específica de 3.5 y 5.3 para cerrar el cambio. |

La prueba de aserción fallida en [participante-falla-30](../../../../tests/vitest/participante-falla-30.vitest.test.ts) inyecta el resultado de Node y sustituye el consumidor. Acredita la propagación del resultado fallido al participante. Su prueba del transporte acredita el drenaje de Apollo y la de cierre incierto, la retención por el participante. El consumidor real conserva errores de escenario y cierre mediante `AggregateError`, y condiciona las bajas a vigencia y propiedad. La conciliación admite falta de ID HTTP si el intento y el único vínculo con el producto propio acreditan el pedido. [Consumidor](../../../../tests/falla-30.ts) · [Conciliación y limpieza](../../../../tests/falla-30-recursos.ts)

Intervención mínima a cargo de C, pendiente de una tarea posterior: probar de forma aislada el consumidor real con puertos controlados. Provocar una aserción fallida tras registrar un pedido propio y una respuesta parcial de la selección anidada de CA-29. Con drenaje confirmado y propiedad inequívoca, comprobar el orden de bajas, ausencia de residuos y preservación de presencias ajenas. En una variante con propiedad dudosa o cierre incierto, comprobar conservación del error original junto al fallo de cierre, propagación del motivo de retención y ausencia de bajas sobre recursos dudosos. Reutilizar las pruebas de E para el transporte y el supervisor. Incorporar el resultado saneado al cierre 5.5.

### Evidencia aislada sobre `1453fec`

La [ejecución focalizada](../../../../tests/vitest/cierre-falla-30-consumidor.vitest.test.ts) dio 2/2 y salida 0. El primer intento que llegó a las aserciones falló por una consulta omitida en el doble SQL. Se corrigió el doble y se registró como incidencia de preparación. [Detalle y alcance](../../../../SEGURIDAD-GRAPHQL.md#68-comprobaciones-aisladas-del-consumidor-de-falla-30)

- **3.5.** La variante de propiedad discordante conserva la aserción original y el error de propiedad saneados, comunica la retención e invalida la vigencia sin bajas. La evidencia previa de E cubre el transporte, el límite de trabajo GraphQL y la composición con el supervisor.
- **5.3.** En la respuesta parcial inesperada de CA-29, las bajas esperan la confirmación de solicitudes y trabajo. Después se comprueba el orden de limpieza, la ausencia de residuos propios, la preservación de recursos ajenos y la propagación de la aserción original. El cierre de transporte y los recursos se observan en memoria. Los cierres operativos anteriores conservan sus revisiones.
- **5.5.** Se conserva el registro integral anterior y se incorpora el resultado aislado de la revisión que agrega las dos pruebas. Queda pendiente ejecutar `npm test` en un entorno autorizado sobre la revisión que las incluye. El verde previo de `43b1733` antecede a `1453fec`. La regla de aplicación de `openspec/config.yaml` exige esa ejecución antes de marcar tareas, por lo que 3.5, 5.3 y 5.5 permanecen abiertas.

### Cierre definitivo sobre la revisión común `c899660`

El PR #286 incorporó las dos pruebas en `1453fec`, documentadas en `37ec14d` e integradas en `1964630`. Git confirmó que esos commits son ancestros de `c899660ed98b2a8bc8607733d8a8178ecdbcdb32`, el HEAD al iniciar el cierre. E ejecutó después `npm test` en esa revisión común. El extracto registra la revisión ejecutada, la salida 0, Node 304/304, Vitest con 130/130 archivos aprobados, las dos pruebas del consumidor aprobadas y el registro de reservas vacío al terminar.

| Tarea | Cotejo final |
|---|---|
| 3.5 | La prueba aislada de propiedad discordante conserva ambos errores saneados en orden, comunica `propiedad-dudosa` al puerto de retención, invalida la vigencia y evita bajas. El límite de trabajo GraphQL y la composición de puertos se respaldan con la acreditación de E y las pruebas del transporte y del supervisor ya cotejadas. `c899660` confirma la aprobación de la nueva prueba dentro de la batería funcional. |
| 5.3 | La respuesta parcial de CA-29 con MOZO conserva la aserción original. Se comprueba que las bajas esperan el fin de solicitudes y del trabajo asociado, que primero se retiran pedido e ítems y después producto, sesión y usuario, y que solo permanecen las filas y la sesión ajenas. Con propiedad dudosa se preservan los recursos. Los dobles permiten observar ambos caminos y complementan la limpieza y el cierre acreditados en `a9d6c5b` y `43b1733`. Las dos variantes figuran aprobadas en `c899660`. |
| 5.5 | Se consolidaron las revisiones, selecciones, perfiles, totales, salidas, cierres y límites de las constancias. El `npm test` acreditado en `c899660` cumple la condición de `openspec/config.yaml` previa al marcado de estas tres tareas. Los resultados anteriores conservan su revisión y alcance. |

Se cotejaron `validacion-integral-c899660.txt` y `SHA256.txt`. El SHA-256 calculado del extracto coincide con el manifiesto: `55d59924d78abb3c883ab35a2a10c2cf71b95b7cee3ceefea5b0e65aa4d61a3e`. La huella del original completo, informada por E y bajo su custodia, es `ce5738a89704c4200cbb224ff1318241c5ed6a502b22d4ba2034763e9264dc9e`. El extracto parcial deja sin consignar el perfil exacto, las omisiones y el total de pruebas individuales de Vitest. [Evidencias y alcances del cierre](../../../../SEGURIDAD-GRAPHQL.md#69-cierre-definitivo-de-falla-30-sobre-c899660)

Estado final: 22/22 tareas. La aprobación SDD, el inventario, la ejecución reservada y las verificaciones integrales tienen las constancias citadas. El cierre aplica el delta aprobado de `autorizacion` con CA-24 a CA-29 y conserva sus criterios de consulta.
