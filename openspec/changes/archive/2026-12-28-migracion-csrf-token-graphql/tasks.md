## 1. Aprobaciones

- [x] 1.1 Validar estrictamente el cambio y revisar referencias y diferencias.
- [x] 1.2 Hacer el commit `spec: migración del token CSRF a GraphQL` con los cinco artefactos OpenSpec y la sustitución propuesta de la decisión 17 en decisiones.md. Abrir el PR exclusivamente documental hacia `dev` para revisión de B.
- [x] 1.3 Solicitar en el PR la revisión de B sobre la especificación, incluidos CA-24 a CA-32 y el contexto obligatorio, y la sustitución de la decisión 17. Verificar su aprobación y la integración del PR en `dev` antes de implementar tests o código. Coordinar con E las condiciones antes de ejecutar pruebas y con D el alcance de CA-30 antes de intervenir en el panel.

## 2. Campo GraphQL

- [x] 2.1 Antes de preparar o ejecutar CA-24 a CA-29, incluido el rojo, confirmar que E completó, integró y acreditó la infraestructura de testing conforme a la decisión 56. Revisar las garantías antes de cada ejecución.
- [x] 2.2 Escribir un test HTTP por criterio CA-24 anónimo, CA-25 token e identidad, CA-26 cookies, CA-27 A/B/A, CA-28 invalidación y vencimiento, CA-29 estabilidad. Usar SDL y resolvers reales. Incluir la suite en la selección acordada de seguridad.
- [x] 2.3 Registrar evidencia selectiva de los seis fallos por campo desconocido con aislamiento válido. Descartar fallos de infraestructura. Hacer commit exclusivo `test: consulta del token CSRF (rojo)` antes de implementar.
- [x] 2.4 Para CA-24 a CA-29 agregar solo el campo nullable al SDL y ejecutar npm run codegen. Revisar tipos generados.
- [x] 2.5 Para CA-24 a CA-29 declarar `csrfToken: string | null` obligatorio, proyectar usuario y token desde una única lectura y devolver ctx.csrfToken en Query. Completar el literal de tests/autorizacion.test.ts:64 con null y el de tests/vitest/helpers/doubles.ts:39-46 con el token de la sesión configurada o null. Preservar las aserciones y el orden de los callbacks. Permitir el GET solo durante la transición.
- [x] 2.6 Verificar el verde selectivo de CA-24 a CA-29 y el tipado estricto. Comprobar fixtures, yo y Apollo en entorno autorizado sin cambiar aserciones. Hacer commit separado `feat: consulta del token CSRF (verde)`. La evidencia selectiva no sustituye la verificación integral.

## 3. Consumidores y retiro

- [x] 3.1 Elaborar, aprobar e integrar por separado la ampliación TP4 del diseño, incluidos sesion-cookies CA-1 y CA-2. Seguir su TDD y verificar consumidores indirectos antes del retiro.
- [x] 3.2 Con D y las aprobaciones de frontend-admin y cliente-graphql, probar CA-30 con transporte observado y CA-31 con sesiones y archivos aislados. Registrar el rojo del panel y la situación real de la regresión del servidor en commit de tests.
- [x] 3.3 Para CA-30 integrar con D la validación de respuesta y token no vacío, las cancelaciones y el POST con cookies del mismo origen y X-CSRF-Token sin leer sid ni persistir el token. Para CA-31 verificar que el middleware vigente rechaza el cruce aunque el panel ignore el cambio de sesión. Verificar verde y guardar el cambio funcional por separado.
  - El recorrido reservado de CA-31 aprobó inicialmente en `2e48096`. Para CA-30 se informó verde inicial de 36/36 pruebas. Ambos criterios volvieron a aprobar en la regresión sobre `a9c8ecb`. [Constancia inicial de CA-31](../../../../docs/base-testing.md#acreditación-operativa-de-ca-31-de-la-migración-csrf-del-28122026)
- [x] 3.4 Comprobar que ningún consumidor requiere el GET. Probar CA-32 con y sin sesión y confirmar el rojo mientras exista. Hacer commit exclusivo de tests.
- [x] 3.5 Para CA-32 retirar solo el GET, verificar 404 y repetir CA-24 a CA-31. Hacer commit funcional en verde.

## 4. Cierre

- [x] 4.1 En entorno autorizado y aislado según decisión 56 ejecutar npm test, npm run test:seguridad y npm run check:security hasta confirmar verde y ✔. Verificar integración del panel con D y E.
- [x] 4.2 Documentar contrato y retiro, reconciliar referencias activas y validar estrictamente. Comprobar el retiro definitivo del GET como condición de cierre.
- [x] 4.3 Mantener las tareas sin marcar hasta ejecutar npm test en un entorno autorizado y confirmar el verde y la evidencia de cada tarea. Registrar resultados selectivos por separado. Para el marcado definitivo exigir también la verificación integral de 4.1.
- [x] 4.4 Archivar únicamente después de completar las tareas y todas las verificaciones exigidas.

### Evidencia de cierre

C comunicó la aprobación grupal de los PR #143 y #253 fuera de GitHub y el acuerdo metodológico de verde inicial aplicable a CA-30. E informó el RED de CA-32 en `1d8b20b`, con HTTP 401 y 200 frente al 404 esperado, salida 1 y cierre confirmado. El retiro del GET se implementó en `be10715` y `a9c8ecb` actualizó exclusivamente la huella.

E informó el GREEN de CA-32 y las regresiones CA-24 a CA-31 en `a9c8ecb`, con Node 8/8, CA-30 36/36, CA-31 aprobado con reserva liberada, salidas 0 y cierres confirmados. El PR #280 se integró en `1411fb6` con el mismo árbol. Las huellas informadas por E y las validaciones locales informadas para `1411fb6` constan en el informe de seguridad. Quedan pendientes las baterías integrales finales y el cotejo completo de aislamiento por caso. [Consolidación de C](../../../../SEGURIDAD-GRAPHQL.md#65-consolidación-documental-de-c-sobre-1411fb6)

### Revisión de cierre sobre `3579fa1`

Los resultados finales de PR #281 y la distinción entre evidencia histórica, resultados informados y extractos pendientes de verificación constan en el [informe de C](../../../../SEGURIDAD-GRAPHQL.md#66-cierre-documental-de-c-sobre-3579fa1).

| Tarea | Evidencia o condición pendiente |
|---|---|
| 1.1, 1.2 | Validación inicial y spec `e2235a2`, integrada por PR #143. |
| 1.3 | PR #143 y su aprobación grupal comunicada por C, integración previa a `cc02a26` y acreditación operativa posterior con E. Falta constancia de revisión específica de B y coordinación previa de CA-30 con D. |
| 2.1–2.6 | Infraestructura aislada acreditada en sus antecedentes. RED de seis casos `cc02a26`, implementación y GREEN `e4347d2` (PR #160), regresión de los seis criterios en `a9c8ecb` y typecheck local final informado. |
| 3.1 | PR #151, #219 y #225, con regresión reservada de consumidores antes del retiro acreditada en PR #260. La consolidación del delta de cookies sigue pendiente en adaptación TP4. |
| 3.2, 3.3 | Matriz TDD de frontend-admin, `eec4727` y PR #253. CA-30 registra verde inicial aprobado, 36/36. CA-31 acredita el rechazo con sesiones y archivos aislados en `2e48096`. Ambos volvieron a aprobar en `a9c8ecb`. |
| 3.4, 3.5 | Inventario activo sin consumidores del GET. RED `1d8b20b`, retiro `be10715` y GREEN `a9c8ecb`, con 404 con y sin sesión y regresiones CA-24 a CA-31. PR #280 integra el mismo árbol. |
| 4.1 | Integrales autorizadas de PR #281 y checklist de `3579fa1`. Integración del panel en `eec4727` y verificación del servidor con E en PR #280. |
| 4.2–4.4 | Condiciones de cierre detalladas abajo. |

### Cotejo sobre `9009f1f`

El verde integral se cotejó con los extractos y la acreditación de E en el PR #282. CA-31 mantiene la constancia propia de `2e48096` y las regresiones CA-24 a CA-32, la de `a9c8ecb`. [Cotejo de extractos](../../../../SEGURIDAD-GRAPHQL.md#66-cierre-documental-de-c-sobre-3579fa1)

C confirmó que B revisó y aprobó la especificación de migración CSRF antes de implementar y que C coordinó con D el alcance de CA-30 antes de intervenir en las pruebas del panel. La revisión y los acuerdos se acreditan por la confirmación de C sobre comunicaciones externas a GitHub. El historial acredita la integración de la spec y la decisión 17 en PR #143 (`9b5bfed`) antes de los tests de `cc02a26`. La coordinación operativa con E consta en las acreditaciones prevías. Esto completa 1.3.

| Pendiente | Evidencia faltante y alcance |
|---|---|
| 4.2 | Aplicar mediante OpenSpec el delta de cookies de adaptación TP4 que sustituye las referencias al GET en CA-1 y CA-2. La consolidación completa de adaptación requiere la base de `imagenes-ruta`, a cargo de su responsable. |
| 4.3 | Verificación integral y resultados selectivos conciliados. Falta confirmar el consolidado de 4.2. |
| 4.4 | Tras cerrar 4.2 y 4.3, consolidar via OpenSpec los requisitos de migración en la capacidad `sesion` ya existente, validar y archivar. |

### Cierre del 28/12/2026

**4.2.** La consulta sin argumentos `Query.csrfToken: String` devuelve el token existente de la sesión de la petición o `null` si falta una sesión válida. Comparte la lectura de `yo` y conserva el estado de la sesión. El GET transitorio se retiró en `be10715`. CA-32 exige 404 sin token tanto con sesión como sin ella. El inventario de `HEAD` en specs, fuentes y pruebas encontró únicamente las cuatro menciones en las dos pruebas negativas de CA-32. El delta conserva la referencia contractual al retiro.

Git confirma que `dev` integró la capacidad base `imagenes-ruta` en el PR #287 (`99cd1639e938c70c7019ea9fb250ec274b3d2a11`, merge `c4615127699222a2404029adca5b8d62423d4096`) y archivó adaptación TP4 en el PR #288 (`525627f4dc1562d94ccded71c788fe445be9646e`, merge `b68c5d6aeedb8ee20deddd3dfa25dd099b759651`). Se cotejó el requisito de cookies mal codificadas del delta archivado con la spec vigente. CA-1 y CA-2 consultan `csrfToken` por GraphQL y conservan `GET /api/auth/yo`. CA-3 a CA-9 mantienen su texto previo.

**4.3.** Las constancias selectivas y las integrales conservan sus revisiones y su alcance.

| Criterio | Comprobación | Evidencia selectiva |
|---|---|---|
| CA-24 | Consulta anónima y ausencia de alta de sesión | RED por campo desconocido en `cc02a26`, GREEN en `e4347d2` y regresión Node en `a9c8ecb`. |
| CA-25 | Token almacenado e identidad de la misma sesión | Mismo ciclo RED, GREEN y regresión Node. |
| CA-26 | Cuatro variantes de cookie inutilizable | Mismo ciclo RED, GREEN y regresión Node. |
| CA-27 | Alternancia entre sesiones A/B/A | Mismo ciclo RED, GREEN y regresión Node. |
| CA-28 | Sesiones destruidas y vencidas | Mismo ciclo RED, GREEN y regresión Node. |
| CA-29 | Dos lecturas sin renovar ni modificar la sesión | Mismo ciclo RED, GREEN y regresión Node. |
| CA-30 | Consulta y envío en el panel, cancelaciones y descarte del token | Verde inicial acordado, 36/36, y regresión Vitest 36/36 en `a9c8ecb`. |
| CA-31 | Rechazo del token ajeno y aceptación del propio en la subida | Acreditación reservada inicial en `2e48096` y regresión en `a9c8ecb`, aprobada y con reserva liberada. |
| CA-32 | GET retirado con y sin sesión | RED en `1d8b20b`, 401 y 200 frente a 404, salida 1. GREEN en `a9c8ecb`, dos 404 sin token, incluidos en Node 8/8 con CA-24 a CA-29, salida 0. E confirmó ambos cierres. |

Git confirmó que el merge `1411fb6` del PR #280 tiene el mismo árbol que `a9c8ecb`. El alcance selectivo y las huellas siguen atribuidos a E. La verificación integral de 4.1 se acredita en `43b1733` (PR #281), con funcional Node 304/304 y Vitest 2172/2172, y seguridad con seis selecciones reservadas y complemento histórico de 20 archivos, ambas baterías con salida 0 y cierre confirmado. El PR #282 integró la constancia cotejada con los extractos saneados. El checklist 37/37 corresponde a la validación local informada sobre `3579fa1`. [Cotejo de C](../../../../SEGURIDAD-GRAPHQL.md#66-cierre-documental-de-c-sobre-3579fa1)

**4.4.** El delta aprobado agrega a `sesion` dos requisitos y CA-24 a CA-32. La comparación con Git conserva el propósito y los requisitos anteriores completos, incluidos CA-1 a CA-23 y CA-66 a CA-71 de adaptación TP4. OpenSpec estricto aprobó el cambio y las 20 capacidades vigentes antes del archivado.
