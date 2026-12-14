# Tareas de carrito y pedidos

Cada criterio requiere al menos una prueba cuyo nombre cite su CA-N. Reutilizar pruebas existentes y conservar las regresiones verdes desde el inicio. Registrar qué comportamiento nuevo falla realmente, sin inducir fallos ni contar problemas del entorno como rojo. No repetir las pruebas del cliente GraphQL o del servidor. Separar `test:` (rojo) y `feat:` (verde) en commits autorizados con trailer del agente. Nunca modificar un test para que pase. Si está equivocado, corregir antes la especificación en un commit propio. Ejecutar `npm test` antes de cerrar cada tarea de implementación.

## 1. Preparación

- [ ] 1.1 Verificar la aprobación del PR de esta especificación y coordinar con E Vitest, DOM y aislamiento. Registrar la línea de base de `npm test` sin Docker y los tres comandos de `AGENTS.md`.
- [ ] 1.2 Documentar en el PR el acuerdo con A sobre el caso de ausencia y el alcance del contrato vigente. Verificar con el equipo la revisión SDD separada del requisito transitorio del catálogo antes de cambiar la prueba de transporte. Enlazar la aprobación y el mapa de regresiones a conservar descrito en el diseño.

## 2. Carrito y persistencia

- [ ] 2.1 Rojo — CA-1, CA-2, CA-3, CA-4, CA-5, CA-6. Recargar almacenamiento válido, mixto, ilegible e inaccesible. Probar IDs equivalentes, límites, edición, eliminación y descarte explícito. Registrar fallos y regresiones existentes. Incluir duplicados con IDs numéricos y textuales que sumen hasta 20 y más de 20, precios cero, negativos, no finitos o textuales y fallo de escritura en `localStorage`.
- [ ] 2.2 Verde — CA-1, CA-2, CA-3, CA-4, CA-5, CA-6. Preservar datos recuperables, permitir corregir o quitar entradas y bloquear envíos inválidos. Verificar persistencia, límites y estimaciones tras recargar. Comprobar la resolución explícita de duplicados sin pérdida silenciosa, el bloqueo hasta corregirlos, la exclusión de precios inválidos y el aviso con conservación de la edición en memoria si falla el guardado.

## 3. Validación previa

- [ ] 3.1 Rojo — CA-7, CA-8, CA-9, CA-10, CA-11. Forzar envío sin pasar por controles visuales. Cubrir rango de líneas, cantidades, IDs de tipos inesperados y formatos ambiguos, mesa y nombre opcionales. Comprobar las llamadas evitadas.
- [ ] 3.2 Verde — CA-7, CA-8, CA-9, CA-10, CA-11. Validar el conjunto completo, normalizar solo valores admitidos y omitir opcionales vacíos. Verificar límites inclusivos y conservación del carrito y formulario.

## 4. Creación y concurrencia

- [ ] 4.1 Rojo — CA-12, CA-13, CA-14, CA-15. Con la transición SDD aprobada, verificar ante el cliente simulado la operación, selección, variables mínimas y las cuatro combinaciones públicas. Registrar el fallo real del nuevo transporte y de envíos concurrentes. Justificar la sustitución de la expectativa REST en el PR.
- [ ] 4.2 Verde — CA-12, CA-13, CA-14, CA-15. Usar CrearPedido y bloquear intentos y ediciones simultáneas. Verificar una única llamada, ausencia del POST anterior y restauración de controles.

## 5. Confirmaciones y errores

- [ ] 5.1 Rojo — CA-16, CA-17, CA-18, CA-19, CA-20. Variar por separado ID, estado, total y mesa ausentes o inválidos. Probar ambos éxitos, rechazos con código, incertidumbre, marcado en texto y fallo de limpieza de `localStorage` tras confirmar, por separado para mesa y retiro. Registrar los resultados.
- [ ] 5.2 Verde — CA-16, CA-17, CA-18, CA-19, CA-20. Aplicar limpieza idéntica tras éxitos válidos, conservar el ID y verificar la advertencia de duplicación sin reintentos. Comprobar texto seguro y conservación de los datos al fallar. Para mesa y retiro con limpieza persistente fallida, comprobar confirmación visible, carrito en memoria vacío, formulario y resumen restablecidos y advertencia de posible reaparición sin rechazo ni reenvío.

## 6. Seguimiento público

- [ ] 6.1 Rojo — CA-21, CA-22, CA-23, CA-24. Simular detalle histórico, cinco estados, ausencia, ID inválido y rechazos. Resolver consultas consecutivas en orden inverso con datos, null y errores, incluso para el mismo ID. Registrar fallos. Cubrir detalle incompleto, inválido o con ID distinto e `INTERNAL_SERVER_ERROR`. En casos separados, editar el ID o completar uno nuevo tras crear un pedido mientras una consulta sigue pendiente. Resolverla con datos, null y rechazo obsoletos, incluso sin una nueva consulta.
- [ ] 6.2 Verde — CA-21, CA-22, CA-23, CA-24. Integrar ConsultarPedido manual. Verificar selección mínima, privacidad, importes históricos, detalle identificado y descarte de respuestas obsoletas sin afectar el carrito. Comprobar aviso seguro y conservación del detalle identificado ante datos inválidos o errores vigentes. Verificar que ambas formas de cambiar el ID invalidan la consulta sin iniciar otra y que ninguna respuesta antigua altera el detalle, aviso o indicador de carga.

## 7. Integración

- [ ] 7.1 Verificar con la API real y E el recorrido público de creación y consulta sin duplicar su E2E. Registrar resultados de `npm test` sin Docker, `docker compose exec app npm test`, `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security` con ✔. Señalar validación, privacidad, errores y prevención de duplicados en el PR.
