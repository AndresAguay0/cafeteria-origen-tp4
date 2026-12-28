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
  - El recorrido reservado de CA-31 aprobó inicialmente en `2e48096`. Para CA-30 se informó verde inicial de 36/36 pruebas. Ambos criterios volvieron a aprobar en la regresión sobre `a9c8ecb`. [Constancia inicial de CA-31](../../../docs/base-testing.md#acreditación-operativa-de-ca-31-de-la-migración-csrf-del-28122026)
- [x] 3.4 Comprobar que ningún consumidor requiere el GET. Probar CA-32 con y sin sesión y confirmar el rojo mientras exista. Hacer commit exclusivo de tests.
- [x] 3.5 Para CA-32 retirar solo el GET, verificar 404 y repetir CA-24 a CA-31. Hacer commit funcional en verde.

## 4. Cierre

- [x] 4.1 En entorno autorizado y aislado según decisión 56 ejecutar npm test, npm run test:seguridad y npm run check:security hasta confirmar verde y ✔. Verificar integración del panel con D y E.
- [ ] 4.2 Documentar contrato y retiro, reconciliar referencias activas y validar estrictamente. Comprobar el retiro definitivo del GET como condición de cierre.
- [ ] 4.3 Mantener las tareas sin marcar hasta ejecutar npm test en un entorno autorizado y confirmar el verde y la evidencia de cada tarea. Registrar resultados selectivos por separado. Para el marcado definitivo exigir también la verificación integral de 4.1.
- [ ] 4.4 Archivar únicamente después de completar las tareas y todas las verificaciones exigidas.

### Evidencia de cierre

C comunicó la aprobación grupal de los PR #143 y #253 fuera de GitHub y el acuerdo metodológico de verde inicial aplicable a CA-30. E informó el RED de CA-32 en `1d8b20b`, con HTTP 401 y 200 frente al 404 esperado, salida 1 y cierre confirmado. El retiro del GET se implementó en `be10715` y `a9c8ecb` actualizó exclusivamente la huella.

E informó el GREEN de CA-32 y las regresiones CA-24 a CA-31 en `a9c8ecb`, con Node 8/8, CA-30 36/36, CA-31 aprobado con reserva liberada, salidas 0 y cierres confirmados. El PR #280 se integró en `1411fb6` con el mismo árbol. Las huellas informadas por E y las validaciones locales informadas para `1411fb6` constan en el informe de seguridad. Quedan pendientes las baterías integrales finales y el cotejo completo de aislamiento por caso. [Consolidación de C](../../../SEGURIDAD-GRAPHQL.md#65-consolidación-documental-de-c-sobre-1411fb6)

### Revisión de cierre sobre `3579fa1`

Los resultados finales de PR #281 y la distinción entre evidencia histórica, resultados informados y extractos pendientes de verificación constan en el [informe de C](../../../SEGURIDAD-GRAPHQL.md#66-cierre-documental-de-c-sobre-3579fa1).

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

El verde integral se cotejó con los extractos y la acreditación de E en el PR #282. CA-31 mantiene la constancia propia de `2e48096` y las regresiones CA-24 a CA-32, la de `a9c8ecb`. [Cotejo de extractos](../../../SEGURIDAD-GRAPHQL.md#66-cierre-documental-de-c-sobre-3579fa1)

C confirmó que B revisó y aprobó la especificación de migración CSRF antes de implementar y que C coordinó con D el alcance de CA-30 antes de intervenir en las pruebas del panel. La revisión y los acuerdos se acreditan por la confirmación de C sobre comunicaciones externas a GitHub. El historial acredita la integración de la spec y la decisión 17 en PR #143 (`9b5bfed`) antes de los tests de `cc02a26`. La coordinación operativa con E consta en las acreditaciones prevías. Esto completa 1.3.

| Pendiente | Evidencia faltante y alcance |
|---|---|
| 4.2 | Aplicar mediante OpenSpec el delta de cookies de adaptación TP4 que sustituye las referencias al GET en CA-1 y CA-2. La consolidación completa de adaptación requiere la base de `imagenes-ruta`, a cargo de su responsable. |
| 4.3 | Verificación integral y resultados selectivos conciliados. Falta confirmar el consolidado de 4.2. |
| 4.4 | Tras cerrar 4.2 y 4.3, consolidar via OpenSpec los requisitos de migración en la capacidad `sesion` ya existente, validar y archivar. |
