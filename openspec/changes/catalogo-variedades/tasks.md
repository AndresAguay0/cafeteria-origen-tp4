# Tareas de catálogo de variedades

## 1. Preparación y aprobación

- [ ] 1.1 Obtener y registrar la aprobación del equipo para los cinco criterios, incluida la decisión propuesta en CA-5, antes de escribir pruebas o implementar. Identificar la revisión aprobada como etapa `spec:`.
- [ ] 1.2 Confirmar la separación entre Vitest sin PostgreSQL y la integración con base dedicada. Registrar las garantías de la decisión 56, reserva y limpieza del README antes de cualquier escritura. Si faltan, dejar pendientes las ejecuciones afectadas.

## 2. RED — pruebas de aceptación

Crear al menos una prueba por criterio con su identificador CA-N en el nombre. Usar el servidor Apollo con el SDL y los resolvers reales. Mantener activas las protecciones de Vitest y restaurar dobles y recursos al terminar.

- [ ] 2.1 CA-1. Comprobar en integración aislada los cuatro productos del escenario, la exclusión del valor nulo, la ausencia de duplicados, la inclusión de Colombia y las notas exactas. En Vitest usar un doble tipado con orden controlado para detectar si el resolver reordena.
- [ ] 2.2 CA-2. Simular que el servicio entrega una lista vacía y exigir `data.variedades` igual a `[]` sin errores.
- [ ] 2.3 CA-3. Comparar las respuestas sin sesión y con CLIENTE, MOZO, BARISTA y ADMIN. Exigir el mismo contenido y orden sin errores.
- [ ] 2.4 CA-4. Ejecutar una sola vez el documento de `ConsultarProductosAdmin` del diseño con sesión ADMIN y límite 50. Comprobar los tres productos activos y las dos variedades en una respuesta sin errores.
- [ ] 2.5 CA-5. En Vitest devolver desde un doble de `catalogo.variedades()` un nombre válido y otro desconocido, sin persistirlos. Para cada selección verificar la invocación del doble, `data: null` y el error exacto con `INTERNAL_SERVER_ERROR` y «Error interno.». Descartar filtraciones de valores internos, SQL o trazas en toda la respuesta.
- [ ] 2.6 Ejecutar las pruebas focalizadas y registrar la evidencia de `test: catalogo-variedades (rojo)`. Distinguir fallos del contrato de problemas de entorno. Conservar toda regresión que ya pase.

## 3. GREEN — resolver tipado

- [ ] 3.1 CA-1 a CA-4. Registrar el resolver público con los tipos generados. Mapear una llamada a `catalogo.variedades()` mediante `NOTAS_ORIGEN`, preservando orden, filtros y contrato REST. Comprobar los cuatro criterios y el tipado estricto.
- [ ] 3.2 CA-5. Comprobar cada clave propia antes de indexar y dejar que `formatError` sanee la inconsistencia. Reejecutar CA-1 a CA-5 sin alterar las pruebas para hacerlas pasar y registrar la evidencia de `feat: catalogo-variedades (verde)`.

## 4. Regresiones funcionales y de seguridad

- [ ] 4.1 Ejecutar `npm run test:vitest` y comprobar las regresiones del panel. En el entorno aislado habilitado ejecutar `npm test` y la integración de CA-1 de forma explícita si queda fuera del agregador. Verificar catálogo GraphQL, autorización y respuesta REST de variedades como lista de nombres dentro de `variedades`.
- [ ] 4.2 Ejecutar `npm run test:seguridad` con las mismas garantías de aislamiento y `npm run check:security`. Registrar los resultados y comprobar que el checklist termina en ✔.

## 5. Verificaciones finales

- [ ] 5.1 Comprobar que `npm run typecheck` y `npm run codegen:check` terminan sin errores y que se conservan SDL, tipos generados, servicio, PostgreSQL, dependencias y frontend.
- [ ] 5.2 Ejecutar `openspec validate catalogo-variedades --strict` y `git diff --check`. Revisar el alcance del cambio y presentar al equipo la evidencia por criterio, el acceso público, el saneamiento de errores y cualquier verificación pendiente.
