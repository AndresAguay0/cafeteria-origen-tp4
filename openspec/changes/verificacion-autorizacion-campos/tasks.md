## 1. Adecuación SDD y referencia

La especificación funcional y la excepción de verde inicial cuentan con aprobación grupal. La adecuación SDD de C, preparada sobre `afd784d60f51ace06fcbb4b4503f36c11a081022`, fue aprobada por el grupo e integrada por el PR #216 (spec `c295d2e`). La implementación comenzó el 23/12/2026 en `dev`, con el árbol limpio y HEAD y `origin/dev` en `d7598366e589f832652639ee17d0c4f8d9712db8`. La acreditación documentada en `docs/base-testing.md` corresponde al recorrido de E.

### Estado de la adaptación de C al 23/12/2026

- **Implementado y revisado estáticamente**. Los puntos 2.1 a 2.7 y 3.1 a 3.3 tienen código para diez escenarios. Para 3.4 y 3.5 se implementaron los controles de drenaje, propiedad, limpieza y comunicación de fallos. La comprobación operativa de esas garantías sigue pendiente. Se mantienen las casillas abiertas según `openspec/config.yaml` hasta poder realizar las verificaciones requeridas.
- **Pendiente con E**. Para 1.1, 1.2, 3.5 y 4.1 a 4.3 falta revisar juntos los accesos, el límite de trabajo GraphQL y el inventario, integrar la selección, acreditar el perfil y coordinar la autorización. Se obtuvo el inventario del código para entregar a E. El PR #214 no activa estos casos.
- **Pendiente de ejecución**. Toda la sección 5. No hay resultado inicial, comprobación de residuos ni acreditación operativa de C.

### Estado operativo al 26/12/2026

E acreditó en `a9d6c5b` (PR #260) la composición y ejecución reservada de falla 30, incluida la observación de Apollo que había impedido acreditar el cierre en `138ad83` (PR #259). Se aprobaron 10/10 escenarios de CA-24 a CA-29, con 12 registros de resultado incluidos los padres CA-26 y CA-29. El cierre fue confirmado dentro de la batería, con seis reservas liberadas, salida general 0, registro persistente vacío y ausencia informada de residuos de los pilotos. Las retenciones de los intentos anteriores fueron incidencias operativas. El verde acreditado es el observado por E. [Registro documental de E](../../../docs/base-testing.md#acreditación-operativa-de-seguridad-del-26122026)

La evidencia integrada por el PR #261 identifica `a9d6c5b` como la revisión ejecutada y se incorporó al informe sobre la base histórica `a5657a0` (PR #262). Para la base de cierre `1411fb6` se informó typecheck aprobado y checklist con 37/37 controles críticos, tres recomendaciones pendientes y salida 0. Quedan pendientes las baterías integrales finales y el cotejo de propiedad, limpieza y preservación de recursos ajenos por caso, incluidas las vías de fallo o respuesta parcial. La aprobación grupal de la adecuación SDD de falla 30 y el acuerdo metodológico de verde inicial constan en los antecedentes de este cambio, incluida la integración del PR #216. [Consolidación de C](../../../SEGURIDAD-GRAPHQL.md#65-consolidación-documental-de-c-sobre-1411fb6)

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
- [ ] 3.5 Conservar errores originales y de limpieza o cierre. Comunicar pérdida de reserva, propiedad dudosa, incertidumbre o residuos al cierre compartido, preservando los recursos dudosos y respetando la retención de la barrera. Confirmar con E el límite de trabajo GraphQL y la composición de los puertos para el cierre.

## 4. Inventario y autorización operativa

- [x] 4.1 Obtener y entregar a E el inventario efectivo para la revisión integrada, con archivos, grafo, bloques, hooks, títulos, jerarquía, roles y subcasos de Node. Cotejar los diez escenarios y los doce registros de admisión, incluidos los padres CA-26 y CA-29.
- [x] 4.2 Confirmar con E que la selección exacta quedó integrada y explícitamente autorizada para su revisión y perfil existente acreditado, con el grafo exclusivo, las capacidades y los recursos requeridos. El avance de runners y la acreditación del recorrido de E conservan su alcance propio.
- [x] 4.3 Coordinar la ventana con E y el equipo. Confirmar custodia, destino privado de testing según la decisión 56, esquema disponible y entrada supervisada. Delegar las comprobaciones operativas del destino, identidad y privilegios a las guardas existentes. Mantener bloqueada la ejecución mientras falte una precondición.

## 5. Primera ejecución, verificación final y evidencia

- [x] 5.1 Ejecutar los diez escenarios por primera vez únicamente mediante la entrada integrada y autorizada para la ventana coordinada. Registrar los resultados reales por CA y rol, la observación de los padres, el código de salida y el estado de limpieza y cierre.
- [x] 5.2 Clasificar los resultados inesperados según su causa y analizar cualquier incumplimiento real con el grupo antes de corregir. Si todos pasan, registrar el verde inicial real conforme a la excepción aprobada y el commit de regresión posterior a la spec. Conservar las aserciones y controles, sin fases artificiales ni commits vacíos.
- [ ] 5.3 Verificar propiedad, ausencia de residuos propios, conservación de recursos ajenos y cierre positivo, incluso en los caminos de aserción fallida o respuesta parcial. Si corresponde repetir en serie, coordinar la autorización y la ventana de la repetición.
- [x] 5.4 Completar las verificaciones integrales de seguridad y funcionales, el checklist de seguridad y el typecheck por las vías integradas y autorizadas que correspondan. Verificar la conservación de los bloques históricos en sus selecciones aprobadas. Los comandos históricos de Docker, el Node directo, CA-5 y los filtros de nombres son insuficientes para habilitar una ejecución persistente.
- [ ] 5.5 Registrar revisión, selección, perfil, totales, omisiones, códigos de salida y evidencia saneada de aislamiento y cierre. Revisar el diff y cerrar el cambio con las verificaciones requeridas.

### Revisión de cierre sobre `3579fa1`

Los resultados finales de PR #281 y la distinción entre evidencia histórica, resultados informados y extractos pendientes de verificación constan en el [informe de C](../../../SEGURIDAD-GRAPHQL.md#66-cierre-documental-de-c-sobre-3579fa1).

| Tarea | Evidencia o condición pendiente |
|---|---|
| 1.1, 1.2 | PR #216, inicio registrado en `d759836` y revisión integrada de accesos y recursos por E en PR #260. |
| 2.1–2.7 | `acc8533` registra de forma diferida la selección y sus casos. La acreditación de `a9d6c5b` confirma los criterios CA-24 a CA-29, con los roles y padres del inventario. |
| 3.1–3.3 | `tests/falla-30.ts` y `tests/falla-30-recursos.ts` registran UUID, fixture, identidad, capturas y conciliación condicionada a propiedad y vigencia. El verde operativo acredita la ejecución de los casos previstos. |
| 3.4 | El ciclo de cada caso ejecuta el drenaje y la limpieza dependiente, y comprueba cierre del listener, ausencia del usuario propio, estado de sesiones y preservación de presencias previas. Los diez casos pasaron en la ejecución acreditada de E con cierre positivo. |
| 3.5 | Pendiente observar conjuntamente la propagación del error original y del cierre, la retención y el trato de recursos dudosos ante desconexión, pérdida de reserva o respuesta parcial, incluidos transacción y loader de CA-29. |
| 4.1–4.3 | Inventario de `scripts/testing/registro-falla-30.ts`, despacho integrado y ventana reservada acreditada por E en PR #260 y #261. |
| 5.1, 5.2 | `acc8533` es posterior a la spec. PR #259 y #260 documentan la incidencia de observación y el verde de 10 escenarios, con 12 registros y cierre confirmado. El acuerdo de verde inicial consta en PR #216. |
| 5.3 | Pendiente evidencia por caso de drenaje, propiedad, limpieza y preservación ajena cuando falla una aserción o se recibe una respuesta parcial. |
| 5.4 | Integrales informadas para PR #281 y validaciones locales informadas para `3579fa1`. El runner y el inventario cotejados conservan el complemento ya acreditado. |
| 5.5 | Pendiente cotejar con los extractos la revisión, el perfil, los resultados por caso, las omisiones y el cierre, y completar 3.5 y 5.3. |
