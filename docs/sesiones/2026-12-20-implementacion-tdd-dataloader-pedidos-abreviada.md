# Transcripción abreviada — Implementación TDD de dataloader-pedidos

Fuente: 2026-12-20-implementacion-tdd-dataloader-pedidos.md.

Los fragmentos de diálogo se conservaron literalmente y en orden cronológico. Se incluyen los prompts y aprobaciones manuales, evidencia RED/GREEN y resultados de las verificaciones. Se omitieron bloques Activity y Reasoning, código completo, trazas, salidas repetitivas, rutas locales y detalles de infraestructura que no agregan evidencia.

---
[Contenido omitido por extensión]

## User

Continuamos como integrante A del TP final GraphQL.

Rama feat/dataloader-pedidos-impl desde dev 18fc708.

Leer AGENTS.md, decisiones.md, openspec/config.yaml y los artefactos aprobados de dataloader-pedidos.

Autorizo exclusivamente 1.1 RED para CA-1 y CA-2.

- Verificar identidad de cargadores por solicitud.
- Probar cargas repetidas antes y después del despacho.
- Comprobar aislamiento entre dos solicitudes con igual sesión y datos modificados.
- Medir lecturas efectivas mediante dobles tipados.
- Reutilizar infraestructura y servicios existentes.
- Registrar RED legítimos o regresiones en verde.
- Si falta un punto de inyección, consultar antes de modificar código productivo.
- Si dataloader no está instalado, no incorporarlo todavía.
- Sincronizar las selecciones de pruebas si corresponde.

Ejecutar npm test y typecheck con PostgreSQL aislado conforme a decisión 56. Conservar los logs fuera del repositorio.

No avanzar a 1.2, no modificar especificaciones ni pruebas anteriores.
Sin commits ni push.
Marcar 1.1 únicamente si cumple sus requisitos.

Informar resultados y detenerse.


[Contenido omitido por extensión]

## Assistant

Las pruebas nuevas quedaron en Vitest, que las incluye automáticamente en `npm test`. Voy a ejecutar la suite y `typecheck` con una instancia PostgreSQL efímera, un usuario dedicado y una red sin puertos publicados.


[Contenido omitido por extensión]

## Assistant

Marqué **1.1 RED** para CA-1 y CA-2. OpenSpec registra **1/15 tareas completadas** y la rama sigue en `18fc708`. El diff contiene la suite nueva y la casilla de 1.1.

| Criterio | RED esperado | Regresión en verde |
|---|---|---|
| CA-1 | La prueba de cargas repetidas antes y después del despacho falla porque `crearContexto` aún no expone cargadores. | El listado devuelve el producto compartido por dos pedidos con una sola lectura. |
| CA-2 | La prueba de identidad y caché entre solicitudes con el mismo `sid` falla en la misma comprobación del contexto. | La segunda solicitud HTTP vuelve a leer el producto y devuelve el nombre actualizado. |

La suite usa un doble tipado de lectura y un contrato de prueba para los tres cargadores en `Contexto.loaders`. Vitest la descubre automáticamente.



## User

Apruebo 1.1 RED. Autorizo únicamente 1.2 GREEN y la incorporación de dataloader como dependencia de producción.

- Actualizar package.json y package-lock.json.
- Crear la fábrica tipada de los tres cargadores en src/graphql/loaders.ts según el diseño aprobado.
- Instanciar los cargadores por solicitud en crearContexto.
- Reutilizar las lecturas existentes.
- No compartir instancias ni cachés globales o por sesión.
- Confirmar CA-1 y CA-2 y conservar las regresiones.

Reconstruir app y ejecutar npm test, typecheck y codegen:check con PostgreSQL aislado según decisión 56.

No adelantar la integración de relaciones, agrupación de mesas ni invalidación de caché de los siguientes grupos.
No modificar las aserciones anteriores.
Marcar únicamente 1.2 si todo pasa.
Sin commits ni push.

Informar resultados y detenerse.


[Contenido omitido por extensión]

## Assistant

CA-1 y CA-2 ya pasan en la prueba focalizada. La suite completa encontró dos problemas de compatibilidad de tipos: un límite normalizado seguía siendo nullable y los dobles previos de contexto no incluían `loaders`. También revisaré el fixture de Codegen, que copia solo algunos archivos de contexto, para conservar sus comprobaciones sin alterar las aserciones.


[Contenido omitido por extensión]

## Assistant

**1.2 GREEN completada** y marcada. OpenSpec registra **2/15 tareas completadas**. CA-1 y CA-2 pasan con cargadores tipados y cachés creadas por solicitud; las solicitudes con la misma sesión no comparten instancias.

Agregué `dataloader@^2.2.3` como dependencia de producción y conecté los cargadores de ítems, productos históricos y pedidos por mesa a los servicios existentes. También adapté los constructores de contextos de prueba y el fixture aislado de Codegen, sin cambiar aserciones anteriores.

En la imagen reconstruida, con PostgreSQL de testing y un usuario dedicado verificados según la decisión 56, pasaron **`npm test` (298 Node y 28 archivos Vitest), `typecheck` y `codegen:check`**. Los logs quedaron fuera del repositorio. Las tareas siguientes siguen pendientes, y no hice commits ni push.



## User

Apruebo 1.2 GREEN. Autorizo exclusivamente 2.1 RED para CA-3, CA-4 y CA-5.

Probar conforme a la especificación:
- Carga agrupada de ítems y productos con filas desordenadas, claves repetidas y huecos.
- Cantidad de lecturas y parámetros SQL.
- Conservación de cantidades, precios históricos y subtotales.
- Productos inactivos disponibles en pedidos, pero no en el catálogo público.
- Mesa derivada del padre sin SQL adicional y retiro con mesa null.
- Reutilización de datos ya disponibles en el padre.

Usar la suite Vitest existente y los servicios reales con dobles de lectura cuando corresponda.

Registrar RED legítimos y regresiones en verde.
Ejecutar npm test y typecheck en Docker aislado según decisión 56.

No modificar código productivo ni aserciones anteriores.
No avanzar a 2.2.
Marcar únicamente 2.1 si cumple los requisitos.
Sin commits ni push. Informar resultados y detenerse.


[Contenido omitido por extensión]

## Assistant

**2.1 RED completada y marcada.** OpenSpec registra **3/15 tareas completadas**. El diff se limita a cuatro pruebas nuevas y la casilla de 2.1.

- **CA-3, RED esperado.** Se conservan el orden, el hueco y la repetición, pero el cargador hace tres lecturas de ítems para `[9, 4, 7, 9]`. Se esperaba una sola consulta con los tres IDs ligados.
- **CA-4, RED esperado y regresión en verde.** El cargador histórico hace dos lecturas para `[8, 3, 8]`. La consulta HTTP reutiliza los datos del padre sin releerlos, conserva cantidades, subtotales históricos y total persistido, y excluye del catálogo público el producto inactivo que sí aparece en el pedido.
- **CA-5, verde.** La mesa textual `"12"` se devuelve como `12` y el retiro como `null`, sin SQL adicional ni llamadas a los cargadores.



## User

Apruebo 2.1 RED. Implementá únicamente 2.2 GREEN de dataloader-pedidos.

- Reutilizá y centralizá las lecturas por lote existentes de ítems y productos, sin duplicar lógica.
- Ejecutá una consulta parametrizada por lote, no una por clave.
- Reconstruí los resultados respetando el orden de las claves, las repeticiones y los pedidos sin ítems.
- Conservá los importes históricos, los productos inactivos en pedidos y el filtro de activos del catálogo público.
- Aprovechá los datos disponibles del padre y mantené la derivación de mesa sin SQL adicional.
- Preservá los contratos REST, las transacciones y las regresiones de creación y consulta.
- No cambies las pruebas existentes para hacerlas pasar.
- No adelantes las tareas 3.1 ni posteriores.

Ejecutá npm test y typecheck en Docker con PostgreSQL aislado conforme a la decisión 56. Si todo pasa, marcá únicamente 2.2 y detenete para revisión.

Sin commits ni push. Informá resultados de forma concisa.


[Contenido omitido por extensión]

## Assistant

Las ocho pruebas focalizadas pasaron. CA-3 y CA-4 confirman una sola lectura parametrizada por lote y resultados en el orden solicitado. Las regresiones HTTP confirman la reutilización de los datos del padre, los importes históricos y la mesa sin SQL adicional. La suite completa sigue en ejecución.


[Contenido omitido por extensión]

## Assistant

**2.2 GREEN completada y marcada.** OpenSpec registra **4/15 tareas completadas**.

Los cargadores y los servicios comparten las lecturas de ítems y productos, con una consulta parametrizada por lote. Los resultados respetan el orden, las repeticiones y los pedidos sin ítems. CA-3 a CA-5 confirman que se reutilizan los datos del padre, se conservan los importes históricos y los productos inactivos en pedidos, y la mesa se deriva sin SQL adicional.



## User

Apruebo 2.2 GREEN. Ejecutá únicamente la tarea 3.1 RED de dataloader-pedidos, correspondiente a CA-8 a CA-12.

- Respetá AGENTS.md, decisiones.md y los criterios exactos de la especificación aprobada.
- Probá los roles autorizados, insuficientes y visitantes con caché precargada.
- Verificá que los accesos denegados no invoquen los cargadores y que la caché no permita eludir la autorización ni la privacidad de Pedido.cliente.
- Simulá una falla general de lectura y una referencia a un producto inexistente entre dos productos válidos.
- Comprobá la posición del error, los resultados válidos, los códigos, los mensajes saneados y la propagación de null según el SDL.
- Registrá como regresiones verdes los comportamientos que ya estén implementados. No provoques RED artificiales.
- No modifiques código productivo ni aserciones anteriores.

Ejecutá npm test y typecheck en Docker con PostgreSQL aislado conforme a la decisión 56.

Si los resultados corresponden a RED legítimos o regresiones verdes, marcá únicamente 3.1 y detenete para revisión.

No avances a 3.2. Sin commits ni push.


[Contenido omitido por extensión]

## Assistant
**3.1 RED completada y marcada en OpenSpec (5/15).**

## User

Apruebo 3.1 RED. Implementá únicamente 3.2 GREEN de dataloader-pedidos.

- Corregí CA-12 devolviendo un Error individual en la posición de cada producto histórico inexistente, sin rechazar las cargas válidas del mismo lote.
- Ajustá los tipos del cargador si corresponde.
- Conservá el rechazo general del lote ante una falla de lectura.
- Mantené la autorización y validación antes de cada carga, la privacidad de Pedido.cliente y el saneamiento mediante formatError.
- Conservá los códigos, mensajes y propagación de null definidos en la especificación.
- Verificá CA-8 a CA-12 con los resolvers reales.
- No modifiques las aserciones existentes ni el SDL.
- No adelantes las tareas 4.1 ni posteriores.

Ejecutá npm test y typecheck en Docker con PostgreSQL aislado conforme a la decisión 56.

Si todo pasa, marcá únicamente 3.2 y detenete para revisión. Sin commits ni push.


[Contenido omitido por extensión]

## Assistant

Pasaron las 29 pruebas de `dataloader-pedidos`, la suite completa y `typecheck`. CA-12 confirmó que el lote conserva los productos 8 y 5 y devuelve un `Error` en la posición de 3. Voy a marcar únicamente 3.2 y revisar el diff final.


## Assistant

**3.2 GREEN completada y marcada en OpenSpec (6/15).**

En `src/graphql/loaders.ts` se ajustó el tipo de `productoHistorico` y se corrigió CA-12. El lote devuelve `[producto 8, Error, producto 5]` y conserva el rechazo completo ante una falla general de lectura.

CA-8 a CA-12 quedaron en verde con los resolvers reales. Se preservaron autorización, validación, privacidad, saneamiento y propagación de `null`.

**Verificación en Docker con PostgreSQL aislado según decisión 56**

| Control | Resultado |
|---|---|
| `npm test` | ✅ 684/684 |
| Suite DataLoader | ✅ 29/29 |
| `typecheck` | ✅ Aprobado |
| `git diff --check` | ✅ Aprobado |


Sin cambios en pruebas ni SDL. Sin commits ni push. **4.1 pendiente de autorización.**


## User

Apruebo 3.2 GREEN. Ejecutá únicamente 4.1 RED de dataloader-pedidos, correspondiente a CA-6 y CA-7.

- Respetá AGENTS.md, decisiones.md y la especificación y diseño aprobados.
- Probá el cargador de pedidos por mesa con claves repetidas y distintas.
- Verificá que la clave compuesta contemple número de mesa, estado y límite efectivos.
- Comprobá la equivalencia entre argumentos omitidos, nulos y valores predeterminados según la especificación.
- Verificá el agrupamiento de lecturas, los filtros, el límite independiente por mesa, el orden numérico descendente y las listas vacías.
- Probá alias anidados mediante los resolvers reales.
- Comprobá el aislamiento de resultados entre distintas mesas, estados y límites.
- Contabilizá las consultas efectivamente ejecutadas.
- Registrá únicamente RED legítimos y conservá las regresiones verdes.

No modifiques código productivo, especificaciones, SDL ni aserciones anteriores.

Ejecutá npm test y typecheck en Docker con PostgreSQL aislado según la decisión 56.

Si los resultados corresponden a los criterios previstos, marcá únicamente 4.1 y detenete para revisión.

No avances a 4.2. Sin commits ni push.


[Contenido omitido por extensión]

## Assistant

**4.1 RED completada y marcada en OpenSpec (7/15).**

Se agregaron siete pruebas con PostgreSQL real. Cuatro regresiones quedaron verdes y tres RED legítimos.

| Criterio | Esperado | Observado |
|---|---:|---:|
| CA-6 · Lecturas de pedidos del cargador | 1 | 3 |
| CA-6 · Consultas adicionales de `Mesa.pedidos` | 1 | 9 |
| CA-7 · Lecturas de pedidos para cinco alias | 4 | 5 |

Quedaron verdes la equivalencia de claves, la reutilización de caché, los filtros, el aislamiento, los límites independientes, el orden numérico descendente y las listas vacías.

**Verificación en Docker con PostgreSQL aislado según decisión 56**

- `npm test` — 688 aprobadas y 3 RED previstos.
- `typecheck` — aprobado.
- `git diff --check` — aprobado.


Se sincronizaron las selecciones de pruebas de Node. Sin cambios productivos, especificaciones, SDL ni aserciones anteriores.

Sin commits ni push. **4.2 pendiente de autorización.**


## User

Apruebo 4.1 RED. Implementá únicamente 4.2 GREEN de dataloader-pedidos.

- Integrá Mesa.pedidos con el cargador por solicitud, conservando autorización y validación antes de cada carga.
- Reutilizá la clave compuesta normalizada por número de mesa, estado y límite efectivos.
- Extendé el listado compartido para agrupar mesas con igual estado y límite en una consulta parametrizada.
- Aplicá los filtros antes del límite independiente por partición, manteniendo ORDER BY id DESC numérico.
- Reconstruí los resultados por clave, conservando repeticiones, aislamiento y listas vacías.
- Evitá lecturas innecesarias de ítems y productos cuando solo se solicitan identificadores, aprovechando los cargadores y los datos del padre según el diseño aprobado.
- Conservá el listado raíz ASC/DESC, el contrato REST, los importes históricos y las transacciones existentes.
- No dupliques lógica SQL ni introduzcas cachés globales.

Confirmá CA-6 y CA-7 y repetí CA-8 a CA-12.

Los tres RED deben pasar sin modificar sus aserciones:
- Una lectura agrupada de pedidos para mesas distintas.
- Una consulta adicional de Mesa.pedidos para todas las mesas del mismo nivel.
- Cuatro lecturas para los cinco alias con cuatro combinaciones efectivas.

Ejecutá npm test y typecheck en Docker con PostgreSQL aislado conforme a la decisión 56.

Si todo pasa, marcá únicamente 4.2 y detenete para revisión.

No avances a 5.1 ni modifiques las especificaciones o el SDL. Sin commits ni push.


[Contenido omitido por extensión]

## Assistant

Los tres RED pasaron con los conteos previstos. También pasaron las 29 pruebas de DataLoader y las 305 funcionales de Node. La suite completa detectó un fallo en `check:security`. Voy a revisar qué regla se activó y corregir la implementación sin cambiar las pruebas.


[Contenido omitido por extensión]

## Assistant

**4.2 GREEN completada y marcada en OpenSpec (8/15).**

Se integró `Mesa.pedidos` con el cargador por solicitud, agrupando consultas parametrizadas por estado y límite efectivos. Los ítems y productos se cargan únicamente cuando se seleccionan.

Los tres RED quedaron verdes sin modificar sus aserciones.

| Criterio | Antes | Ahora |
|---|---:|---:|
| CA-6 · Lecturas agrupadas de pedidos | 3 | 1 |
| CA-6 · Consultas adicionales de `Mesa.pedidos` | 9 | 1 |
| CA-7 · Lecturas para cinco alias | 5 | 4 |

CA-8 a CA-12 permanecen en verde. Se conservaron autorización, validación, privacidad, importes históricos, orden raíz, REST y transacciones.

**Verificación en Docker con PostgreSQL aislado según decisión 56**

- `npm test` — ✅ 691/691.
- `typecheck` — ✅ aprobado.
- `check:security` — ✅ 37/37.
- `git diff --check` — ✅ aprobado.


Sin cambios en pruebas, especificaciones ni SDL. Sin commits ni push. **5.1 pendiente de autorización.**


## User

Apruebo 4.2 GREEN. Ejecutá únicamente 5.1 RED de dataloader-pedidos, correspondiente a CA-13.

- Respetá AGENTS.md, decisiones.md y la especificación y diseño aprobados.
- Prepará 20 pedidos con datos aislados en PostgreSQL real, incluyendo productos compartidos.
- Ejecutá la operación MedirPedidos exactamente como está definida en el diseño.
- Calibrá el contador SQL para comprobar que detecta las consultas realmente ejecutadas.
- Medí todas las sentencias correspondientes al grafo de pedidos, ítems y productos.
- Registrá las consultas incluidas y excluidas de la medición, justificando las exclusiones según el diseño.
- Verificá la respuesta completa, no solamente el número de consultas.
- Comprobá el máximo de tres sentencias SQL.
- Restaurá la instrumentación y limpiá los datos incluso ante fallos.

Si CA-13 ya pasa con la implementación actual, registralo como regresión verde. No provoques un RED artificial ni relajes el máximo permitido.

Sincronizá las selecciones de pruebas si incorporás una suite Node nueva.

Ejecutá npm test y typecheck en Docker con PostgreSQL aislado según la decisión 56.

No modifiques código productivo, especificaciones, SDL ni aserciones anteriores. Marcá únicamente 5.1 si la verificación es válida y detenete para revisión.

Sin commits ni push. No avances a 5.2.


[Contenido omitido por extensión]

## Assistant

La prueba prepara 20 pedidos con 60 líneas, cuatro productos y cuatro retiros. Incluye un producto inactivo y precios históricos distintos de los actuales. Para calibrar el contador, repite una lectura conocida, verifica que se registren ambas ejecuciones y reinicia el conteo antes de enviar `MedirPedidos`.


## Assistant

CA-13 pasó en la corrida focal con tres sentencias SQL, una para pedidos, una para ítems y una para productos. La respuesta completa coincidió y no hubo exclusiones durante la solicitud. Después de la limpieza, las cuatro tablas recuperaron sus cantidades iniciales. `typecheck` también pasó.


## Assistant

**5.1 RED completada y marcada en OpenSpec (9/15).**

CA-13 quedó registrado como **regresión verde** con la implementación existente.

Se ejecutó `MedirPedidos` exactamente según el diseño, con 20 pedidos, 60 líneas, productos compartidos e inactivos, mesas diversas y retiros. La respuesta completa coincidió con los datos preparados.

| Lectura SQL | Ejecuciones |
|---|---:|
| Cabeceras de pedidos | 1 |
| Ítems agrupados | 1 |
| Productos agrupados | 1 |
| **Total** | **3/3** |

El contador se calibró con dos lecturas idénticas. Preparación, autenticación, calibración y limpieza quedaron fuera de la medición. Ninguna consulta ejecutada durante la solicitud fue excluida.

**Verificación en Docker con PostgreSQL aislado según decisión 56**

- `npm test` — ✅ 692/692.
- `typecheck` — ✅ aprobado.
- Limpieza de datos — ✅ verificada.
- `git diff --check` — ✅ aprobado.


Se sincronizaron las selecciones de Node. Sin cambios productivos, especificaciones, SDL ni aserciones anteriores.

Sin commits ni push. **5.2 pendiente de autorización.**


## User

Apruebo 5.1 como regresión verde. Ejecutá únicamente 5.2 GREEN de dataloader-pedidos.

Repetí CA-13 con PostgreSQL aislado conforme a la decisión 56. Confirmá la respuesta completa de los 20 pedidos y el máximo de tres sentencias SQL, sin lecturas por fila.

Ejecutá npm test y typecheck.

Si todo sigue en verde, no modifiques código productivo ni pruebas: marcá únicamente 5.2 en tasks.md.

Registrá los resultados y detenete para revisión. No avances a 6.1. Sin commits ni push.


[Contenido omitido por extensión]

## Assistant

CA-13 volvió a pasar. La respuesta completa de los 20 pedidos y sus 60 líneas coincidió con los datos preparados. Se ejecutaron tres consultas en total, una por cada conjunto de datos, sin lecturas por fila. También confirmé que la limpieza dejó las cuatro tablas con sus cantidades iniciales.


## Assistant

**5.2 GREEN completada y marcada en OpenSpec (10/15).**

CA-13 confirmó la respuesta completa de los 20 pedidos y sus 60 líneas, sin lecturas por fila.

| Consulta SQL | Ejecuciones |
|---|---:|
| Pedidos | 1 |
| Ítems | 1 |
| Productos | 1 |
| **Total** | **3/3** |

**Verificación en Docker con PostgreSQL aislado según decisión 56**

- `npm test` — ✅ 692/692.
- `typecheck` — ✅ aprobado.
- Limpieza de datos — ✅ verificada.
- `git diff --check` — ✅ aprobado.


Único cambio en `tasks.md`. Sin modificaciones productivas ni de pruebas. Sin commits ni push.

**6.1 pendiente de autorización.**


## User

Apruebo 5.2 GREEN. Ejecutá únicamente 6.1 RED de dataloader-pedidos, correspondiente a CA-14.

- Respetá AGENTS.md, decisiones.md y la especificación y diseño aprobados.
- Precargá listas del cargador pedidosPorMesa con distintos estados y límites.
- Mediante dobles tipados, comprobá la secuencia de confirmación de la transacción, invalidación y recarga.
- Verificá que una transición rechazada o revertida no invalide las claves como si hubiera sido confirmada.
- Ejecutá la operación de integración definida en el diseño, con dos cambios de estado de la misma mesa dentro de una única solicitud GraphQL.
- Compará ambas respuestas anidadas y el estado persistido.
- Detectá resultados obsoletos provenientes de la caché.
- Comprobá que la primera respuesta permanece intacta y que la segunda refleja el estado actualizado.
- Verificá las claves afectadas para los diferentes filtros y límites.

Registrá los RED legítimos y conservá las regresiones verdes. No provoques fallos artificiales.

Sincronizá las selecciones de Node si agregás una suite nueva.

Ejecutá npm test y typecheck en Docker con PostgreSQL aislado conforme a la decisión 56.

No modifiques código productivo, especificaciones, SDL ni aserciones anteriores. Marcá únicamente 6.1 si las verificaciones son válidas y detenete para revisión.

Sin commits ni push. No avances a 6.2.


[Contenido omitido por extensión]

## Assistant

La primera corrida confirmó que PostgreSQL guardó ambos cambios y la primera respuesta quedó intacta. Tras el segundo `COMMIT` no hubo recargas y las listas siguieron mostrando el segundo pedido como pendiente. Los casos de rechazo y reversión pasaron. Corregí un error de tipado del espía SQL y voy a repetir los controles.


[Contenido omitido por extensión]

## Assistant

**6.1 RED completada y marcada en OpenSpec (11/15).**

CA-14 dejó dos RED legítimos y dos regresiones verdes.

| Verificación | Resultado |
|---|---|
| Invalidación tras confirmar | 🔴 0 de 9 claves afectadas recargadas. |
| Dos mutaciones en una solicitud | 🔴 Segunda respuesta con listas obsoletas. |
| Transición rechazada | 🟢 Caché conservada. |
| Transacción revertida | 🟢 Caché conservada. |

PostgreSQL confirmó ambas escrituras y la primera respuesta permaneció intacta. Tras el segundo `COMMIT` se ejecutaron **cero recargas**.

**Verificación en Docker con PostgreSQL aislado según decisión 56**

- `npm test` — 694 aprobadas y 2 RED previstos.
- `typecheck` — ✅ aprobado.
- Limpieza de datos y `git diff --check` — ✅ aprobados.


Selecciones de Node sincronizadas. Sin cambios productivos, especificaciones, SDL ni aserciones anteriores. Sin commits ni push.

**6.2 pendiente de autorización.**


## User

Apruebo 6.1 RED. Implementá únicamente 6.2 GREEN de dataloader-pedidos para CA-14.

- Invalidá las claves afectadas de pedidosPorMesa exclusivamente en el contexto de la solicitud actual.
- Invalidá todas las variantes de límite correspondientes a la mesa afectada, tanto sin filtro de estado como con el estado anterior y el nuevo.
- Conservá las claves de otras mesas y estados no afectados. No utilices clearAll indiscriminadamente.
- Obtené el estado anterior de la fila leída bajo bloqueo en la transacción existente. No agregues una consulta separada para conocerlo.
- Ejecutá la invalidación únicamente después de que COMMIT haya finalizado correctamente y antes de resolver los campos anidados.
- No invalides ante una transición rechazada, una falla de escritura o un rollback.
- Conservá intactos los resultados previamente resueltos y garantizá la recarga de las listas afectadas.
- Mantené autorización, validación, bloqueo de fila, atomicidad, importes históricos, aislamiento por solicitud y contratos REST y GraphQL.

Confirmá CA-14 con ambas suites existentes:
- Recarga de las nueve claves afectadas.
- Segunda respuesta actualizada en una operación con dos mutaciones.
- Primera respuesta intacta.
- Caché conservada ante rechazos y rollback.

Repetí también CA-6, CA-7, CA-13 y las regresiones de gestión de pedidos.

No modifiques las aserciones existentes, especificaciones ni SDL.

Ejecutá npm test y typecheck en Docker con PostgreSQL aislado conforme a la decisión 56.

Si todo pasa, marcá únicamente 6.2 y detenete para revisión.

Sin commits ni push. No avances al grupo 7.


## Assistant

Voy a usar `openspec-apply-change` para implementar solo 6.2. Revisaré cómo conservar el estado leído bajo bloqueo y cómo invalidar las claves de la solicitud después del `COMMIT`, sin afectar las listas ya resueltas.


[Contenido omitido por extensión]

## Assistant

Las dos suites de CA-14 pasaron. Vitest confirmó la recarga de las nueve claves y la conservación de la caché ante rechazo y rollback. En la solicitud HTTP, cada `COMMIT` fue seguido por las tres lecturas esperadas y la primera respuesta permaneció intacta. También pasaron las 71 regresiones focales y `typecheck`.


## Assistant

**6.2 GREEN completada y marcada en OpenSpec (12/15).**

Se implementó la invalidación selectiva de `pedidosPorMesa` por solicitud, después del `COMMIT` y antes de resolver los campos anidados. El estado anterior se obtiene de la fila bloqueada, sin SQL adicional. También se contempla la creación con mesa según el diseño aprobado.

**CA-14 confirmado**

- ✅ Recarga de las nueve claves afectadas.
- ✅ Primera respuesta intacta y segunda actualizada.
- ✅ Caché conservada ante rechazo y rollback.
- ✅ Aislamiento entre solicitudes, mesas y estados no afectados.

**Verificación en Docker con PostgreSQL aislado según decisión 56**

| Control | Resultado |
|---|---|
| `npm test` | ✅ 696/696 |
| `typecheck` | ✅ Aprobado |
| CA-6, CA-7, CA-13 y gestión de pedidos | ✅ 71/71 |
| `git diff --check` | ✅ Aprobado |


Sin cambios en pruebas, especificaciones ni SDL. Sin commits ni push.

**Grupo 7 pendiente de autorización.**


## User

Apruebo 6.2 GREEN y autorizo las verificaciones 7.1, 7.2 y 7.3 de dataloader-pedidos, en ese orden.

Usá Docker con PostgreSQL aislado y usuario dedicado conforme a la decisión 56.

7.1: ejecutá npm test y verificá los 14 criterios, las regresiones funcionales y la cobertura de invalidación al crear pedidos con mesa según el diseño.
7.2: ejecutá npm run typecheck.
7.3: ejecutá npm run test:seguridad y npm run check:security. Usá NODE_ENV=development para las pruebas de seguridad según las verificaciones anteriores.

Ejecutá también npm run codegen:check y openspec validate dataloader-pedidos --strict.

Marcá cada tarea únicamente cuando sus verificaciones hayan aprobado. Ante cualquier fallo o cobertura contractual faltante, detenete e informá el motivo.

Conservá los logs fuera del repositorio y verificá la limpieza de todos los recursos temporales.

No modifiques código productivo, pruebas ni especificaciones. Solo actualizá tasks.md.

Informá los totales finales, el conteo SQL de CA-13, los resultados de CA-14 y el estado 15/15.

Sin commits, push ni archivado. Detenete para revisión final.


[Contenido omitido por extensión]

## User

Autorizo completar la cobertura contractual faltante de invalidación al crear pedidos con mesa.

Agregá una prueba de regresión en la suite existente de invalidación de DataLoader que compruebe:

- Precarga de las listas de una mesa con distintos estados y límites.
- Creación exitosa de un pedido mediante el resolver real.
- Invalidación después de confirmar la transacción.
- Recarga de las listas sin filtro y con estado PENDIENTE.
- Conservación de las claves de otras mesas y estados no afectados.
- Presencia del nuevo pedido en las listas recargadas según sus filtros y límites.

Respetá exactamente el diseño aprobado. Si el comportamiento existente pasa, registralo como regresión verde. No provoques un RED artificial.

No modifiques las aserciones anteriores, código productivo, SDL ni especificaciones.

Ejecutá la suite afectada y typecheck. Si aprueban, detenete para revisión. No marques todavía 7.1 ni avances con las demás verificaciones.

Sin commits ni push.


[Contenido omitido por extensión]

## Assistant

Agregué la regresión de creación con mesa en la suite existente de invalidación. Usa el resolver real, comprueba que la invalidación ocurra tras el commit y que se recarguen las listas generales y `PENDIENTE`; también verifica que se conserven las claves de otra mesa y estado.

La suite afectada pasó: **4/4 pruebas**. `npm run typecheck` pasó. Los logs están fuera del repositorio y los recursos Docker temporales se limpiaron. Solo cambió el archivo de la suite; no marqué 7.1.

Detenido para revisión, sin commit ni push.


## User

Apruebo la nueva regresión de invalidación al crear pedidos con mesa. Retomá las tareas 7.1, 7.2 y 7.3 de dataloader-pedidos, en ese orden.

Ejecutá en Docker con PostgreSQL aislado y usuario dedicado conforme a la decisión 56:

- npm test
- npm run typecheck
- npm run test:seguridad con NODE_ENV=development
- npm run check:security
- npm run codegen:check
- openspec validate dataloader-pedidos --strict

Confirmá los 14 criterios, incluida la nueva regresión de creación, las tres consultas SQL de CA-13 y la invalidación de CA-14.

Marcá cada tarea únicamente tras aprobar sus verificaciones. No modifiques código productivo, pruebas ni especificaciones. Solo tasks.md.

Verificá la limpieza de recursos temporales y conservá los logs fuera del repositorio.

Informá los resultados finales y el estado 15/15. Sin commits, push ni archivado.


[Contenido omitido por extensión]

## Assistant

Se completaron las verificaciones en Docker con PostgreSQL aislado. La conexión de pruebas usó `origen_test_runner`, un rol no superusuario.

- **7.1 — `npm test`:** aprobado; 390 pruebas Vitest y 307 Node pasaron. La nueva regresión de creación con mesa quedó incluida.
- **CA-13:** la respuesta completa de 20 pedidos pasó; se midieron **3 sentencias SQL** en el grafo.
- **CA-14:** pasó la prueba de dos cambios en una solicitud; la primera respuesta se conservó y la segunda reflejó el estado actualizado.
- **7.2 — typecheck:** aprobado.
- **7.3 — seguridad:** 175 pruebas pasaron; checklist de seguridad cerró con ✔, 37/37 controles críticos.
- **Codegen y OpenSpec:** `codegen:check` pasó y `openspec validate dataloader-pedidos --strict` informó que el cambio es válido.


[Contenido omitido por extensión]

