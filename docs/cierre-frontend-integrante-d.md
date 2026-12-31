# Cafetería Origen · Cierre académico del frontend

**Valentina Vitale · Integrante D · Programación IV · UTN FRBB**
**Corte documental del 21 de diciembre de 2026** · Base `dev` en `23b957d`. Los resultados pertenecen a las etapas indicadas. Esta revisión utilizó evidencias versionadas y los datos comunicados por Valentina.

**Actualización documental del 22/12/2026:** limitada a siete tareas de preparación y coordinación de testing de D; se conserva el corte y los antecedentes del 21/12. Ver [Preparación y coordinación](#preparación-y-coordinación).

## Acuerdos contractuales del 23/12/2026

Se cierran dos de las cuatro tareas revisadas. Este cuadro actualiza los estados históricos que se conservan más abajo. Los cierres se basan en contratos aprobados e integrados y no atribuyen una fecha a la coordinación humana.

| Tarea | Estado | Evidencia de cierre o requisito pendiente |
|---|---|---|
| [cliente-graphql 6.7](../openspec/changes/cliente-graphql/tasks.md) | Cerrada | Decisión 17 y PR #143, #160, #161, #162 y #168. Cliente CA-15 y CA-16, migración CSRF CA-30 y administración CA-37 y CA-38 cubren la consulta del token, el POST único a `/api/admin/imagenes` y el descarte de resultados obsoletos. `eec4727` vincula el panel con el transporte real. |
| [frontend-sesion 1.1](../openspec/changes/frontend-sesion/tasks.md) | Cerrada | PR #35, #109, #143, #153 y #161. Sesión CA-16 y CA-17 y la confirmación de B acreditan los accesos y el relevo de reseñas. Administración CA-31 a CA-33 y CA-37 y CA-38, junto con migración CSRF CA-30, cubren cuenta propia, subida centralizada e invalidación del token temporal. Las decisiones 17, 29, 32, 44 y 54 definen CSRF, permisos, regeneración y cierre de sesiones. |
| [frontend-admin 1.1](../openspec/changes/frontend-admin/tasks.md) | Pendiente | Falta acreditar la aprobación de cuenta y moderación antes de los respectivos ciclos de CA-31 a CA-35 y la revisión de C sobre costo y profundidad de consultas agrupadas, restricciones de archivos y seguridad de mensajes. |
| [frontend-barra 1.1](../openspec/changes/frontend-barra/tasks.md) | Pendiente | Falta acreditar el acuerdo específico con C sobre la recuperación ante `TOO_MANY_REQUESTS` definida en CA-24. |

## Responsabilidades y arquitectura

La [distribución original](sesiones/2026-12-14-sdd-frontend.txt#L107) asignó a D el cliente compartido, las pantallas, la preservación del estado, el manejo de errores, las especificaciones y sus pruebas. A aportó catálogo, pedidos y DataLoader. B trabajó sobre autenticación, autorización y operaciones administrativas. C coordinó seguridad y límites. E asumió infraestructura, aislamiento de datos, Docker y recorridos Playwright.

Los scripts clásicos de `src/public/js/` separan el transporte de la interfaz. `graphql.js` recibe documentos nombrados y variables, envía JSON a `/graphql` con credenciales del mismo origen y entrega `data` o rechaza con un error. `sesion.js` comparte identidad, estado y generación entre suscriptores de cada página. Cada consumidor comprueba que la respuesta todavía corresponda a la vista y a la identidad activas.

En el sitio público, `app.js` conserva el carrito al filtrar, distingue creación confirmada de resultado incierto y permite consultar un pedido sin volver a crearlo. La lectura de reseñas es pública y su publicación requiere sesión. `admin.js` carga primero el resumen y consulta las demás vistas bajo demanda. `barra.js` presenta dos columnas, comparte un transporte para las lecturas y los avances y evita acumular turnos durante una operación.

## Especificaciones y PR

Los enlaces de cada fila llevan a los escenarios vigentes y al registro de tareas de esta base. Los PR de esta tabla tienen commits de integración en la historia de `23b957d`. La última sección de resultados separa las tres ramas posteriores.

| Funcionalidad y contrato | SDD inicial | Implementación e integración | Registro |
|---|---|---|---|
| [cliente-graphql](../openspec/changes/cliente-graphql/specs/cliente-graphql/spec.md) | [#29](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/29) `bd14cfc` | [#67](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/67) `402a177`. Imágenes [#161](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/161) y [#162](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/162). Especificación de constantes [#171](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/171) `6167b71` | [Tareas](../openspec/changes/cliente-graphql/tasks.md) |
| [frontend-sesion](../openspec/changes/frontend-sesion/specs/frontend-sesion/spec.md) | [#35](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/35) `d39bff1` | [#75](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/75) `2c7a55e`. Contrato del panel [#153](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/153) `f319ca6` | [Tareas](../openspec/changes/frontend-sesion/tasks.md) |
| [frontend-catalogo](../openspec/changes/frontend-catalogo/specs/frontend-catalogo/spec.md) | [#31](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/31) `7643441` | [#82](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/82) `a3a15c1`. Transición de CA-16 [#83](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/83) `fd2ee44` | [Tareas](../openspec/changes/frontend-catalogo/tasks.md) |
| [frontend-carrito-pedidos](../openspec/changes/frontend-carrito-pedidos/specs/frontend-carrito-pedidos/spec.md) | [#34](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/34) `a9b971e` | [#89](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/89) `3aed636`, reversión [#92](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/92) y reincorporación [#156](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/156) `9059a16`. Vinculación [#165](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/165) | [Tareas](../openspec/changes/frontend-carrito-pedidos/tasks.md) |
| [frontend-admin](../openspec/changes/frontend-admin/specs/frontend-admin/spec.md) | [#38](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/38) `0b41fe2` | [#168](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/168) `ebbc965`. Depende de [#153](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/153) y [#162](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/162) | [Tareas](../openspec/changes/frontend-admin/tasks.md) |
| [frontend-resenas](../openspec/changes/frontend-resenas/specs/frontend-resenas/spec.md) | [#36](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/36) `f1f1df7` | Ajustes [#108](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/108) y [#109](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/109). Integración [#110](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/110) `63fd2da` | [Tareas](../openspec/changes/frontend-resenas/tasks.md) |
| [frontend-barra](../openspec/changes/frontend-barra/specs/frontend-barra/spec.md) | [#37](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/37) `1d3335f` | Orden [#104](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/104) `974bf9c`. Interfaz [#124](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/124) `9716bd8`. Servidor [#123](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/123) y [#148](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/148) | [Tareas](../openspec/changes/frontend-barra/tasks.md) |

## Criterios de aceptación y ciclos TDD

Los números CA son locales a cada especificación. La flecha enlaza el commit de pruebas con el cambio de implementación. Cada fila agrupa casos relacionados y remite al detalle de las tareas. La existencia de un ciclo no implica que se hayan completado sus verificaciones manuales o de integración.

| Funcionalidad | Criterios y comportamiento | Evidencia de pruebas e implementación |
|---|---|---|
| Cliente | CA-1 a 5, solicitud y datos. CA-6 a 9 y 12, prioridad y privacidad de errores. CA-10 y 11, red y respuesta inválida | `aaa4472` → `a64cdb4`, `459c0c2` → `ffa2a4c`, `a45e95c` → `af35c8a` |
| Cliente | CA-13 a 17, transporte de imágenes y CSRF. CA-18, documentos constantes del panel | `2a1a28d` → `de9a4dd` y `befb770` → `95b8ba4`. CA-18 se detalla en [#182](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/182) |
| Sesión | CA-1 a 5, identidad. CA-6 a 12, inicio. CA-13 a 18, roles y permisos | `62b6e06` → `25cf9a3`, `c5292fc` → `8e9efb9`, `b1064a2` → `009b02f` |
| Sesión | CA-19 a 22, cierre y expiración. CA-23 a 26, borrador, exclusión y respuestas tardías | `cff1952` y `f817b4e` → `2cf0a16`. `1e69434`, `dec3ac1` y `90d65b6` → `12b23ca` |
| Catálogo | CA-1 a 6, consulta y filtros. CA-7 a 10, tarjetas y precios. CA-11 a 13, texto seguro y recuperación. CA-14 a 16, concurrencia y carrito | `e7db055` → `0060b16`, `ec10b88` → `7628eb0`, `64663d8` → `dc54267`, `8fc3bfb` → `cafae1c` |
| Carrito y pedidos | CA-1 a 6, persistencia. CA-7 a 11, entrada. CA-12 a 20, creación y confirmación. CA-21 a 24, seguimiento | `1d218f6` → `c3b9331`, `91dd6ac` → `54b4acb`, `e8e1b18` → `4bee6a0` y `0e86dbc` → `6354973`. Transición GraphQL `a811c68` → `2e79edc` |
| Panel | CA-1 a 10, acceso e informes. CA-11 a 20, productos. CA-21 a 30, pedidos y usuarios | `c0ef025` → `30b524e`, `3187162` → `866e770`, `8e38d58` → `04509b3`, `e11f607` → `11fe53c`, `d4d6a17` → `6abfbcc` y `d214bf4` → `70ba6b5` |
| Panel | CA-31 a 35, cuenta y moderación. CA-36 a 40, imágenes y conectividad. CA-41 a 45, exclusión, acceso y recuperación | `6dddcb1` → `25d4f07`, `fa4ed5c` → `89640c5`, `0a075be` → `934b52a`, `adac665` → `cf465a6`. [Matriz completa](../openspec/changes/frontend-admin/tasks.md#evidencia-de-ciclos-tdd) |
| Reseñas | CA-1 a 5, consulta. CA-6 a 10, formulario. CA-11 a 15, publicación y recarga | `911bf94` → `f912823`, `07d2c81` → `9704c0a`, `9865dfb` → `75b6939`, `486018d` y `68dd0f9` → `9517948`. Dependencias `5560faa` → `21477d2` |
| Reseñas | CA-16 a 20, rechazo, incertidumbre y borrador. CA-21 a 24, texto, vigencia y continuidad | `b1bad1b` y `da287bf` → `6814d7c`. `f188e51` → `1e62e92`. Regresiones `6db24b0` y `706bc23` |
| Barra | CA-1 a 5, acceso. CA-6 a 12, columnas. CA-13 a 17, reloj. CA-18 a 22, avances | `b6d8050` → `23cada3`, `fb13e61` → `7928b9a`, `c0f9f3a` → `39512a4`. `eb1b7b5`, `5f473f4` y `4e0facb` → `fddd052`. Regresión `744b6bf` |
| Barra | CA-23 a 26, incertidumbre y bloqueo. CA-27 a 30, permisos, generaciones y privacidad | `78b3ae6` → `0638610` y `ff40226` → `baff7ab` |

## Decisiones del equipo, seguridad e integración

- **Errores y privacidad.** Las [decisiones 30, 31 y 34](../decisiones.md) fijan mensajes públicos y códigos. El cliente da prioridad a los errores GraphQL incluso con HTTP 200. Las pantallas muestran texto mediante `textContent`, conservan la última vista autorizada y evitan reenviar mutaciones inciertas. Los permisos visibles complementan el control de rol en el servidor.
- **Sesión y panel.** La decisión 32 renueva la sesión al iniciar y la 44 invalida sesiones tras cambiar roles. CA-16 de sesión se ajustó para consultar solo el resumen al entrar al panel (`ca5b331`). CA-17 conserva el bloqueo REST durante la transición y prohíbe publicar automáticamente al ingresar. `0dd68d6` adaptó la prueba al relevo de reseñas. La [revisión de adaptación](auditoria-adaptacion-tests-frontend.md) documenta el contexto de esos cambios.
- **Imágenes.** Según la decisión 17, `ObtenerCsrfToken` recupera el token de la sesión. La subida usa `POST /api/admin/imagenes` con sesión ADMIN y `X-CSRF-Token`. El panel y el cliente se vincularon en `eec4727`. La coordinación con CA-30 de la migración CSRF y el retiro grupal de rutas y auxiliares heredados siguen separados del cierre de D.
- **Identidad del producto y del pedido.** El [#83](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/83) dejó en el catálogo la identidad y persistencia al agregar. La transición del envío al carrito permitió validar identificadores textuales dentro del rango SERIAL y los opcionales de la decisión 23. Tras la reversión `5b52b54`, `58186bf` reincorporó el trabajo. El extractor de documentos se corrigió en [#163](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/163) y `2bd8376` → `4a504db` vinculó pedidos reales en [#165](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/165).
- **Reseñas.** La identidad del autor viene de la sesión. Las decisiones 21, 24 y 42 explican el límite de 500 puntos de código y la conservación del texto válido. `c0b4d91` precisó la validación. Tras 13 regresiones de sesión, `97c5b5f` aclaró cómo separar las ediciones pendientes del borrador protegido. La integración `9318db1` y el ciclo `2baa498` → `9e990c6` vincularon los documentos reales de reseñas.
- **Barra.** MOZO consulta, BARISTA y ADMIN también avanzan pedidos. Las decisiones 9, 49 y 50 justifican dos alias con orden ascendente y límite 50 por estado. Al alcanzar el límite puede haber más pedidos. La [integración de cola](sesiones/2026-12-20-implementacion-tdd-cola-barra-integracion-abreviada.md) registró cuatro consultas SQL para el grafo, profundidad 4 y costo 802. Es una medición del servidor.

## Pruebas y entornos documentados

| Etapa y fuente | Resultado observado | Alcance |
|---|---|---|
| [Sesión](../openspec/changes/frontend-sesion/tasks.md) y [cliente de imágenes](../openspec/changes/cliente-graphql/tasks.md) | Sesión llegó a 233/233 Vitest. En otra etapa, cliente 102/102 dentro de 595/595 Vitest | DOM con jsdom y dobles. La comprobación manual del navegador sigue abierta |
| [Catálogo y carrito](../openspec/changes/frontend-carrito-pedidos/tasks.md) | En local pasaron 506 casos Vitest y Node quedó bloqueado por `ENOTFOUND` para `db`. En el cierre de transición, `npm test` en Docker terminó con salida 0, 536/536 Vitest, seguridad 134/134 y 37/37 controles críticos | Base aislada `origen_test`. Resultados de la etapa del [#89](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/89) |
| [Barra](sesiones/2026-12-19-implementacion-tdd-frontend-barra-abreviada.md) y [cola](../openspec/changes/archive/2026-12-20-cola-barra/tasks.md) | 57/57 de barra dentro de 357/357 Vitest. Posteriormente `8d0603e` acredita `npm test` con 308 Node y 391 Vitest | Interfaz simulada y, después, servidor en Docker con PostgreSQL aislado |
| [Integración del panel](sesiones/2026-12-21-integracion-frontend-admin-abreviada.md) | Segundo entorno con 308/308 Node y 1039/1039 Vitest. El primero registró 37/37 controles y 187 aprobadas con un fallo de seguridad por la vinculación de CrearPedido | Proyectos Docker de prueba separados según la decisión 56. El fallo se reprodujo y se conservó la aserción |
| [Integración de reseñas](../openspec/changes/frontend-resenas/tasks.md) | `5385fe1` registra 1144/1144 Vitest locales. En Docker aislado, 308/308 Node y 1144/1144 Vitest. Seguridad 213/213 y 37/37 controles | Persistían las recomendaciones AUTH-13, AUTH-15 y CFG-05 |
| [Compatibilidad del equipo](sesiones/2026-12-21-cierre-compatibilidad-seguridad-frontend.md) | Sobre `a9b4b5e` se registraron 308/308 Node y 1157/1157 Vitest, 1465/1465 funcionales y 213/213 de seguridad | Evidencia de C en entorno reservado, anterior a la implementación de CA-18 del cliente |

### Ramas remotas consultadas

En el corte inicial, las tres ramas se documentaron por separado porque sus commits aún no figuraban en `dev` (`23b957d`). La actualización de CA-18 distingue el commit validado del cierre documental posterior.

| PR y rama | Evidencia y límites |
|---|---|
| [#182](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/182) · `fix/operaciones-constantes-frontend-admin` | El [#171](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/171) integró la especificación en `a9b4b5e`. Tras el corte eléctrico se reprodujo el RED `811bd69` y el GREEN `e106495`. Se extrajeron 13 operaciones del panel y se añadieron comprobaciones sobre 16 documentos, sus vínculos y la protección de imágenes. [Registro de `2bb5137`](https://github.com/AndresAguay0/cafeteria-origen-tp4/blob/2bb5137602d5d87e506e84ad4edcc17424cde231/docs/sesiones/2026-12-21-cliente-graphql-ca-18-abreviada.md). Valentina informó 1198/1198 Vitest con Node 24. El equipo cerró las tareas 7.1 y 7.2 en [`5388ab6`](https://github.com/AndresAguay0/cafeteria-origen-tp4/blob/5388ab61e49c94ddd47a94e2fecb5fe02c100bf9/openspec/changes/cliente-graphql/tasks.md#7-operaciones-administrativas-constantes-c2), publicado en el PR. |
| [#183](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/183) · `docs/cierre-frontend-integrante-d` | `931ce30` documentó 26 cierres históricos. Cliente 2.2, 3.2 y 4.2. Sesión 2.1 y ambos pasos de 3 a 6. Reseñas ambos pasos de 2 y 3, más 4.2, 5.2 y 6.2. Barra 2.1 y los pasos verdes de 2 a 7. El PR fue integrado en `dev` mediante el commit `f92ba76`, incorporando los 26 cierres documentales. |
| [#184](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/184) · `test/frontend-regresiones-pendientes` | `b25c289` contiene solo pruebas. El equipo autorizó verdes iniciales según confirmó Valentina. Tras corregir los dobles pasaron 5/5 casos focalizados y luego 167/167 en cuatro archivos con `npm run test:vitest -- frontend-resenas frontend-barra`. Pasaron `npm run typecheck` y `git diff --check`. No se ejecutó `npm test` en este ciclo ni se acreditó un rojo funcional. El PR fue integrado en `dev` mediante el commit `76f5142`, sin modificaciones de código productivo.|

**Validación externa de CA-18 por Andrés Aguayo.** Con Node v22.24.0, PostgreSQL de testing aislado (`origen_test`) y el entorno de desarrollo detenido, Andrés validó `2bb5137602d5d87e506e84ad4edcc17424cde231`. Pasaron typecheck, `codegen:check`, OpenSpec estricto de `cliente-graphql` y Vitest (1198/1198 en 61 archivos). Tanto `npm test` (308/308 Node y 1198/1198 Vitest) como seguridad (213/213) terminaron con salida 0.

El equipo ejecutó el checklist sobre el clon de la rama, sin usar el comando Docker de `AGENTS.md`, y aprobó 37/37 controles críticos. Con desarrollo encendido, CA-7 de `ca-6-8-runner-aggregation.vitest.test.ts` agotó el límite de 60 segundos. E tiene pendiente revisar si influyó la carga de la máquina. [Registro de la validación y la incidencia](https://github.com/AndresAguay0/cafeteria-origen-tp4/blob/5388ab61e49c94ddd47a94e2fecb5fe02c100bf9/SEGURIDAD-GRAPHQL.md#5-evidencias-y-resultados-de-testing).

### Regresiones finales de reseñas y barra

La rama `test/frontend-regresiones-finales` registró en el commit `5f7e05d` ocho casos nuevos de las pruebas de frontend-resenas CA-13, CA-19 y CA-23, y frontend-barra CA-13, CA-15, CA-21 y CA-24. El equipo autorizó expresamente los verdes iniciales, según confirmó Valentina. Las ocho pruebas pasaron en su primera ejecución. Vitest aprobó 175/175 pruebas en cuatro archivos. Typecheck y `git diff --check` aprobaron. No hubo rojo funcional ni cambios productivos. En ese corte quedaban pendientes Enter en reseñas, teclado nativo en barra y `npm test` integral para esta revisión.

**Integración de cobertura final — PR #192.** El PR `test/cobertura-final-resenas-barra` se integró mediante `5bd27ac` (cambio de pruebas `40ba9be`). En Node v24.16.0, la ejecución focalizada inicial quedó en 177/178 y la final en 178/178 pruebas de cuatro archivos; typecheck y `git diff --check` aprobaron. Se añadieron tres casos: reseñas CA-20 (primer login con borrador anónimo y cierre incierto confirmado por `yo: null`); barra CA-16 (turno automático durante mutación y reconciliación pendiente); barra CA-27/CA-29 (finalización de mutación obsoleta tras perder permisos). El fallo inicial de CA-16 fue del doble: configuraba la promesa de reconciliación después de resolver la mutación. Se corrigió el orden y se conservó la aserción de exclusión. No hubo defecto productivo ni fase roja legítima.

### Balance del 23/12/2026

Sobre `dev` en `7818397`, los siete cambios de D suman **88 de 109 tareas cerradas**. Se acredita [cliente GraphQL 5.1](../openspec/changes/cliente-graphql/tasks.md#5-verificación-conjunta) con los PR #67 y #182. Los resultados de esa revisión preceden a las regresiones posteriores.

Las autorizaciones de verdes iniciales documentadas para #184 (`b25c289`) y #186 (`5f7e05d`) corresponden a esas ampliaciones. El resultado de #192 acredita 178/178 focalizadas. Falta acreditar `npm test` posterior para marcar las siguientes tareas. Los pilotos de catálogo y pedidos de E (#195 y #196) validaron la reserva para esos pilotos y no autorizan por sí solos otras ejecuciones.

| Tarea abierta | Evidencia y condición restante |
|---|---|
| Reseñas 4.1 | Clic, manejador directo y bloqueo cubiertos. Valentina verificó Enter nativo durante el envío el 23/12. Candidata a cierre tras la validación integral. |
| Reseñas 5.1 | CA-16 a CA-20 incluyen rechazo parcial, coincidencia pública y primer login. El caso de #192 notifica cierre después de simular incertidumbre. No observa la consulta real de `yo` ni comprueba al reingresar que desaparecieron las ediciones y el aviso protegidos. |
| Reseñas 6.1 | CA-23 cubre reautenticación, rechazo obsoleto y bloqueos por verificación o cierre. CA-13 impide dos publicaciones simultáneas. Aclarar con el equipo cómo acreditar el bloqueo ajeno y la restricción de permisos, dado que CA-8 admite los cuatro roles autenticados. |
| Barra 3.1, 4.1 y 6.1 | Candidatas tras validación agregada. CA-6 a CA-12 cubren límites, alias y duplicados. CA-13 a CA-17 cubren reloj, actualización manual, colisiones y reconciliación. CA-23 a CA-26 cubren respuestas parciales, confirmaciones inválidas, tasa, recuperación y propiedad del bloqueo. |
| Barra 5.1 y 7.1 | El 23/12 Valentina verificó Enter y Espacio en 5.1, candidata a cierre tras la validación integral. En 7.1 hay retirada de datos, almacenamiento, abandono y expiración con lectura pendiente, cambios de generación y pérdida de permisos durante una mutación. Falta acreditar el cierre explícito confirmado con operación pendiente. |

La [verificación manual](verificacion-manual-frontend.md) aporta `yo: null` a sesión 2.2 y catálogo inicial y filtro EXPRESO/Colombia a catálogo 6.1. El 23/12 Valentina confirmó también la identidad, los cambios de generación y la retirada de datos privados en el navegador. El carrito local, la lectura de reseñas y el acceso anónimo al panel fueron informados por Valentina. El PR #164 aporta compra y seguimiento públicos y avance de barra. Siguen pendientes los registros integrales de catálogo 6.1, carrito, sesión y reseñas 7.1, barra 8.1 y administración 11.1, incluida la matriz real de roles.

Los acuerdos de A, B y E se detallan abajo. Sigue pendiente acreditar con C la recuperación por tasa en barra 1.1 y completar los acuerdos de sesión y administración 1.1. En cliente 6.7, `eec4727` acredita la conexión del panel, pero falta constancia de coordinación con CA-30 de la migración CSRF. Cliente y barra 1.2 mantienen sus requisitos de anterioridad.

### Preparación y coordinación

#### Revisión del 23/12/2026 de cliente-graphql 1.2 y frontend-barra 1.2

Ailén confirmó por el historial de Git que Vitest y los mocks compartidos ya estaban incorporados. Se verificó que `30f32f4`, `c74c72b` y `8f69b6e` son ancestros de ambos primeros RED, `aaa4472` (cliente) y `b6d8050` (barra). Esto acredita disponibilidad previa. Las confirmaciones del 22/12 y la comprobación de Git dejan sin demostrar cuándo se coordinó con E.

- **Cliente 1.2 sigue abierta.** Se acreditan ruta, extensión, descubrimiento y antecedentes Docker. Falta acreditar la confirmación con E antes del primer RED y el resultado integral de `npm test` sin Docker para el cliente, con unitarios, resolvers e integración, incluida la resolución del bloqueo de Node por `ENOTFOUND db`.
- **Barra 1.2 sigue abierta.** Se reconoce la base sin Docker y el uso de dobles de consulta y sesión. E confirmó también el soporte de temporizadores simulados y promesas controlables con restauración. Falta acreditar la coordinación con E antes de implementar sobre Vitest, DOM aislado y esos recursos.

**Validación focalizada informada por Ailén** sobre `4846bca` con Node 22.23.3 y Vitest 5.0.5. Hubo 18 aprobados, 1 fallido y 10 omitidos por filtro. Cinco fallos anteriores no se reprodujeron. CA-15 persistió por timeout de 7666 ms frente al límite de 5000 ms. Esta ejecución parcial no acredita la suite integral. Según lo informado, el PR #204 se integró y la reserva exclusiva de PostgreSQL sigue sin acreditación operativa.

Se revisaron doce tareas abiertas en los siete cambios. Siete requieren confirmación o evidencia de coordinación con E sobre Vitest, DOM, aislamiento, líneas de base y recorridos. Las otras cinco requieren acuerdos funcionales entre integrantes sobre acceso, contratos, transiciones, cola y alcance de cambios. Los documentos actuales acreditan algunos contratos y resultados parciales, pero no satisfacen todos los requisitos de esas tareas. Las doce permanecen abiertas hasta registrar las confirmaciones y evidencias faltantes.

### Actualización limitada del 22/12/2026

Se contrastaron exclusivamente las siete tareas de testing de D indicadas abajo. El párrafo anterior conserva el estado del corte previo: esta actualización cierra cuatro de esas siete tareas y mantiene tres pendientes. Las otras cinco tareas de acuerdos funcionales no se revisaron ni cambiaron.

**Confirmación de E.** Según los mensajes de Ailén Villalba, integrante E, comunicados por Valentina para esta revisión, el **22/12/2026 a las 01:28** confirmó Vitest **5.0.5**, Vite **6.4.6** y jsdom **26.1.0**; descubrimiento exclusivo de suites Vitest; entorno Node predeterminado y jsdom selectivo; dobles de transporte, sesión y servicios; restauración de mocks, globales, localStorage y temporizadores; ejecución aislada sin Docker ni PostgreSQL real; separación de Vitest y Node Test Runner. La confirmación es posterior a los ciclos RED y no prueba coordinación previa.

El **22/12/2026 a las 03:44**, E informó **1473 pruebas aisladas Vitest aprobadas en Linux** y aclaró que **todavía no está habilitado el procedimiento de reserva exclusiva para nuevas ejecuciones contra PostgreSQL real**. Es un resultado informado por E, no ejecutado en esta revisión, y no equivale a `npm test` integral, seguridad, controles críticos ni Playwright. No se aportó un hash para esa ejecución; no se atribuye al árbol actual.

**Referencias contrastadas.** [infra-testing](../openspec/changes/archive/2026-12-29-infra-testing), [vitest.config.ts](../vitest.config.ts), [guard de PostgreSQL](../scripts/vitest-pg-guard.ts), [restauración de estado](../scripts/vitest-state-setup.ts) y [dobles](../tests/vitest/helpers/doubles.ts). La configuración incluye exclusivamente `tests/vitest/**/*.vitest.test.{ts,js}`, usa Node por defecto y carga ambos setups; las suites DOM seleccionan jsdom mediante su anotación. El guard cubre `pg.Pool`; no es una garantía global sobre `pg.Client` directo. Los dobles particulares de consulta, sesión y promesas están en las suites de cada pantalla. [package.json](../package.json) conserva separados `test:vitest` y `test:node`, agregados por `npm test`.

| Antecedente conservado | Evidencia y límite |
|---|---|
| [infra-testing/tasks.md, Workflow follow-up](../openspec/changes/archive/2026-12-29-infra-testing/tasks.md#workflow-follow-up) | Línea de base original en Windows/Git Bash, Node 22.23.3 y PostgreSQL 16.16 local de testing: `npm test` 64/64, seguridad 59/59, controles críticos 37/37 y typecheck aprobado. Fue sin Docker, pero con PostgreSQL real. Docker Desktop no iniciaba; no acredita los tres comandos dentro de Docker. AUTH-13, AUTH-15 y CFG-05 recomendados seguían pendientes. |
| [Carrito/pedidos 1.1](../openspec/changes/frontend-carrito-pedidos/tasks.md#1-preparación) | Ejecución local posterior: 506 Vitest aprobadas y Node bloqueado por `ENOTFOUND db`. Ejecución histórica en Docker con `DB_NAME=origen_test`: `npm test` salida 0, 506 Vitest y 123 Node; seguridad 120/120; controles críticos 37/37. Se conserva el bloqueo local: el éxito Docker no demuestra su resolución sin Docker. |
| Comunicación de E del 22/12 a las 03:44 | 1473 Vitest aisladas aprobadas en Linux. No sustituye ninguno de los resultados integrales anteriores ni habilita nuevas ejecuciones sobre PostgreSQL. |

Las líneas de base anteriores se registran como antecedentes comunes de preparación, no como resultados actuales ni como validación específica de cada pantalla. En particular, la base original satisface el registro histórico de `npm test` sin Docker; no demuestra que el conjunto posterior de suites Node y Vitest funcione íntegramente sin Docker.

| Tarea | Estado al 22/12 | Fundamento y requisito pendiente |
|---|---|---|
| [cliente-graphql 1.2](../openspec/changes/cliente-graphql/tasks.md#1-preparación) | Pendiente | Ruta, extensión, descubrimiento y bases históricas acreditados. Falta demostrar la coordinación con E antes del primer RED y `npm test` integral sin Docker con unitarios, resolvers e integración en el estado del cliente. 1473 Vitest no incluye Node. |
| [frontend-sesion 1.2](../openspec/changes/frontend-sesion/tasks.md#1-preparación) | Cerrada | Confirmación de E sobre DOM, dobles y restauración; base local original e informe aislado. [Suite de sesión](../tests/vitest/frontend-sesion.dom.vitest.test.ts) con jsdom, contexto aislado y doble de `consultar`, sin reproducir transporte ni backend. No cierra la comprobación manual de sesión. |
| [frontend-catalogo 1.1](../openspec/changes/frontend-catalogo/tasks.md#1-preparación) | Cerrada | Spec aprobada por #31 (`7643441`), ancestro de `e7db055`; confirmación de E sobre descubrimiento DOM sin Docker; registro de base local original y los tres comandos Docker históricos de carrito/pedidos como antecedentes comunes. No se retrodata la confirmación de E ni se cierra la integración del catálogo. |
| [frontend-carrito-pedidos 1.1](../openspec/changes/frontend-carrito-pedidos/tasks.md#1-preparación) | Cerrada | Spec aprobada por #34 (`a9b971e`), ancestro de `1d218f6`; confirmación de E sobre Vitest, DOM y aislamiento; base original sin Docker y tres comandos Docker históricos registrados. El cierre de preparación no declara resuelto el posterior `ENOTFOUND` ni acredita una ejecución integral nueva. |
| [frontend-admin 1.2](../openspec/changes/frontend-admin/tasks.md#1-preparación) | Pendiente | Confirmación general de infraestructura y [suite de imágenes](../tests/vitest/frontend-admin-imagenes.dom.vitest.test.ts) con contexto aislado, dobles de consulta/sesión, `File` y `FileReader`. Falta confirmación específica con E de módulos, archivos simulados y entorno operativo de integración; la reserva PostgreSQL para nuevas ejecuciones sigue sin habilitarse. Las integraciones históricas no se descartan. |
| [frontend-resenas 1.2](../openspec/changes/frontend-resenas/tasks.md#1-preparación) | Cerrada | Confirmación de E sobre DOM aislado y ejecución sin Docker, más [suite de formulario](../tests/vitest/frontend-resenas-formulario.dom.vitest.test.ts) con dobles de consulta, notificaciones de sesión y promesas controlables. La cobertura trata contratos visuales sin repetir autenticación ni autorización del backend. La integración real de 7.1 sigue separada. |
| [frontend-barra 1.2](../openspec/changes/frontend-barra/tasks.md#1-preparación) | Pendiente | Se reconoce infraestructura, aislamiento, temporizadores, dobles y base histórica. Falta acreditar el requisito explícito de disponer de ello **con E antes de implementar**, incluido el acuerdo sobre promesas controlables. La confirmación del 22/12 no demuestra esa anterioridad. |

### Acuerdos actuales del 22/12/2026

Esta ampliación registra confirmaciones actuales de Ailén Villalba (E), Andrés Aguayo (B) y Alesio Cragno (A), comunicadas por Valentina. No las presenta como acuerdos anteriores a los ciclos RED.

| Tarea | Estado documental | Evidencia y límite |
|---|---|---|
| [frontend-carrito-pedidos 1.2](../openspec/changes/frontend-carrito-pedidos/tasks.md#1-preparación) | Cerrada | A confirmó `pedido: null` sin errores para inexistente o ID fuera de dominio según consulta-pedido CA-4/5, validación local y manejo separado de `NOT_FOUND`, y autorizó documentar la diferencia con la consigna. Se enlazaron PR #83, `fd2ee44`, `f8cdeba`, PR #89, `fd54590`, `7f64687` y el mapa de regresiones del diseño de catálogo. Se verificó el antecedente histórico de `npm test` en Docker con `origen_test` (536 Vitest y 123 Node, salida 0); no es una ejecución actual. |
| [frontend-resenas 1.1](../openspec/changes/frontend-resenas/tasks.md#1-preparación) | Cerrada | B confirmó los contratos de autor, orden/límite, puntaje, texto exacto, espacios, Unicode, datos históricos y alcance de moderación. Se contrastaron decisiones 21, 24 y 42 y el relevo de CA-17 de sesión. No implica cierre de integración REST. |
| [frontend-sesion 1.1](../openspec/changes/frontend-sesion/tasks.md#1-preparación) | Pendiente | B confirmó cookie, login/logout/yo, error uniforme, accesos, duración, contraseña, roles y decisión 44. Faltan acuerdos específicos sobre cuenta, CSRF, subida, centralización REST e invalidación de tokens. |
| [frontend-admin 1.1 y 1.2](../openspec/changes/frontend-admin/tasks.md#1-preparación) | Pendientes | B confirmó acuerdos de sesión, permisos, contraseña e invalidación. E confirma infraestructura aprobada por PR #42, pero aún debe revisar los dobles concretos de administración. |
| [frontend-barra 1.1](../openspec/changes/frontend-barra/tasks.md#1-preparación) | Pendiente | A confirmó decisión 50 y PR #124/#150: FIFO/ASC de la cola, DESC predeterminado/fijo donde corresponde, 50 por estado, alias sin instantánea común, cuatro consultas SQL, profundidad 4, costo 802, ítems vacíos y transiciones. Falta acordar con C la recuperación por tasa. |
| [cliente-graphql 1.2](../openspec/changes/cliente-graphql/tasks.md#1-preparación) y [frontend-barra 1.2](../openspec/changes/frontend-barra/tasks.md#1-preparación) | Pendientes | Las confirmaciones actuales de E no satisfacen los requisitos temporales anteriores al primer RED/implementación. |

E informa que la reserva exclusiva está implementada y que el piloto real de catálogo fue exitoso; la validación operativa CA-19/20 sigue en curso y todavía no está acreditada ni integrada. Los recorridos Playwright de cliente y barra están implementados, pero su validación operativa coordinada queda pendiente hasta acreditar el entorno. No se declara habilitada la reserva ni se atribuyen ejecuciones nuevas.

Esta revisión es exclusivamente documental: no ejecutó pruebas, no usó Docker ni PostgreSQL, no modificó producción, validaciones, permisos o manejo de errores y no archivó especificaciones. No se consultaron, modificaron ni incorporaron los tres documentos locales sin seguimiento de preparación del 17/12. Los cierres usan evidencia histórica y la confirmación comunicada; no representan nuevos ciclos RED/GREEN. No se hizo commit ni push.

### Preparación del panel del 23/12/2026

**[frontend-admin 1.2](../openspec/changes/frontend-admin/tasks.md#1-preparación) cerrada documentalmente.** El 22/12, Ailén Villalba (E) confirmó que la infraestructura de Vitest del PR #42 contempla jsdom selectivo, módulos aislados, dobles tipados y restauración del estado entre casos. El 23/12/2026, según comunicó Valentina, Ailén confirmó que revisó los dobles existentes de [acceso](../tests/vitest/frontend-admin-acceso.dom.vitest.test.ts), [imágenes](../tests/vitest/frontend-admin-imagenes.dom.vitest.test.ts) y [concurrencia](../tests/vitest/frontend-admin-concurrencia.dom.vitest.test.ts) y que son adecuados para la cobertura aislada. La revisión incluye `consultar`, `sesion`, `File` y `FileReader`.

El [registro del 21/12](sesiones/2026-12-21-integracion-frontend-admin-abreviada.md) acredita el entorno aislado de integración mediante proyectos de prueba separados y secretos independientes según la decisión 56. En el segundo proyecto, `npm test` aprobó 308/308 casos Node y 1039/1039 Vitest. Son resultados históricos. E aclaró que la cobertura aislada no sustituye la integración real por roles de **11.1**, que sigue abierta.

### Acuerdo de Andy sobre frontend-admin 1.1

El 23/12/2026 a las 13:59 (hora argentina), [Andrés Aguayo (Andy, B) confirmó expresamente los contratos en el PR #38](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/38#issuecomment-8001238055).

| Criterio | Contrato confirmado |
|---|---|
| CA-31 | La cuenta propia no amplía los permisos del usuario. |
| CA-32 | La contraseña nueva se envía sin recortar y sin incluir el ID. |
| CA-33 | La clave es efímera. No se guarda ni se reenvía. |
| CA-34 | La moderación por ID se realiza exclusivamente desde el panel. |
| CA-35 | Solo se confirma la eliminación cuando la operación devuelve `true`. |

**[Frontend-admin 1.1](../openspec/changes/frontend-admin/tasks.md#1-preparación) sigue abierta.** Alesio aprobó la especificación general del PR #38 el 14/12/2026. El acuerdo de Andy queda acreditado desde el 23/12 y carece de efecto retroactivo. No hay evidencia de aprobación específica de cuenta y moderación antes de los RED del 21/12, `6dddcb1` (CA-31 a CA-33) y `fa4ed5c` (CA-34 y CA-35). También queda por acreditar la revisión de C sobre costo y profundidad de consultas agrupadas, restricciones de archivos y seguridad de mensajes.

### Acuerdo grupal de cierre

Según lo comunicado por Valentina, el equipo acordó mantener los dos recorridos Playwright exigidos por la consigna con API real, ejecutar reset y seed antes de cada prueba y exigir que `npm run test:e2e` termine en verde. Las verificaciones manuales complementan esos recorridos. Se evita ampliar Playwright sin necesidad. Este acuerdo fija las condiciones de cierre y no acredita una nueva ejecución.

El equipo documentará los requisitos históricos que sigan sin acreditación. La eliminación definitiva de REST queda a cargo del último integrante que cierre su parte.

## Intervención humana y uso de IA

La [sección de Valentina en USO-DE-IA](../USO-DE-IA.md#integrante-d--valentina-vitale) detalla las solicitudes, las propuestas y las correcciones. Valentina revisó la separación entre transporte y estado visual, pidió aclaraciones por PR y conservó las regresiones durante las integraciones. En el panel, Codex corrigió una inversión de mensajes al resolver el conflicto de CA-26 y el ciclo `ee7f3b3` → `57fd4e9` corrigió el orden de argumentos al comunicar errores de moderación. En [#184](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/184) Valentina pidió revisar los fallos de las propias pruebas antes de atribuirlos a producción.

**Fuentes disponibles.** La [exportación compacta del 14 de diciembre](sesiones/2026-12-14-sdd-frontend.txt) documenta la planificación de las siete especificaciones. Los registros de [reseñas](sesiones/2026-12-19-implementacion-tdd-frontend-resenas-abreviada.md), [barra](sesiones/2026-12-19-implementacion-tdd-frontend-barra-abreviada.md) e [integración administrativa](sesiones/2026-12-21-integracion-frontend-admin-abreviada.md) son abreviados. Los de [adaptación de pruebas](sesiones/2026-12-20-auditoria-adaptacion-tests-frontend-abreviada.md) y [orden de cola](sesiones/2026-12-19-implementacion-tdd-cola-barra-orden-abreviada.md) aportan contexto de otros integrantes.

**Registros recuperados de preparación.** Se incorporan sin reescribir los originales de [cliente GraphQL](sesiones/2026-12-17-preparacion-cliente-graphql.md), [administración](sesiones/2026-12-17-preparacion-frontend-admin.md) y [sesión](sesiones/2026-12-17-preparacion-frontend-sesion.md). Son resúmenes históricos recuperados de la computadora original después del corte eléctrico, con antecedentes del 17/12/2026; no son exportaciones completas de conversaciones. Los commits corroboran fechas de cambios versionados, pero no acreditan por sí solos las fechas de los acuerdos humanos. Las referencias a rutas REST, subida de archivos y CSRF corresponden a una etapa histórica, no necesariamente al contrato vigente. Los resultados de pruebas son históricos y no fueron ejecutados nuevamente. Estos documentos complementan la evidencia disponible, pero no permiten cerrar nuevas tareas completas de OpenSpec. Su incorporación no reconstruye diálogos ni convierte propuestas o solicitudes en aprobaciones.

**Sesiones por recuperar.** Ya se dispone de los tres resúmenes de preparación enlazados arriba; siguen faltando las conversaciones originales completas correspondientes. Tampoco se localizaron exportaciones independientes de la implementación del cliente y las imágenes, sesión, catálogo, carrito y pedidos, los ciclos iniciales del panel ni la integración final de reseñas. También faltan los originales de la reproducción de CA-18 y de los trabajos [#183](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/183) y [#184](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/184). El resumen del [#182](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/182) y los mensajes de los commits permiten seguir las decisiones sin reconstruir diálogos.

La [sesión abreviada de Codex sobre cobertura y cierre del frontend](sesiones/2026-12-23-codex-cobertura-y-cierre-frontend-d-abreviada.md) documenta las intervenciones del 22 y 23 de diciembre.

## Validación aislada del 23/12/2026

Valentina Vitale informó los resultados de la revisión `814fe8a` con el árbol de trabajo limpio. La ejecución se realizó en Windows, con el repositorio dentro de OneDrive y Node v24.16.0. El proyecto exige Node 22.

`npm run typecheck` y `npm run codegen:check` aprobaron. En 304,58 segundos, `npm run test:vitest` aprobó **1814/1820 pruebas y 93/97 archivos**. Las suites de reseñas y barra aprobaron **178/178**.

| Suite de infraestructura | Fallos | Observación |
|---|---:|---|
| `base-testing-entornos` | 1 | Se agotó el tiempo de espera. |
| `ca-2-node-runner` | 1 | `ETIMEDOUT`. |
| `ca-6-8-runner-aggregation` | 3 | Se observaron `ETIMEDOUT` y errores `EPERM` durante la limpieza. |
| `reserva-pedidos-node` | 1 | No se recibió evidencia dentro del plazo. |

La causa de los seis fallos queda sin determinar. Windows, la ubicación en OneDrive y la versión de Node son posibles factores ambientales. Esta ejecución aislada no acredita `npm test` integral.

## Evidencia posterior de infraestructura y reseñas

**Vitest y control de tipos.** El [PR #213](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/213) informa **1994/1994 pruebas y 110/110 archivos aprobados**, salida 0 y typecheck satisfactorio. Ailén comunicó que ejecutó Vitest sin Docker. Quedan sin acreditar el hash exacto, la versión de Node y la fecha efectiva de esa ejecución. El PR reúne tres cambios de infraestructura.

- `e474bc2` restableció la compatibilidad del agregador con Node nativo.
- `6ac0f80` adaptó los dobles aislados de limpieza de pedidos a las dependencias del bootstrap.
- `5369242` agregó la comprobación del rechazo del participante ante una escritura incierta. Es la cabecera del PR y por sí sola no identifica la revisión ejecutada.

**Recorrido operativo de E.** El [PR #210](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/210) integró mediante `367f2f3` el [registro de validación de `45bbe51`](https://github.com/AndresAguay0/cafeteria-origen-tp4/blob/45bbe51/docs/base-testing.md#validación-operativa-del-recorrido-de-seguridad-de-e). El 23/12/2026 E validó `0077dad81e13bef8a4164d5a994c8f6ebafc673e` con Docker desde WSL2 y PostgreSQL privado y exclusivo. CA-24 aprobó, el supervisor liberó la reserva y el lanzador terminó con salida 0. La acreditación se limita al recorrido de E. Las baterías de C y el `npm test` integral requieren evidencia propia.

**Reseñas CA-20.** El [PR #207](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/207), integrado en `cbe10f0`, incorporó la prueba `a3ada587` que comprueba que el cierre confirmado elimina el aviso de incertidumbre y que la misma cuenta no lo recupera al volver. La validación focalizada de reseñas aprobó **104/104**. El commit de la prueba no es ancestro de `5369242`. Sin identificar la revisión ejecutada por Ailén, queda sin acreditar su inclusión en las 1994 pruebas.

## Pendientes y conclusión

- **Preparación e integración.** El 23/12 se cerró administración 1.2. Siguen pendientes cliente 1.2, barra 1.2 y los acuerdos de sesión, administración y barra 1.1. Quedan por acreditar los recorridos con API real y Playwright por roles de administración 11.1 y el `npm test` integral posterior a las últimas regresiones.
- **Regresiones finales.** El commit `5f7e05d` añade ocho casos que pasaron inicialmente con autorización grupal expresa. Vitest quedó en 175/175 en cuatro archivos, con typecheck y `git diff --check` aprobados. No hubo fallo funcional ni cambio productivo. Valentina comprobó el teclado nativo en Opera el 23/12. `npm test` integral sigue pendiente.
- **Barra.** El PR #184 incorporó cobertura de validación de listas, confirmaciones, errores y almacenamiento. La comprobación manual de CA-21 complementa esa cobertura.
- **Cierre común.** El retiro definitivo de REST corresponde al integrante que finalice último sus tareas de implementación e integración, según el acuerdo grupal. El PR #185 está integrado en `dev` mediante `e9e9886`. El PR #182 estaba abierto y validado en la última consulta confirmada. No se verificó después su estado y este informe no asume que se haya mergeado. Ninguna especificación se archiva en este cierre documental.

La evidencia permite seguir las siete funcionalidades desde sus escenarios hasta los cambios de interfaz y las pruebas registradas. El alcance acreditado termina en las revisiones y entornos identificados. El cierre integral depende de las verificaciones pendientes de cada pantalla y de la integración grupal.

## Verificación manual de sesión del 23/12/2026

**Frontend-sesion 2.2 queda abierta como candidata a cierre.** Valentina Vitale [confirmó manualmente CA-1 a CA-5](verificacion-manual-frontend.md#sesión-del-23122026) en Opera basado en Chromium sobre Windows. Comprobó la consulta inicial, los estados, las generaciones y la cancelación de suscripciones, la continuidad pública anónima, la identidad y los controles autorizados, y el uso del usuario cuando faltaba un nombre visible. También confirmó la retirada inmediata de información privada durante la verificación, la protección ante rechazos e identidades inválidas y la recuperación de la sesión.

El frontend real de `5663e8b` recibió respuestas GraphQL simuladas en memoria. Falta acreditar `npm test` integral con una base aislada antes de cerrar la tarea.

## Verificación manual del teclado del 23/12/2026

Valentina Vitale comprobó el teclado nativo en Opera basado en Chromium sobre Windows con el frontend de `5663e8b` y GraphQL simulado en memoria. El [registro manual](verificacion-manual-frontend.md#teclado-nativo-del-23122026) distingue los datos informados por Valentina de la captura de finalización de barra.

- **frontend-resenas 4.1, CA-12 y CA-13.** Enter conservó el salto de línea en el área de texto y activó una sola publicación desde el botón. Se bloquearon la edición y los reenvíos. Valentina confirmó las variantes sin JavaScript de aplicación y sin cliente GraphQL.
- **frontend-barra 5.1, CA-21.** Enter y Espacio activaron el avance en ejecuciones independientes. El pedido #12 pasó a `EN_PREPARACION` sin operaciones adicionales ni avances encolados.

Ambas tareas siguen abiertas como candidatas a cierre, sujetas a las condiciones restantes. La comprobación complementa Vitest y deja pendiente acreditar `npm test` integral y Playwright con API real.

## Verificación manual del 22/12/2026

El registro de entorno, evidencia directa, comprobaciones informadas y límites está en [Verificación manual del frontend](verificacion-manual-frontend.md). La evidencia es parcial y no cierra tareas completas.


## Actualización del 24/12/2026

Base documental: dev 65d9a15.

La validación integral sin Docker del PR #236,
registro 91398fc, acredita 304/304 Node y
2025/2025 Vitest sobre b774ed2, salida 0.

La validación Docker del PR #231, registro 1fe71a5,
acredita 304/304 Node y 2016/2016 Vitest
sobre d7829a6, con salida 0 en los tres tramos.

Se cierran cinco tareas:

- frontend-sesion 2.2.
- frontend-resenas 4.1.
- frontend-barra 1.1, 4.1 y 5.1.

La revisión de C acredita el acuerdo actual de barra,
sin atribuir anterioridad al RED.

Continúan pendientes las regresiones identificadas,
la alineación contractual de CA-12 de barra,
la recuperación fallida de CA-24, la revisión de
confidencialidad de probarConexion y las
validaciones finales de integración y seguridad.

No se ejecutaron nuevamente las baterías integrales.
Se reutiliza evidencia versionada del equipo.

## Actualización final del integrante D — 24/12/2026

Base documental: dev 4faede3, PR #250.

### Validación aislada actualizada

Valentina ejecutó sobre e280a9b, en Windows:

- Vitest con maxWorkers=4: 2062/2062 pruebas.
- Archivos de pruebas: 120/120.
- Duración: 75,08 segundos.
- Typecheck: aprobado.
- Codegen check: aprobado.
- Git diff check: aprobado.
- Árbol de trabajo limpio y push confirmado.

### Correcciones de infraestructura

Rama: fix/regresiones-infra-testing.

- 2e475c6: actualización del inventario completo de Node
  por la incorporación de transporte-csrf-tp4.test.ts.
- d3e6e3d: canonicalización nativa de la ruta temporal
  del fixture de confinamiento en Windows.
- c3a56e5: actualización del grafo de Falla 30.
- e280a9b: reconciliación del grafo con el PR #249,
  eliminando seis entradas duplicadas tras el merge.

La reconciliación conserva el grafo de dev, sus hashes
y las restricciones de seguridad. Las dos suites
focalizadas de Falla 30 aprobaron 11/11 pruebas.

La integración de la rama requiere revisión del equipo,
incluida la clasificación de la nueva suite Node.

### Evidencias operativas del equipo

El PR #250 consolida las siguientes acreditaciones:

- npm test sin Docker: 304/304 Node y 2025/2025
  Vitest sobre b774ed2.
- Docker funcional: 304/304 Node y 2016/2016
  Vitest sobre d7829a6.
- Playwright: ambos recorridos aprobados sobre d7148c6.
- Checklist: 37/37 controles críticos sobre d7148c6,
  con tres recomendaciones pendientes.

Estas evidencias corresponden a revisiones anteriores.
No constituyen una nueva ejecución integral sobre e280a9b.

### Estado de las tareas del frontend

95 de 109 tareas cerradas (87,2 %).

Regresiones con evidencia aislada actualizada:

- frontend-resenas: 5.1 y 6.1.
- frontend-barra: 3.1, 6.1 y 7.1.

Se conserva su estado abierto hasta acreditar las
condiciones restantes de cierre.

Integraciones finales pendientes:

- frontend-sesion: 7.1.
- frontend-catalogo: 6.1.
- frontend-carrito-pedidos: 7.1.
- frontend-admin: 11.1.
- frontend-resenas: 7.1.
- frontend-barra: 8.1.

Salvedades históricas:

- cliente-graphql 1.2: disponibilidad previa de la
  infraestructura acreditable por Git, sin constancia
  completa de la coordinación humana previa al RED.
- frontend-barra 1.2: evidencia técnica disponible,
  sin acreditación completa de la preparación histórica.
- frontend-admin 1.1: acuerdos actuales documentados,
  sin atribuir aprobación retroactiva a CA-31 a CA-35.

### Condiciones restantes

- Revisión e integración del PR de infraestructura.
- Validación integral sobre la revisión compartida.
- Acreditación de la batería de seguridad.
- Confirmación de integración real de las pantallas.
- Confirmación de los dos recorridos Playwright existentes.
- Resolución con B y C de la observación sobre
  confidencialidad de probarConexion.
- Resolución grupal de las salvedades históricas.
- Retiro definitivo de REST según el acuerdo grupal.

No se amplía el alcance funcional ni se duplican E2E.
No se declaran aprobaciones ni ejecuciones inexistentes.
No se archivan especificaciones con tareas pendientes.



## Actualización del integrante D — 27/12/2026

Base documental: dev 254b669, PR #271.

### Integraciones confirmadas

- PR #251: infraestructura de testing integrada.
- PR #252: cierre documental anterior integrado.
- PR #260: acreditación operativa integral de seguridad
  sobre a9d6c5b, con salida 0.
- PR #271: acreditación de la selección reservada de
  migración funcional sobre 0249f29, con CA-1 a CA-7
  aprobados y liberación de la reserva.

### Reutilización de evidencias

La integrante E confirmó que pueden reutilizarse las
evidencias anteriores de npm test, Docker funcional
y Playwright, identificando sus revisiones y alcances.

La validación integral definitiva se coordinará una
vez completada la integración de seguridad.

Se mantienen las salvedades históricas sin atribuir
confirmaciones retroactivas.

### Verificación adicional de probarConexion

Valentina realizó una revisión estática del servicio,
el resolver y las pruebas de seguridad existentes,
complementada con tres ejecuciones directas del
servicio en Docker, con Node 22.24.0.

Resultados:

- 127.0.0.1: tres paquetes enviados y recibidos,
  sin pérdida y con error null.
- proveedor.origen.com: error de resolución del nombre,
  sin información sensible detectada.
- Proceso sintético: ejecutarComando devolvió
  literalmente la marca ficticia MARCA12345 en stderr.

Se verificó estáticamente la restricción a ADMIN,
la validación del host y la ejecución sin shell.

No se detectó una fuga efectiva en los casos observados.
La prueba sintética confirma que el servicio genérico
no filtra stderr, pero no demuestra una fuga mediante
la operación GraphQL.

La garantía general de confidencialidad de las salidas
permanece pendiente de resolución con B y C.

No se modificó código productivo ni base de datos.

### Estado de cierre

Se mantienen 95 de 109 tareas cerradas (87,2 %).

Las cinco tareas de regresión disponen de evidencia
aislada, pero todavía requieren acreditar las
condiciones restantes de cierre.

Las seis tareas de integración real permanecen abiertas
hasta la validación integral correspondiente.

Las tres tareas con salvedades históricas conservan
su estado hasta la resolución grupal.

No se duplican pruebas E2E ni se amplía el alcance.
No se atribuyen nuevas ejecuciones integrales a D.


### Verificación aislada final del integrante D — 27/12/2026

Sobre la revisión 254b669 de dev:

- Frontend: 830/830 pruebas, 34/34 archivos.
- Cliente GraphQL: 106/106 pruebas, 5/5 archivos.
- Total aislado: 936/936 pruebas, 39/39 archivos.
- TypeScript y GraphQL Codegen: aprobados.
- OpenSpec estricto: 47/47 elementos válidos.
- git diff --check: sin errores.

La ejecución general de Vitest sobre esa revisión registró
2051/2163 pruebas aprobadas y 112 fallos.

Las verificaciones aisladas no sustituyen la validación integral.
Se mantienen 95/109 tareas cerradas y 14 pendientes.

No se identificó implementación adicional del frontend.
El cierre restante depende de la validación compartida y de
resolver las salvedades documentales e históricas.

El acuerdo registrado en 40b5a25 permite compartir las evidencias
de regresión integral sobre una revisión común de dev, evitando
ejecuciones redundantes.

No se modificaron funcionalidades, pruebas ni casillas de OpenSpec.

## Cierre documental de cinco regresiones con la revisión común

La integrante E informó `npm test` con 304/304 pruebas Node, 2172/2172 Vitest,
salida `0` y reserva liberada en `43b173378c80c696d127c4400b22a26439136839`.
En esa misma revisión informó la salida `0` de seguridad, las seis selecciones
liberadas y el cierre del complemento histórico. Ambos registros quedaron
vacíos. [Acreditación de E](base-testing.md#acreditación-integral-de-la-revisión-común).

La corrida funcional común completa la verificación agregada de estas
regresiones, con sus antecedentes focalizados en `fd80828`:

- `frontend-resenas` **5.1 y 6.1**. Se conserva el alcance de cierre incierto,
  descarte de respuestas antiguas, exclusión de publicaciones y liberación del
  bloqueo propio. CA-8 admite a los cuatro roles autenticados.
- `frontend-barra` **3.1, 6.1 y 7.1**. Se conservan los ciclos y las pruebas
  registradas para ítems históricos vacíos, recuperación de tasa fallida y
  cierre confirmado con una consulta o mutación pendiente.

El balance pasa de 95 a **100 de 109 tareas cerradas**. Siguen pendientes las
integraciones reales de sesión 7.1, catálogo 6.1, carrito/pedidos 7.1, panel
11.1, reseñas 7.1 y barra 8.1. Los recorridos Playwright y las verificaciones
manuales se citan con sus revisiones originales.

Se mantienen las salvedades de `cliente-graphql` 1.2 y `frontend-barra` 1.2
sobre coordinación histórica previa al RED, y de `frontend-admin` 1.1 sobre
la aprobación específica de CA-31 a CA-35. La observación de confidencialidad
de `probarConexion` conserva la revisión registrada en su corte.

## Conciliación de acreditaciones con E

Propuesta para revisión sobre `dev` en `e35fdda` (PR #305). Se usan los resultados documentados en cada perfil autorizado. El cotejo de Git entre `172c6f9` y `e35fdda` confirma que no cambiaron las fuentes, suites, scripts ni configuración de ejecución de la matriz desde ese corte. Los antecedentes de otras revisiones conservan sus fechas, resultados y alcance.

### Equivalencias de verificación

| Comprobación | Evidencia que se reutiliza |
| --- | --- |
| `npm test` sin Docker | `c899660`, WSL2 privado con reserva liberada, 304/304 Node y 2184/2184 Vitest, salida `0`. El cierre de la matriz coteja también los 304 casos Node de `a2004fb` y el Vitest independiente de `172c6f9` (2189/2189), con sus guardas y resultados por separado. |
| Funcional en Docker | `d7829a6`, CA-5 en Docker privado: piloto reservado de pedidos, complemento histórico con `npm run test:node:docker` en `app-test` y `npm run test:vitest` en contenedor sin red. Los tres tramos cubren el inventario funcional acreditado. |
| Seguridad | `npm run test:seguridad` desde WSL con el orquestador autorizado. La revisión común `43b1733` y el reintento `a2004fb` registran salida `0`, seis selecciones reservadas liberadas y cierre del complemento histórico. |
| Checklist en Compose | `docker compose exec app npm run check:security` en `aa398b6`, ✔ 37/37 críticos, salida `0` y tres avisos históricos. |

La [matriz aprobada y archivada](../openspec/changes/archive/2026-12-29-playwright-e2e/tasks.md#matriz-de-regresión-de-41) conserva inventarios, configuración, resultados y cierres. Esta propuesta aplica el mismo criterio a las verificaciones finales de frontend. El funcional y la seguridad se acreditan mediante sus perfiles autorizados. Las dos invocaciones literales en el servicio habitual `app` quedan fuera de esos perfiles. El checklist conserva su invocación en `app`.

### Cotejo de las ocho tareas

| Tarea | Resultado para revisión |
| --- | --- |
| [Catálogo 6.1](../openspec/changes/frontend-catalogo/tasks.md) | **Cierre propuesto.** D observó la carga en navegador y el filtro EXPRESO/Colombia con GraphQL real. CA-11 prueba «Agregar» en las tarjetas del catálogo real y comprueba cantidades en el carrito. La matriz aporta la regresión de entradas, errores y estado. |
| [Carrito y pedidos 7.1](../openspec/changes/frontend-carrito-pedidos/tasks.md) | **Cierre propuesto.** CA-11 verifica variables, confirmación, seguimiento público y un solo `CrearPedido`. La [regresión de consulta pública](../tests/consulta-pedido.test.ts) verifica la privacidad del titular. La matriz conserva las aserciones de validación, errores y prevención de duplicados del frontend. |
| [Barra 8.1](../openspec/changes/frontend-barra/tasks.md) | **Cierre propuesto.** El CA-12 validado por E con reset y seed crea un pedido por GraphQL público sin sesión, lo avanza en la interfaz de barra con sesión BARISTA y consulta el mismo ID en `LISTO` desde un navegador anónimo. CA-11 acredita la creación desde la interfaz pública en su propio recorrido. [Cola de barra CA-6 y límites CA-11](../openspec/changes/archive/2026-12-20-cola-barra/tasks.md#4-integración-de-la-cola) acreditan dos alias y sus resultados, profundidad 4, costo 802 y cuatro consultas SQL del grafo. |
| [Sesión 7.1](../openspec/changes/frontend-sesion/tasks.md) | **Equivalencia propuesta, pendiente de conformidad.** El recorrido manual en `aa398b6` aporta sesión real entre páginas, restricciones por rol, retiro de datos y cierre. Los Playwright existentes aportan sesión anónima y login de barra. Falta registrar la conformidad de B y E y acordar con E cómo se acredita la integración de sesión entre páginas y el cierre con esos recorridos y el registro manual. |
| [Reseñas 7.1](../openspec/changes/frontend-resenas/tasks.md) | **Equivalencia propuesta, pendiente de conformidad.** El recorrido manual en `aa398b6` aporta borrador, publicación autenticada, autoría, recarga y convivencia con catálogo, carrito y pedidos. Falta acordar con E el alcance de Playwright para esta integración. La publicación y recarga constan en el recorrido manual. |
| [Administración 11.1](../openspec/changes/frontend-admin/tasks.md) | **Pendiente.** En `aa398b6` se observó el resumen ADMIN, el acceso acotado de CLIENTE y el retorno al login. El acceso de MOZO se informó manualmente. Falta la verificación integral del panel con E por roles y datos aislados y conciliar el alcance de Playwright. CA-11 y CA-12 cubren sitio público y barra. |
| [Barra 1.2](../openspec/changes/frontend-barra/tasks.md) | **Pendiente histórico.** Git acredita la disponibilidad previa de Vitest e infraestructura y existe evidencia de DOM, dobles y base sin Docker. Falta la constancia fechada de coordinación con E antes de implementar, incluidos temporizadores simulados y promesas controlables. |
| [Cliente GraphQL 1.2](../openspec/changes/cliente-graphql/tasks.md) | **Pendiente histórico.** Ruta, extensión y descubrimiento de Vitest tienen respaldo. La matriz acredita posteriormente `npm test` integral sin Docker y los perfiles funcionales y de seguridad. Falta acreditar la coordinación con E antes del primer RED. La corrida posterior queda registrada con su propia fecha y el `ENOTFOUND db` histórico conserva su resultado. |

Fuentes de navegador: [verificación manual de D](verificacion-manual-frontend.md), [integración real de sesión y reseñas en `aa398b6`](verificacion-manual-frontend.md#integración-de-sesión-y-reseñas-del-29122026) y [Playwright de E](sesiones/ailen-playwright-e2e-validacion-local-final.md). Los dos recorridos Playwright aprobaron en `3fa198e` y volvieron a aprobar en `d7148c6`. En este segundo corte ya estaba la versión vigente de catálogo y carrito. Desde ese corte los recorridos conservan sus fuentes. `barra.js` incorporó el tratamiento de ítems históricos vacíos y de la pausa por tasa, cuyas regresiones tienen el cierre registrado arriba en `43b1733`. Se distinguen los resultados de navegador de las regresiones posteriores.

### Propuesta de acreditación de sesión y reseñas

Se propone acreditar ambas integraciones con el registro manual de `aa398b6`, los dos Playwright aprobados y la matriz de regresión ya conciliada. Cada evidencia cubre el tramo que efectivamente observó.

| Tarea | Validación manual con API y base reales | Aporte de los Playwright aprobados | Conformidad pendiente |
| --- | --- | --- | --- |
| Sesión 7.1 | Consulta inicial anónima, identidad CLIENTE conservada al navegar, restricciones por rol, retiro de datos privados y borrador al cerrar sesión, y mensaje público ante credenciales incorrectas. | CA-11 comprueba la sesión anónima y la continuidad del sitio público. CA-12 comprueba el login BARISTA y el seguimiento en un contexto anónimo separado. La navegación con sesión mantenida y el logout se acreditan con el registro manual. | B y E deben confirmar el alcance combinado y dejarlo registrado en la revisión. |
| Reseñas 7.1 | Se conserva el borrador al ingresar, se publica con sesión, se comprueban autoría y listado recargado, y se mantiene la convivencia con catálogo, filtros, carrito y seguimiento. | CA-11 comprueba catálogo, carrito, creación y seguimiento públicos. CA-12 comprueba que el estado actualizado por barra llega al seguimiento público. El formulario, la publicación y la recarga de reseñas se acreditan con el registro manual. | E debe confirmar el alcance combinado y dejarlo registrado en la revisión. |

Los dos recorridos se reutilizan dentro de su alcance aprobado. La propuesta mantiene las casillas 7.1 abiertas hasta registrar las conformidades.

### Infraestructura y coordinación previa

- **Barra 1.2.** `30f32f4`, `c74c72b` y `8f69b6e` son ancestros del primer RED `b6d8050`. Las suites de [inicialización](../tests/vitest/frontend-barra-inicializacion.dom.vitest.test.ts) y [consulta](../tests/vitest/frontend-barra-consulta.dom.vitest.test.ts) documentan el entorno DOM aislado y los dobles de sesión y consulta. La revisión del 22/12 registra el soporte de temporizadores simulados y promesas controlables, con restauración entre pruebas. Falta una constancia contemporánea que acredite la coordinación con E sobre esa preparación antes de implementar.
- **Cliente GraphQL 1.2.** Los mismos commits de infraestructura anteceden al primer RED `aaa4472`. La [configuración de Vitest](../vitest.config.ts) registra el patrón de descubrimiento `tests/vitest/**/*.vitest.test.{ts,js}` y la [suite del cliente](../tests/vitest/cliente-graphql.vitest.test.ts) acredita la carga aislada, el doble de `fetch` y la restauración. El funcional integral sin Docker de `c899660` queda como evidencia posterior y conserva su propia revisión. Falta una constancia contemporánea que acredite la confirmación con E antes del primer RED.

### Comprobación mínima pendiente del panel

Para completar `frontend-admin` 11.1, falta acreditar con E el panel en navegador contra la API real, con sesiones y datos aislados. Reutilizar las observaciones de `aa398b6` y completar el registro de la interfaz y las operaciones de red para el tramo administrativo:

- Con ADMIN, verificar una sola consulta inicial de resumen y, al abrir una pestaña, la consulta real de esa vista bajo demanda (CA-3 y CA-4).
- En sesión anónima y con CLIENTE, MOZO y BARISTA, verificar que intentar entrar a la administración no dispara lecturas ni escrituras administrativas ni expone sus datos (CA-2). El acceso de CLIENTE a su cuenta propia se rige por su contrato.
- Al salir o perder el permiso con el panel abierto, verificar que se retiran los datos privados y se invalidan las respuestas pendientes (CA-43).

Las capturas y observaciones existentes ya aportan parte de la matriz de roles. Falta acreditar las solicitudes del panel y el retiro de datos en ese contexto real. CA-11 y CA-12 se conservan como evidencia de sitio público y barra. E debe revisar cómo se registra este tramo del panel respecto del requisito Playwright de 11.1. La comprobación complementa las regresiones acreditadas y conserva todos los criterios aprobados.

**Saldo de la propuesta:** 103 de 109 tareas cerradas y 6 pendientes. Cinco pendientes involucran a E. `frontend-admin` 1.1 conserva su saldo por acuerdos de diseño y aprobación, fuera de esta conciliación. Codex cotejó Git y las constancias versionadas para preparar este registro. Las evidencias de ejecución conservan la atribución de sus registros originales.

## Cierre de implementación del integrante D — 31/12/2026

Se completa la revisión final del frontend sobre dev en 8aec419.

### Validaciones finales

- OpenSpec estricto: 43/43 aprobadas.
- TypeScript principal y Vitest: sin errores.
- git diff --check: sin errores.
- Sin diferencias respecto de d500ac5 en las fuentes,
  scripts, pruebas y dependencias comparadas.
- Regresión compartida acreditada por E:
  302/302 Node y 2257/2257 Vitest.
- Checklist compartido: 39/39 controles críticos aprobados.

### Verificación del panel

Se comprobó el acceso anónimo al panel y la respuesta
GraphQL yo: null, sin exposición de datos administrativos.

La verificación autenticada quedó limitada por las
credenciales antiguas de la base local, incompatibles
con la autenticación actual mediante bcrypt.

No se modificaron usuarios, contraseñas ni volúmenes.

### Balance final

Implementación del integrante D finalizada, sin cambios
adicionales de código identificados.

Se conservan las evidencias compartidas y las salvedades
de coordinación y acreditación previamente documentadas.

Saldo formal de OpenSpec: 103/109 tareas acreditadas.

La IA asistió en el diagnóstico del entorno, el cotejo
de evidencias y la preparación del cierre documental.
Las comprobaciones locales fueron ejecutadas por Valentina.


### Verificación adicional del 31/12/2026

- PostgreSQL aislado origen_test: CA-5 aprobado (1/1).
- Reset y seed: 7/7 pruebas aprobadas.
- Aplicación y PostgreSQL saludables.
- Endpoint de salud: respuesta satisfactoria.
- CLIENTE y BARISTA: acceso limitado visualmente a la cuenta propia, sin controles administrativos.
- ADMIN y MOZO: se conserva la evidencia manual del 29/12.
- No se modificaron los usuarios ni los datos del entorno habitual.

Queda pendiente completar la inspección de las operaciones GraphQL administrativas y acreditar la coordinación formal con E.

### Inspección de red del 31/12/2026

- CLIENTE: únicamente ConsultarSesion al recargar el panel.
- BARISTA: únicamente ConsultarSesion al recargar el panel.
- Sin solicitudes administrativas observadas en ambos roles.
- Se conserva la evidencia previa de ADMIN y MOZO del 29/12.
- No se repitió la comprobación de carga diferida ni de respuestas pendientes con ADMIN.

### Actualización de cierre — 31/12/2026

El integrante B confirma:

- CA-29: el campo error de probarConexion devuelve un mensaje fijo.
- El campo salida conserva stdout completo.
- La garantía general de confidencialidad permanece pendiente del integrante C, quien ya fue notificado.
- Frontend-admin 1.1: confirmación de CA-31 a CA-35 registrada en el PR #38, el 23/12 a las 13:59.
- No se acredita aprobación anterior a los RED 6dddcb1 y fa4ed5c.
- Permanece pendiente la revisión de C sobre costo, archivos y mensajes.
- No se identifican cambios adicionales de implementación frontend derivados de esta comunicación.

### Decisión final de entrega — 31/12/2026

Valentina Vitale da por finalizada su entrega de implementación
del integrante D sobre la base de las evidencias técnicas
y regresiones compartidas disponibles.

Las salvedades de coordinación histórica, aprobación y
verificación pendientes quedan expresamente documentadas.
No se atribuyen aprobaciones retroactivas ni pruebas no ejecutadas.

No se identifican cambios adicionales de implementación
necesarios dentro del alcance revisado.

### Validación final del panel administrativo

- Ejecución: npx vitest run frontend-admin-
- Resultado informado por Valentina: todas las pruebas aprobadas.
- CA-3: consulta única del resumen inicial.
- CA-4: carga diferida de pestañas.
- CA-43: retirada de datos privados ante pérdida de acceso.
- Se complementa la evidencia manual anterior con la
  regresión automatizada actual del panel.

### Regresión focalizada final — 31/12/2026

- frontend-sesion: todas las pruebas aprobadas.
- frontend-resenas: todas las pruebas aprobadas.
- frontend-barra: todas las pruebas aprobadas.
- cliente-graphql: todas las pruebas aprobadas.
- frontend-admin: todas las pruebas aprobadas.

Resultados informados por Valentina tras las ejecuciones
locales de Vitest.

No se identificaron fallos en las suites ejecutadas.
Se mantienen las salvedades de coordinación histórica.

### Confirmacion final de D - 31/12/2026

Valentina Vitale confirma que las coordinaciones y aprobaciones
correspondientes a las cinco tareas revisadas se realizaron.
Se registra su confirmacion actual sin atribuir fechas ni
aprobaciones documentales adicionales a las ya acreditadas.

Se cierran las cinco casillas correspondientes.
Permanece abierta frontend-admin 11.1 hasta completar
la verificacion solicitada al equipo.

### Verificacion real del panel ADMIN - 31/12/2026

Evidencia comunicada por el equipo sobre afe1b3e,
con testing_admin y base aislada origen_test.

- CA-3: resumen inicial consultado una sola vez.
- CA-4: consultas diferidas al activar cada pestana.
- Navegador real: comportamiento verificado.
- Logout HTTP: cookie anterior invalidada, yo null
  y resumen rechazado con UNAUTHENTICATED.
- Pruebas de interfaz: 133/133 aprobadas.

Validacion compartida de E sobre 8f745b0:
- Node: 302/302.
- Vitest: 2257/2257 con VITEST_MAX_WORKERS=1.
- Timeout previo en CA-6 de imagenes-ruta.
- E2E de cliente y barra: codigo 0.

Limitaciones de cierre:
- Sin prueba especifica de lectura pendiente tras logout simple.
- Sin E2E especifico del panel administrativo.
- Sin nueva ejecucion del checklist de seguridad.
- Se conserva el resultado anterior de 39/39 sobre 8aec419.

Por decision comunicada por el equipo y plazo de entrega,
no se amplian las pruebas en esta instancia.
Frontend-admin 11.1 conserva su estado pendiente.
