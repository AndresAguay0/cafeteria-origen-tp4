# Tareas pendientes

No marcar tareas antes de completar `npm test` en condiciones autorizadas. Conservar la secuencia de commits de AGENTS.md (spec, test en rojo, feat en verde y refactor si corresponde).

## 1. Condiciones previas al TDD

- [ ] 1.1 Confirmar revisión humana, aprobación e integración de esta especificación en dev mediante la referencia del PR integrado antes de escribir pruebas o implementar.
- [ ] 1.2 Revisar el alcance con E y A y registrar que se mantienen las regresiones REST, las selecciones aprobadas y el bloqueo de ejecuciones afectadas. Si hicieran falta cambios compartidos, detenerse y coordinar con C para su aprobación independiente.

## 2. Pruebas aisladas antes de la corrección

- [ ] 2.1 Preparar un test por criterio CA-4 a CA-10 con el número en el nombre bajo Vitest. Verificar con dobles el registro real de ambos casos y subcasos, los cierres y la ausencia de acceso real a aplicación, red y PostgreSQL.
- [ ] 2.2 Probar CA-4 y CA-5 con colisiones, orden del registro, aserciones originales y fallo posterior al alta. Guardar la traza del selector indebido de CA-19.
- [ ] 2.3 Probar CA-6 y CA-7 con ambas omisiones, cuerpos y conteos exactos y altas inesperadas. Guardar la evidencia de los intentos de borrado tras HTTP 400.
- [ ] 2.4 Probar CA-8, CA-9 y CA-10 en ambos casos con IDs ausentes, inválidos, previos o ambiguos, fallos combinados y pérdida de garantías. Verificar qué errores se conservan y qué escrituras se intentan.
- [ ] 2.5 Ejecutar únicamente la verificación aislada y registrar resultados auténticos por criterio. Exigir rojo atribuible al defecto, distinguir verdes iniciales y detenerse ante errores de instrumentación.

## 3. Corrección local y revisión

- [ ] 3.1 Corregir CA-19 según CA-4, CA-5 y CA-8 a CA-10. Verificar con dobles el registro temprano, propiedad, transacción parametrizada, preservación de filas y errores.
- [ ] 3.2 Corregir los dos subcasos de CA-20 según CA-6 a CA-10. Verificar con dobles cero borrados tras rechazo y fallo visible ante alta inesperada incluso después de limpiar.
- [ ] 3.3 Revisar el diff y la evidencia aislada en verde para los siete criterios. Confirmar datos y aserciones intactos y ausencia de selectores amplios, cambios compartidos o alteraciones de permisos. Registrar revisión e integración de ambas correcciones antes de levantar el bloqueo de ejecución real.

## 4. Verificación posterior a la integración

- [ ] 4.1 Acreditar aislamiento, exclusividad, identidad y privilegios efectivos en preparación, ejecución e hijos y limpieza según design.md. Suspender si falta cualquier garantía.
- [ ] 4.2 Verificar CA-19 y CA-20 y la regresión CA-1 a CA-3 con las suites corregidas. Contrastar estado lógico previo y final y ejecución efectiva de los hijos. Informar anomalías sin borrar residuos dudosos.
- [ ] 4.3 En los entornos autorizados y auditados verificar typecheck, npm test completo, test:seguridad y check:security con ✔. Registrar resultados y selecciones para la tarea 1.4 de migración sin alterar sus archivos.
