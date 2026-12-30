# Tareas de carrito y pedidos

Cada criterio requiere al menos una prueba cuyo nombre cite su CA-N. Reutilizar pruebas existentes y conservar las regresiones verdes desde el inicio. Registrar qué comportamiento nuevo falla realmente, sin inducir fallos ni contar problemas del entorno como rojo. No repetir las pruebas del cliente GraphQL o del servidor. Separar `test:` (rojo) y `feat:` (verde) en commits autorizados con trailer del agente. Nunca modificar un test para que pase. Si está equivocado, corregir antes la especificación en un commit propio. Ejecutar `npm test` antes de cerrar cada tarea de implementación.

## 1. Preparación

- [x] 1.1 Verificar la aprobación del PR de esta especificación y coordinar con E Vitest, DOM y aislamiento. Registrar la línea de base de `npm test` sin Docker y los tres comandos de `AGENTS.md`.
  - Revisión documental del 22/12/2026: Cierre documental de preparación. La aprobación de la spec figura en el PR #34 (`a9b971e`), ancestro del RED `1d218f6`. E confirma Vitest, DOM y aislamiento. La línea de base común de infra-testing acredita `npm test` sin Docker (64/64); se conservan debajo la ejecución local posterior bloqueada por `ENOTFOUND` y los tres comandos Docker históricos (506 Vitest, 123 Node, 120 seguridad y 37 controles). El cierre usa la base original como antecedente de preparación: no declara resuelto aquel bloqueo local ni valida nuevamente la integración. Confirmación de Ailén Villalba (E) a las 01:28; ampliación a las 03:44, comunicadas por Valentina en esta revisión. Es una confirmación posterior a los ciclos RED, no una coordinación previa. Véanse las fuentes y los límites en [Preparación y coordinación](../../../docs/cierre-frontend-integrante-d.md#preparación-y-coordinación).
  - Validación del entorno local: `npm test` sin Docker aprobó 506/506 pruebas Vitest, pero Node Test Runner quedó bloqueado por la resolución del host `db` (`ENOTFOUND`). Se clasificó como fallo de entorno, no como RED funcional.
  - Se reconstruyó la imagen Docker, se corrigió la autenticación de PostgreSQL y se preparó la base aislada `origen_test`, conservando los mínimos privilegios de `origen_app`.
  - `docker compose exec -e DB_NAME=origen_test app npm test`: código de salida 0, 506 pruebas Vitest y 123 pruebas Node.
  - `docker compose exec -e DB_NAME=origen_test app npm run test:seguridad`: 120/120 aprobadas.
  - `docker compose exec -e DB_NAME=origen_test app npm run check:security`: 37/37 controles críticos cubiertos. Pendientes tres controles recomendados: AUTH-13, AUTH-15 y CFG-05.
- [x] 1.2 Documentar el acuerdo con A sobre el caso de ausencia y el alcance del contrato vigente; enlazar la aprobación y el mapa de regresiones a conservar.
  - Cierre documental del 22/12/2026: A confirmó explícitamente `pedido: null` sin errores ante pedido inexistente o ID fuera de dominio, conforme a `consulta-pedido` CA-4/CA-5. El frontend valida el ID localmente y trata `NOT_FOUND` de forma diferenciada; se documenta la diferencia con la consigna y su justificación. A autorizó la revisión SDD separada del requisito transitorio de catálogo, sin aprobar por anticipado un cambio contractual. Aprobación [PR #83](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/83), commit `fd2ee44`, integración `f8cdeba`; implementación [PR #89](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/89), commits `fd54590` y `7f64687`. El [mapa de regresiones](../frontend-catalogo/design.md#correspondencia-de-pruebas-al-sustituir-el-post) especifica qué casos conservar/adaptar. Se comprobó el resultado histórico: `npm test` en Docker con `DB_NAME=origen_test`, salida 0, 536 Vitest y 123 Node; seguridad 120/120 y checklist 37/37. Esta evidencia histórica no representa una ejecución actual.

## 2. Carrito y persistencia

- [x] 2.1 Rojo — CA-1, CA-2, CA-3, CA-4, CA-5, CA-6. Recargar almacenamiento válido, mixto, ilegible e inaccesible. Probar IDs equivalentes, límites, edición, eliminación y descarte explícito. Registrar fallos y regresiones existentes. Incluir duplicados con IDs numéricos y textuales que sumen hasta 20 y más de 20, precios cero, negativos, no finitos o textuales y fallo de escritura en `localStorage`.
  - RED `1d218f6`. De 36 pruebas nuevas, siete pasaron desde el inicio. Vitest registró 307 aprobadas y 29 fallos por límites, recuperación del almacenamiento y bloqueo de envíos inválidos.
  - RED `caad893`. Tres pruebas adicionales de CA-6 con el GREEN en curso. Pasaron 337 y fallaron dos por persistir campos privados y mantener un aviso de validación después de resolver los duplicados.
  - RED `25cf599`. Otras 19 pruebas de CA-6 con el GREEN en curso. Pasaron 346 y fallaron 12 por datos anidados que se volvían a guardar (9) y avisos del servidor que se borraban al editar (3).
- [x] 2.2 Verde — CA-1, CA-2, CA-3, CA-4, CA-5, CA-6. Preservar datos recuperables, permitir corregir o quitar entradas y bloquear envíos inválidos. Verificar persistencia, límites y estimaciones tras recargar. Comprobar la resolución explícita de duplicados sin pérdida silenciosa, el bloqueo hasta corregirlos, la exclusión de precios inválidos y el aviso con conservación de la edición en memoria si falla el guardado.
  - GREEN de CA-1 a CA-6. Se verificaron la persistencia de los campos permitidos, la recuperación de líneas dañadas, los límites, la resolución de duplicados y la independencia de los avisos de validación, almacenamiento y servidor. Se mantuvo el contrato REST vigente.
  - El ciclo incorporó 58 pruebas. GREEN `c3b9331`. Vitest aprobó 358/358 en 28 archivos. TypeScript, OpenSpec estricto y `git diff --check` pasaron sin errores.
  - La regresión acumulada posterior aprobó `npm test` dentro de Docker con la base aislada `origen_test`. Se completaron también las pruebas de seguridad y el checklist de controles críticos. La integración real permanece pendiente en 7.1.

## 3. Validación previa

- [x] 3.1 Rojo — CA-7, CA-8, CA-9, CA-10, CA-11. Forzar envío sin pasar por controles visuales. Cubrir rango de líneas, cantidades, IDs de tipos inesperados y formatos ambiguos, mesa y nombre opcionales. Comprobar las llamadas evitadas.
  - RED `91dd6ac`. Se agregaron 51 pruebas DOM con envío directo en `frontend-carrito-pedidos-validacion.dom.vitest.test.ts`. Pasaron las 358 anteriores y 32 nuevas, incluidas las ocho de CA-7 y las 22 compatibles de CA-8. Fallaron 19 por validación de mesa (11), nombre (6) y retiro (2). TypeScript sin errores.
  - Para completar CA-8, tras la aprobación del [PR documental #83](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/83) y al sustituir el POST, verificar el rechazo desde 2147483648 y el envío de IDs textuales. En ese RED adaptar también los dobles y expectativas REST de este archivo para comprobar las variables y los opcionales omitidos sin perder los casos de validación.
- [x] 3.2 Verde — CA-7, CA-8, CA-9, CA-10, CA-11. Validar el conjunto completo, normalizar solo valores admitidos y omitir opcionales vacíos. Verificar límites inclusivos y conservación del carrito y formulario.
  - GREEN de la validación local de CA-7, CA-9, CA-10 y CA-11 y de la parte de CA-8 compatible con REST. Se revalida el carrito completo, se prepara mesaId numérico de 1 a 20 y se recorta el nombre antes de limitarlo a 100 caracteres. Se omiten los campos vacíos y se informa el retiro por barra. Los fallos locales conservan carrito y formulario.
  - El servicio REST exige mesa y cliente no vacíos. Mientras siga activo, se envía mesa como texto y productoId como entero seguro positivo. Si falta un opcional se explica la limitación sin emitir un POST inválido. La creación efectiva sin ambos datos o con solo uno, la verificación de variables GraphQL y el límite SERIAL quedan pendientes del cambio de transporte.
  - GREEN `54b4acb`. Vitest aprobó 409/409 pruebas en 29 archivos. TypeScript, OpenSpec estricto y `git diff --check` sin errores.
  - La regresión acumulada posterior aprobó `npm test` con base aislada, las 120 pruebas de seguridad y los 37 controles críticos del checklist. Las tareas 3.1 y 3.2 siguen abiertas por la cobertura e implementación pendientes del contrato GraphQL.

## 4. Creación y concurrencia

- [x] 4.1 Rojo — CA-12, CA-13, CA-14, CA-15. Con la transición SDD aprobada, verificar ante el cliente simulado la operación, selección, variables mínimas y las cuatro combinaciones públicas. Registrar el fallo real del nuevo transporte y de envíos concurrentes. Justificar la sustitución de la expectativa REST en el PR.
- [x] 4.2 Verde — CA-12, CA-13, CA-14, CA-15. Usar CrearPedido y bloquear intentos y ediciones simultáneas. Verificar una única llamada, ausencia del POST anterior y restauración de controles.

## 5. Confirmaciones y errores

- [x] 5.1 Rojo — CA-16, CA-17, CA-18, CA-19, CA-20. Variar por separado ID, estado, total y mesa ausentes o inválidos. Probar ambos éxitos, rechazos con código, incertidumbre, marcado en texto y fallo de limpieza de `localStorage` tras confirmar, por separado para mesa y retiro. Registrar los resultados.
  - RED `e8e1b18`. Se incorporaron 19 pruebas DOM de confirmación y errores compatibles con el contrato REST vigente, correspondientes a CA-16, CA-19 y CA-20.
  - Vitest registró 489 aprobadas y 17 fallos reales por confirmaciones incompletas, pérdida del carrito y ausencia de advertencias. TypeScript sin errores.
  - Queda pendiente completar la cobertura del contrato GraphQL, incluyendo CA-17 y CA-18, los opcionales, las confirmaciones estrictas y los errores propios del nuevo transporte.
- [x] 5.2 Verde — CA-16, CA-17, CA-18, CA-19, CA-20. Aplicar limpieza idéntica tras éxitos válidos, conservar el ID y verificar la advertencia de duplicación sin reintentos. Comprobar texto seguro y conservación de los datos al fallar. Para mesa y retiro con limpieza persistente fallida, comprobar confirmación visible, carrito en memoria vacío, formulario y resumen restablecidos y advertencia de posible reaparición sin rechazo ni reenvío.
  - GREEN `4bee6a0`. Se implementó la validación de confirmaciones REST, la conservación del carrito y formulario ante errores, los mensajes mediante `textContent`, la advertencia de posible duplicación y el aviso ante fallos de limpieza del almacenamiento.
  - Vitest aprobó 506/506 pruebas en 31 archivos. OpenSpec estricto aprobado.
  - La regresión acumulada dentro de Docker aprobó `npm test`, las 120 pruebas de seguridad y los 37 controles críticos del checklist.
  - La tarea permanece abierta hasta completar la migración a GraphQL y verificar todos los criterios CA-16 a CA-20.

## 6. Seguimiento público

- [x] 6.1 Rojo — CA-21, CA-22, CA-23, CA-24. Simular detalle histórico, cinco estados, ausencia, ID inválido y rechazos. Resolver consultas consecutivas en orden inverso con datos, null y errores, incluso para el mismo ID. Registrar fallos. Cubrir detalle incompleto, inválido o con ID distinto e `INTERNAL_SERVER_ERROR`. En casos separados, editar el ID o completar uno nuevo tras crear un pedido mientras una consulta sigue pendiente. Resolverla con datos, null y rechazo obsoletos, incluso sin una nueva consulta.
  - RED `0e86dbc`. Los 409 casos previos pasaron. Fallaron las 78 pruebas nuevas por ausencia del seguimiento manual. Incluyen una regresión de CA-20, dos de CA-21, seis de CA-22, catorce de CA-23 y 55 de CA-24. Se controlaron las promesas del cliente simulado y se verificó la selección contra el SDL.
- [x] 6.2 Verde — CA-21, CA-22, CA-23, CA-24. Integrar ConsultarPedido manual. Verificar selección mínima, privacidad, importes históricos, detalle identificado y descarte de respuestas obsoletas sin afectar el carrito. Comprobar aviso seguro y conservación del detalle identificado ante datos inválidos o errores vigentes. Verificar que ambas formas de cambiar el ID invalidan la consulta sin iniciar otra y que ninguna respuesta antigua altera el detalle, aviso o indicador de carga.
  - GREEN de seguimiento independiente del transporte de creación. Se verificaron las consultas públicas manuales, los importes históricos, los cinco estados, la ausencia, los errores y el descarte de respuestas obsoletas incluso al repetir el número. CA-20 se verificó en carrito, avisos y detalle. La confirmación REST actual completa el número sin consultar. Al migrar, adaptar el doble de creación de `frontend-carrito-pedidos-seguimiento.dom.vitest.test.ts` y conservar las pruebas de invalidación.
  - GREEN `6354973`. Vitest aprobó 487/487 pruebas en 30 archivos, TypeScript y OpenSpec estricto sin errores. En Edge con respuestas simuladas se probó agregar, confirmar por REST y consultar manualmente el pedido en dos anchos de ventana.
  - La regresión acumulada posterior aprobó `npm test` dentro de Docker con base aislada, las pruebas de seguridad y el checklist. Continúan pendientes la integración con el resolver real y las comprobaciones de 7.1.

## 7. Integración

- [x] 7.1 Verificar con la API real y E el recorrido público de creación y consulta sin duplicar su E2E. Registrar el funcional sin Docker, el funcional en Docker privado, la seguridad desde WSL y el checklist ✔ en Compose conforme a la matriz acreditada. Señalar validación, privacidad, errores y prevención de duplicados en el PR.
  - Conciliación para revisión. CA-11 de Playwright acredita creación, confirmación, seguimiento y un solo envío. La regresión de consulta pública y la matriz acreditada aportan privacidad, validación y errores. [Matriz y evidencia por tarea](../../../docs/cierre-frontend-integrante-d.md#conciliación-de-acreditaciones-con-e).
  - Validación acumulada del entorno: 506/506 pruebas Vitest, ejecución funcional Node satisfactoria con 123 pruebas y código de salida 0, 120/120 pruebas de seguridad y 37/37 controles críticos cubiertos.
  - Las pruebas dependientes de PostgreSQL se ejecutaron dentro de Docker utilizando `DB_NAME=origen_test` para preservar los datos de desarrollo.
  - Pendientes en ese corte: integración del recorrido público con la API GraphQL real, coordinación con E, verificación de privacidad y prevención de duplicados, y documentación final en el PR.
  - Los controles recomendados AUTH-13, AUTH-15 y CFG-05 quedan para revisión del equipo fuera del alcance de este cambio. AUTH-15 requiere verificar si corresponde a un falso positivo del analizador estático.

## Evidencia de cierre de la transición GraphQL

- Aprobación SDD: [PR #83](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/83), integrado en f8cdeba.
- RED a811c68: 442 pruebas aprobadas y 92 fallos esperados sobre 534 pruebas.
- Recuperación de cobertura CA-8: 533b178.
- GREEN 2e79edc: implementación de CrearPedido, identificadores SERIAL textuales, opcionales, concurrencia, confirmaciones estrictas y errores públicos.
- Recuperación de cobertura CA-18: 6410449. Verifica mesa y retiro por barra ante fallos de limpieza persistente.
- Se conservaron las regresiones de catálogo, persistencia, sesión y seguimiento público.
- npm test en Docker con DB_NAME=origen_test: código de salida 0 y 536/536 pruebas Vitest en 31 archivos.
- TypeScript, OpenSpec estricto y revisión del diff aprobados durante el ciclo.
- Seguridad: 134/134 pruebas aprobadas y 37/37 controles críticos cubiertos.
- Los controles recomendados AUTH-13, AUTH-15 y CFG-05 son preexistentes y quedan fuera del alcance.
- Esta evidencia actualiza los pendientes históricos de las tareas 3.1 a 5.2.
- Pendientes: coordinación externa, documentación del PR e integración con los resolvers reales. No se considera aprobada la integración real mediante mocks.
- Implementacion documentada en el [PR de implementacion #89](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/89). En ese corte la integración real quedaba pendiente.
