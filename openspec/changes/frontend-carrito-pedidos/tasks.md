# Tareas de carrito y pedidos

Cada criterio requiere al menos una prueba cuyo nombre cite su CA-N. Reutilizar pruebas existentes y conservar las regresiones verdes desde el inicio. Registrar qué comportamiento nuevo falla realmente, sin inducir fallos ni contar problemas del entorno como rojo. No repetir las pruebas del cliente GraphQL o del servidor. Separar `test:` (rojo) y `feat:` (verde) en commits autorizados con trailer del agente. Nunca modificar un test para que pase. Si está equivocado, corregir antes la especificación en un commit propio. Ejecutar `npm test` antes de cerrar cada tarea de implementación.

## 1. Preparación

- [ ] 1.1 Verificar la aprobación del PR de esta especificación y coordinar con E Vitest, DOM y aislamiento. Registrar la línea de base de `npm test` sin Docker y los tres comandos de `AGENTS.md`.
- [ ] 1.2 Documentar en el PR el acuerdo con A sobre el caso de ausencia y el alcance del contrato vigente. Verificar con el equipo la revisión SDD separada del requisito transitorio del catálogo antes de cambiar la prueba de transporte. Enlazar la aprobación y el mapa de regresiones a conservar descrito en el diseño.

## 2. Carrito y persistencia

- [x] 2.1 Rojo — CA-1, CA-2, CA-3, CA-4, CA-5, CA-6. Recargar almacenamiento válido, mixto, ilegible e inaccesible. Probar IDs equivalentes, límites, edición, eliminación y descarte explícito. Registrar fallos y regresiones existentes. Incluir duplicados con IDs numéricos y textuales que sumen hasta 20 y más de 20, precios cero, negativos, no finitos o textuales y fallo de escritura en `localStorage`.
  - RED `1d218f6`. De 36 pruebas nuevas, siete pasaron desde el inicio. Vitest registró 307 aprobadas y 29 fallos por límites, recuperación del almacenamiento y bloqueo de envíos inválidos.
  - RED `caad893`. Tres pruebas adicionales de CA-6 con el GREEN en curso. Pasaron 337 y fallaron dos por persistir campos privados y mantener un aviso de validación después de resolver los duplicados.
  - RED `25cf599`. Otras 19 pruebas de CA-6 con el GREEN en curso. Pasaron 346 y fallaron 12 por datos anidados que se volvían a guardar (9) y avisos del servidor que se borraban al editar (3).
- [ ] 2.2 Verde — CA-1, CA-2, CA-3, CA-4, CA-5, CA-6. Preservar datos recuperables, permitir corregir o quitar entradas y bloquear envíos inválidos. Verificar persistencia, límites y estimaciones tras recargar. Comprobar la resolución explícita de duplicados sin pérdida silenciosa, el bloqueo hasta corregirlos, la exclusión de precios inválidos y el aviso con conservación de la edición en memoria si falla el guardado.
  - GREEN de CA-1 a CA-6. Se verificaron la persistencia de los campos permitidos, la recuperación de líneas dañadas, los límites, la resolución de duplicados y la independencia de los avisos de validación, almacenamiento y servidor. Se mantuvo el contrato REST vigente.
  - El ciclo incorporó 58 pruebas. Vitest aprobó 358/358 en 28 archivos. TypeScript, OpenSpec estricto y `git diff --check` pasaron sin errores. El cierre de 2.2 queda pendiente de `npm test`. Siguen pendientes la integración real y las verificaciones con Docker, seguridad y checklist.

## 3. Validación previa

- [ ] 3.1 Rojo — CA-7, CA-8, CA-9, CA-10, CA-11. Forzar envío sin pasar por controles visuales. Cubrir rango de líneas, cantidades, IDs de tipos inesperados y formatos ambiguos, mesa y nombre opcionales. Comprobar las llamadas evitadas.
  - RED `91dd6ac`. Se agregaron 51 pruebas DOM con envío directo en `frontend-carrito-pedidos-validacion.dom.vitest.test.ts`. Pasaron las 358 anteriores y 32 nuevas, incluidas las ocho de CA-7 y las 22 compatibles de CA-8. Fallaron 19 por validación de mesa (11), nombre (6) y retiro (2). TypeScript sin errores.
  - Para completar CA-8, tras la aprobación del [PR documental #83](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/83) y al sustituir el POST, verificar el rechazo desde 2147483648 y el envío de IDs textuales. En ese RED adaptar también los dobles y expectativas REST de este archivo para comprobar las variables y los opcionales omitidos sin perder los casos de validación.
- [ ] 3.2 Verde — CA-7, CA-8, CA-9, CA-10, CA-11. Validar el conjunto completo, normalizar solo valores admitidos y omitir opcionales vacíos. Verificar límites inclusivos y conservación del carrito y formulario.
  - GREEN de la validación local de CA-7, CA-9, CA-10 y CA-11 y de la parte de CA-8 compatible con REST. Se revalida el carrito completo, se prepara mesaId numérico de 1 a 20 y se recorta el nombre antes de limitarlo a 100 caracteres. Se omiten los campos vacíos y se informa el retiro por barra. Los fallos locales conservan carrito y formulario.
  - El servicio REST exige mesa y cliente no vacíos. Mientras siga activo, se envía mesa como texto y productoId como entero seguro positivo. Si falta un opcional se explica la limitación sin emitir un POST inválido. La creación efectiva sin ambos datos o con solo uno, la verificación de variables GraphQL y el límite SERIAL quedan pendientes del cambio de transporte.
  - Vitest aprobó 409/409 pruebas en 29 archivos. TypeScript, OpenSpec estricto y `git diff --check` sin errores. Las tareas 3.1 y 3.2 siguen abiertas por la cobertura pendiente. El cierre integral requiere `npm test` con base aislada. Docker, seguridad, checklist e integración real continúan pendientes.

## 4. Creación y concurrencia

- [ ] 4.1 Rojo — CA-12, CA-13, CA-14, CA-15. Con la transición SDD aprobada, verificar ante el cliente simulado la operación, selección, variables mínimas y las cuatro combinaciones públicas. Registrar el fallo real del nuevo transporte y de envíos concurrentes. Justificar la sustitución de la expectativa REST en el PR.
- [ ] 4.2 Verde — CA-12, CA-13, CA-14, CA-15. Usar CrearPedido y bloquear intentos y ediciones simultáneas. Verificar una única llamada, ausencia del POST anterior y restauración de controles.

## 5. Confirmaciones y errores

- [ ] 5.1 Rojo — CA-16, CA-17, CA-18, CA-19, CA-20. Variar por separado ID, estado, total y mesa ausentes o inválidos. Probar ambos éxitos, rechazos con código, incertidumbre, marcado en texto y fallo de limpieza de `localStorage` tras confirmar, por separado para mesa y retiro. Registrar los resultados.
- [ ] 5.2 Verde — CA-16, CA-17, CA-18, CA-19, CA-20. Aplicar limpieza idéntica tras éxitos válidos, conservar el ID y verificar la advertencia de duplicación sin reintentos. Comprobar texto seguro y conservación de los datos al fallar. Para mesa y retiro con limpieza persistente fallida, comprobar confirmación visible, carrito en memoria vacío, formulario y resumen restablecidos y advertencia de posible reaparición sin rechazo ni reenvío.

## 6. Seguimiento público

- [x] 6.1 Rojo — CA-21, CA-22, CA-23, CA-24. Simular detalle histórico, cinco estados, ausencia, ID inválido y rechazos. Resolver consultas consecutivas en orden inverso con datos, null y errores, incluso para el mismo ID. Registrar fallos. Cubrir detalle incompleto, inválido o con ID distinto e `INTERNAL_SERVER_ERROR`. En casos separados, editar el ID o completar uno nuevo tras crear un pedido mientras una consulta sigue pendiente. Resolverla con datos, null y rechazo obsoletos, incluso sin una nueva consulta.
  - RED `0e86dbc`. Los 409 casos previos pasaron. Fallaron las 78 pruebas nuevas por ausencia del seguimiento manual. Incluyen una regresión de CA-20, dos de CA-21, seis de CA-22, catorce de CA-23 y 55 de CA-24. Se controlaron las promesas del cliente simulado y se verificó la selección contra el SDL.
- [ ] 6.2 Verde — CA-21, CA-22, CA-23, CA-24. Integrar ConsultarPedido manual. Verificar selección mínima, privacidad, importes históricos, detalle identificado y descarte de respuestas obsoletas sin afectar el carrito. Comprobar aviso seguro y conservación del detalle identificado ante datos inválidos o errores vigentes. Verificar que ambas formas de cambiar el ID invalidan la consulta sin iniciar otra y que ninguna respuesta antigua altera el detalle, aviso o indicador de carga.
  - GREEN de seguimiento independiente del transporte de creación. Se verificaron las consultas públicas manuales, los importes históricos, los cinco estados, la ausencia, los errores y el descarte de respuestas obsoletas incluso al repetir el número. CA-20 se verificó en carrito, avisos y detalle. La confirmación REST actual completa el número sin consultar. Al migrar, adaptar el doble de creación de `frontend-carrito-pedidos-seguimiento.dom.vitest.test.ts` y conservar las pruebas de invalidación.
  - Vitest 487/487 en 30 archivos, TypeScript y OpenSpec estricto sin errores. En Edge con respuestas simuladas se probó agregar, confirmar por REST y consultar manualmente el pedido en dos anchos de ventana. El cierre de 6.2 requiere `npm test`. Continúan pendientes la integración con el resolver real y las comprobaciones de 7.1.

## 7. Integración

- [ ] 7.1 Verificar con la API real y E el recorrido público de creación y consulta sin duplicar su E2E. Registrar resultados de `npm test` sin Docker, `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security` con ✔. Señalar validación, privacidad, errores y prevención de duplicados en el PR.
