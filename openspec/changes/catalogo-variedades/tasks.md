# Tareas de catálogo de variedades

## 1. Preparación y aprobación

- [x] 1.1 Obtener y registrar la aprobación del equipo para los cinco criterios, incluida la decisión propuesta en CA-5, antes de escribir pruebas o implementar. Identificar la revisión aprobada como etapa `spec:`.
- [ ] 1.2 Confirmar la separación entre Vitest sin PostgreSQL y la integración con base dedicada. Registrar las garantías de la decisión 56, reserva y limpieza del README antes de cualquier escritura. Si faltan, dejar pendientes las ejecuciones afectadas.

## 2. RED — pruebas de aceptación

Crear al menos una prueba por criterio con su identificador CA-N en el nombre. Usar el servidor Apollo con el SDL y los resolvers reales. Mantener activas las protecciones de Vitest y restaurar dobles y recursos al terminar.

- [ ] 2.1 CA-1. Comprobar en integración aislada los cuatro productos del escenario, la exclusión del valor nulo, la ausencia de duplicados, la inclusión de Colombia y las notas exactas. En Vitest usar un doble tipado con orden controlado para detectar si el resolver reordena.
- [x] 2.2 CA-2. Simular que el servicio entrega una lista vacía y exigir `data.variedades` igual a `[]` sin errores.
- [x] 2.3 CA-3. Comparar las respuestas sin sesión y con CLIENTE, MOZO, BARISTA y ADMIN. Exigir el mismo contenido y orden sin errores.
- [x] 2.4 CA-4. Ejecutar una sola vez el documento de `ConsultarProductosAdmin` del diseño con sesión ADMIN y límite 50. Comprobar los tres productos activos y las dos variedades en una respuesta sin errores.
- [x] 2.5 CA-5. En Vitest devolver desde un doble de `catalogo.variedades()` un nombre válido y otro desconocido, sin persistirlos. Para cada selección verificar la invocación del doble, `data: null` y el error exacto con `INTERNAL_SERVER_ERROR` y «Error interno.». Descartar filtraciones de valores internos, SQL o trazas en toda la respuesta.
- [x] 2.6 Ejecutar las pruebas focalizadas y registrar la evidencia de `test: catalogo-variedades (rojo)`. Distinguir fallos del contrato de problemas de entorno. Conservar toda regresión que ya pase.

### Evidencia de preparación y RED

- CA-1 a CA-5 aprobados por el equipo e integrados en `dev` mediante el PR #180 (revisión `05cf971`, etapa `spec: catalogo-variedades`).
- Vitest usa el guard de PostgreSQL y la restauración de estado configurados en `vitest.config.ts`. La integración dedicada usa `docker-compose.test.yml` y `npm run test:db`, con comprobación de privilegios y activación explícita para reset y seed.
- Bloqueo PostgreSQL (1.2 y parte de 2.1). `docker compose -f docker-compose.test.yml ps` no pudo resolver la configuración requerida de testing. La reserva en `scripts/e2e/reserva.ts` está sin asignar. No se acreditaron la identidad efectiva, los privilegios, la reserva exclusiva ni las condiciones de limpieza para escritura. Quedan pendientes el escenario de cuatro productos de CA-1 en PostgreSQL y las corridas integrales que escriben, incluido `npm test`. No se abrió una conexión a la base ni se ejecutaron escrituras.
- RED focalizado en `tests/vitest/catalogo-variedades.vitest.test.ts`. Seis casos fallan por la ausencia de `Query.variedades`. CA-1 comprueba el orden del doble y las notas. CA-2 y CA-3 reciben el error del campo no nulo en vez de los datos esperados. CA-4 invoca el servicio de productos con límite 50 y falla al resolver variedades. En ambas selecciones de CA-5 la respuesta ya coincide con el error saneado, pero el doble registra cero llamadas.
- Regresiones verdes. 64 pruebas existentes de `frontend-admin-productos.dom.vitest.test.ts`, `base-testing-entornos.vitest.test.ts` y `base-testing-compose.vitest.test.ts`. `npm run typecheck` pasó.

## 3. GREEN — resolver tipado

- [ ] 3.1 CA-1 a CA-4. Registrar el resolver público con los tipos generados. Mapear una llamada a `catalogo.variedades()` mediante `NOTAS_ORIGEN`, preservando orden, filtros y contrato REST. Comprobar los cuatro criterios y el tipado estricto.
- [ ] 3.2 CA-5. Comprobar cada clave propia antes de indexar y dejar que `formatError` sanee la inconsistencia. Reejecutar CA-1 a CA-5 sin alterar las pruebas para hacerlas pasar y registrar la evidencia de `feat: catalogo-variedades (verde)`.

### Evidencia de GREEN sin PostgreSQL

- El resolver público llama una vez a `catalogo.variedades()` y devuelve objetos del tipo generado `Variedad` en el orden del servicio. La guarda comprueba claves propias de `NOTAS_ORIGEN` antes de acceder a la descripción.
- Pasaron los seis casos del catálogo y las 64 regresiones focalizadas. En ambas selecciones de CA-5 la prueba confirmó una llamada al servicio y la respuesta saneada `INTERNAL_SERVER_ERROR` con «Error interno.». Pasaron `npm run typecheck`, `npm run codegen:check`, `openspec validate catalogo-variedades --strict` y `git diff --check`.
- `npm run test:vitest` obtuvo 1189 de 1200 pruebas aprobadas (59 de 61 archivos) y terminó con dos errores de workers de Windows (código 3221226505) en las suites `ca-6-8-runner-aggregation` y `ca-10-state-restoration`. La repetición con `--maxWorkers=2` obtuvo el mismo resultado.
- La verificación posterior en Docker Linux usó la revisión `16ee512`. Vitest aprobó 1200/1200 pruebas y 61/61 archivos, con código de salida `0`. Se ejecutaron y aprobaron los 8/8 casos de `ca-6-8-runner-aggregation` y los 3/3 de `ca-10-state-restoration`. El contenedor se ejecutó sin red y con el guard de PostgreSQL activo. Los cierres observados en Windows no se reprodujeron en Linux. Su causa exacta sigue sin determinarse.
- Siguen pendientes el escenario de CA-1 con los cuatro productos en PostgreSQL y las comprobaciones integrales que lo incluyen. La reserva continúa sin asignar y no hubo escrituras.

### Coordinación con E — 2026-12-21

- Se acordó conservar la implementación y las pruebas aisladas aprobadas.
- Permanecen pendientes las verificaciones con PostgreSQL real y la regresión integral hasta completar la migración de tests funcionales y definir el procedimiento de reserva exclusiva.
- Evidencia aislada conservada: seis casos de aceptación aprobados, 64 regresiones focalizadas aprobadas, Vitest en Docker Linux con 1200/1200 pruebas y 61/61 archivos aprobados, `npm run typecheck` y `npm run codegen:check` aprobados, y OpenSpec strict válido.
- CA-1 integral y las tareas que dependen de PostgreSQL siguen pendientes. Esta coordinación no completa tareas parcialmente verificadas.

## 4. Regresiones funcionales y de seguridad

- [ ] 4.1 Ejecutar `npm run test:vitest` y comprobar las regresiones del panel. En el entorno aislado habilitado ejecutar `npm test` y la integración de CA-1 de forma explícita si queda fuera del agregador. Verificar catálogo GraphQL, autorización y respuesta REST de variedades como lista de nombres dentro de `variedades`.
- [ ] 4.2 Ejecutar `npm run test:seguridad` con las mismas garantías de aislamiento y `npm run check:security`. Registrar los resultados y comprobar que el checklist termina en ✔.

## 5. Verificaciones finales

- [ ] 5.1 Comprobar que `npm run typecheck` y `npm run codegen:check` terminan sin errores y que se conservan SDL, tipos generados, servicio, PostgreSQL, dependencias y frontend.
- [ ] 5.2 Ejecutar `openspec validate catalogo-variedades --strict` y `git diff --check`. Revisar el alcance del cambio y presentar al equipo la evidencia por criterio, el acceso público, el saneamiento de errores y cualquier verificación pendiente.
