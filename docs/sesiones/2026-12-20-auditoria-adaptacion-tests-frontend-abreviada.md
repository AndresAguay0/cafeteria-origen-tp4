# Export abreviado — auditoría de adaptación de tests frontend

## Solicitud original
Realizar una auditoría técnica y documental de los siguientes commits, solicitada por el integrante B:

- de440f4
- bbfe31a
- 0dd68d6
- da287bf

Revisar AGENTS.md, decisiones.md, el historial de Git, las especificaciones OpenSpec y las evidencias de uso de IA correspondientes.

Para cada commit:

1. Inspeccionar el diff completo y los archivos afectados.
2. Identificar las pruebas, mocks y aserciones modificadas.
3. Recuperar las especificaciones y decisiones vigentes antes del commit, utilizando el historial de Git.
4. Determinar si existía respaldo contractual previo y distinguirlo de una aclaración posterior.
5. Evaluar si se conservó, amplió o redujo la cobertura original.
6. Distinguir adaptaciones legítimas de mocks y transporte HTTP/GraphQL de modificaciones de comportamiento esperado.
7. Identificar posibles cambios de pruebas destinados únicamente a hacerlas pasar.
8. Revisar los documentos de evidencia disponibles para comprobar aprobaciones humanas y trazabilidad SDD/TDD.

Clasificar cada commit como:
- Justificado.
- Justificado parcialmente.
- Requiere aclaración contractual.
- Requiere corrección.
- Evidencia insuficiente.

Fundamentar cada conclusión con archivos, criterios de aceptación, referencias y commits concretos.

Proponer acciones correctivas únicamente cuando exista una discrepancia demostrable.

No asumir que modificar una prueba constituye por sí mismo un incumplimiento de TDD.
No atribuir intenciones sin evidencia.
No modificar archivos, pruebas, código ni especificaciones.
No revertir commits.
No realizar commits ni push.

Entregar un informe de auditoría y detenerse para revisión manual.

## Metodología de auditoría (fragmento literal)
Voy a reconstruir el contexto vigente en cada commit y comparar cada cambio de pruebas con el contrato que existía entonces. Solo haré lecturas de Git y documentos; no modificaré el repositorio.

## Informe y clasificaciones (fragmento literal)
# Informe de auditoría

**Alcance:** revisión de los diffs, los contratos OpenSpec vigentes en sus commits padre, `decisiones.md`, `AGENTS.md` y la evidencia documental disponible en el repositorio. No se modificó ningún archivo ni se ejecutaron pruebas.

## Resumen

| Commit | Clasificación |
|---|---|
| `de440f4` | Justificado parcialmente |
| `bbfe31a` | Justificado |
| `0dd68d6` | Justificado parcialmente |
| `da287bf` | Justificado |

## Hallazgos por commit

### `de440f4` — Adaptación de mocks de sesión

**Conclusión: Justificado parcialmente.**

El commit cambia cuatro pruebas DOM. Añade respuestas simuladas para `ObtenerCatalogo` con los campos y valores GraphQL, y conserva la función `consultar` para las demás operaciones. En una prueba también elimina una respuesta REST de productos ya obsoleta. Añade una aserción que identifica la consulta inicial como `ConsultarSesion`.

La adaptación es compatible con CA-1 de `frontend-sesion`: inicializar sesión mediante una única consulta `ConsultarSesion`. También encaja con CA-24, que requiere conservar el catálogo, filtros, carrito y otros estados públicos durante cambios de sesión. Distinguir `ObtenerCatalogo` evita que respuestas del mock destinadas a `yo` se consuman por una operación de catálogo. Los cambios inspeccionados no eliminan las comprobaciones existentes de privacidad, permisos, publicación, carrito o concurrencia.

Hay, sin embargo, una discrepancia documental: la justificación del commit dice que conserva las aserciones de «publicación», pero el mock añadido no simula la integración de publicación. En `frontend-sesion` CA-17, vigente entonces, el POST REST heredado todavía debía permanecer bloqueado. La publicación GraphQL estaba definida en el change de `frontend-resenas`, pero el alcance de ese contrato no prueba por sí solo que estas cuatro pruebas la cubran. No es una discrepancia demostrable de comportamiento; queda sin verificar esa afirmación concreta de la descripción del commit.

**Acción correctiva:** documentar qué aserciones concretas de publicación se consideraron preservadas o corregir la descripción del commit si fue imprecisa.

### `bbfe31a` — Comprobación de publicación automática (CA-24)

**Conclusión: Justificado.**

El test deja de prohibir cualquier POST y cualquier consulta GraphQL cuyo documento contenga “reseña” o “comentario”. En su lugar, comprueba que no se envíe POST a `/api/comentarios` ni se ejecute el campo `crearResena`. Es una reducción de restricciones del test, no una eliminación de la protección contractual relevante.

El CA-24 de `frontend-sesion`, vigente antes del commit, prohíbe publicar automáticamente el borrador. El CA-11 y CA-12 de `frontend-resenas` permiten la publicación GraphQL solo por acción expresa y prohíben el fallback REST. Por eso, rechazar todas las consultas GraphQL era más amplio que el contrato, mientras que comprobar la mutación concreta y la ruta REST indicada preserva la intención de CA-24 y el relevo seguro.

El commit no cambia el resultado esperado de la publicación; acota qué tráfico cuenta como publicación. La evidencia del mensaje de commit declara resultados de Vitest y TypeScript, aunque no encontré un registro documental separado de aprobación humana para este ajuste.

### `0dd68d6` — Adaptación de CA-17 al relevo GraphQL de reseñas

**Conclusión: Justificado parcialmente.**

El cambio permite la publicación tras una sesión autenticada, prepara una respuesta de `crearResena` y verifica la operación `PublicarResena` junto con sus variables `{ texto, puntaje }`. Para la sesión anónima, conserva la expectativa de que no haya publicación, que el botón esté deshabilitado y que el borrador permanezca.

La adaptación es coherente con `frontend-resenas` CA-8 y CA-11, que ya autorizaban publicar por acción expresa con cualquier rol autenticado y especificaban la mutación GraphQL sin autor. También se alinea con CA-12, que limita la publicación a GraphQL y prohíbe el fallback REST.

El contrato vigente de `frontend-sesion` CA-17, sin embargo, todavía decía que el POST REST heredado debía estar bloqueado “hasta el relevo por frontend-resenas”. El cambio elimina del nombre de una aserción la referencia al bloqueo REST y empieza a probar el relevo, pero el CA-17 no se actualizó en el commit. Las dos specs no están plenamente sincronizadas. La existencia previa de CA-8/CA-11 en `frontend-resenas` respalda el comportamiento GraphQL; la aclaración textual de CA-17 solo aparece después en el historial, así que no debe contarse como respaldo contractual previo.

**Acción correctiva:** actualizar CA-17 de `frontend-sesion` con el relevo ya autorizado por `frontend-resenas`, citando el cambio de contrato y su aprobación. No hay evidencia suficiente para concluir que el comportamiento implementado sea incorrecto.

### `da287bf` — Alineación de CA-20 con especificación

**Conclusión: Justificado.**

El commit cambia el nombre del test para describir recuperación de ediciones solo tras confirmar la misma cuenta. Cambia también dos expectativas: después de la reconfirmación, el formulario muestra la edición pendiente —«Otra opinión» y puntaje 2— en vez del borrador protegido original. La comprobación de que no hubo publicaciones se conserva.

El CA-20 de `frontend-resenas`, recuperado desde el padre del commit, ya especificaba que, al confirmar la misma cuenta, se recupera el borrador aplicando únicamente los campos editados. La expectativa nueva corresponde a ese contrato. El commit no reduce la comprobación de privacidad entre cuentas ni autoriza publicación automática.

El respaldo contractual es previo: la especificación se había actualizado en `97c5b5f` el 19 de diciembre y `da287bf` la sigue cronológicamente. Por tanto, no depende de una aclaración posterior.

## Trazabilidad y evidencia

`AGENTS.md` exige SDD/TDD y revisión de las pruebas, pero también prohíbe modificar pruebas para hacerlas pasar. Ninguno de estos diffs permite concluir por sí solo que se incumplió esa regla: dos commits adaptan mocks y transporte, uno estrecha una prohibición más amplia que el contrato, y otro alinea expectativas con CA-20.

Los commits incluyen coautoría de Codex y descripciones de cambios, pero eso no acredita por sí mismo aprobación humana. En los documentos de sesión consultados no encontré evidencia específica que vincule los cuatro hashes con una aprobación humana de cada ajuste. `da287bf` sí tiene respaldo contractual previo verificable; para `0dd68d6`, el contrato previo de `frontend-resenas` respalda el relevo GraphQL, aunque queda la inconsistencia de CA-17 en `frontend-sesion`.

La revisión queda lista para revisión manual.

## Autorización para guardar el informe
Guardar el informe de auditoría previamente realizado y aprobado por el equipo en docs/auditoria-adaptacion-tests-frontend.md.

Conservar los hallazgos, las clasificaciones, las referencias contractuales y las recomendaciones.

No modificar código, pruebas ni especificaciones.
No realizar commits ni push.
Detenerse para revisión manual.

## Revisión final solicitada
Realizar la revisión final de docs/auditoria-adaptacion-tests-frontend.md.

Aplicar únicamente los siguientes ajustes documentales:

- En de440f4, recomendar una aclaración documental sobre las aserciones de publicación, sin modificar commits históricos.
- En 0dd68d6, verificar si CA-17 de frontend-sesion fue sincronizado posteriormente. Registrar su estado actual y la referencia correspondiente, distinguiéndola del contrato vigente al momento del commit.
- Registrar la aprobación del equipo para documentar esta auditoría.
- Aclarar que durante la revisión no se modificaron código, pruebas ni especificaciones y no se ejecutaron tests.

Conservar las cuatro clasificaciones y los hallazgos originales.

No modificar otros archivos.
No realizar commits ni push.
Ejecutar git diff --check.
Detenerse para revisión manual.

## Aclaraciones finales verificadas (fragmentos literales del informe vigente)
**Recomendación documental:** aclarar qué aserciones concretas de publicación se consideraron preservadas. La aclaración debe quedar en este informe o en documentación posterior; no requiere ni propone modificar commits históricos.

**Estado actual verificado:** el historial de `openspec/changes/frontend-sesion/specs/frontend-sesion/spec.md` llega a `f319ca6` (`spec: aclarar integracion de frontend-sesion con frontend-admin`, 2026-12-20). Ese commit ajustó CA-16 y agregó la aclaración de integración con `frontend-admin`; CA-17 permanece sin cambios y conserva el texto de bloqueo del POST REST “hasta el relevo por frontend-resenas”. Por lo tanto, no se encontró una sincronización posterior de CA-17. Esta referencia actual no cambia la evaluación del contrato vigente al momento de `0dd68d6`.

El equipo aprobó documentar esta auditoría en este archivo. Esa aprobación cubre el registro de los hallazgos y recomendaciones; no se interpreta como aprobación retroactiva de los cuatro commits auditados.

Durante esta revisión no se modificaron código, pruebas ni especificaciones y no se ejecutaron tests.

## Cierre
La revisión queda lista para revisión manual.

## Referencias documentales citadas

- `AGENTS.md`
- `decisiones.md`
- `openspec/changes/frontend-sesion/specs/frontend-sesion/spec.md`
- `openspec/changes/frontend-resenas/specs/frontend-resenas/spec.md`
- `openspec/changes/frontend-resenas/specs/frontend-resenas/spec.md` — CA-8, CA-11 y CA-12.
- `97c5b5f` — aclaración previa de privacidad y recuperación del borrador.
- `f319ca6` — aclaración de integración con frontend-admin; CA-17 quedó sin cambios.