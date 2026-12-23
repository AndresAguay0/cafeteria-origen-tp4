## 1. Aprobación

- [x] 1.1 Revisar, aprobar e integrar esta especificación antes de implementar.
- [ ] 1.2 Acordar los inventarios, delegaciones y condiciones de activación de las selecciones afectadas.
- [ ] 1.3 Aprobar por PR CA-5, la delegación histórica en Docker y el alcance de su acreditación. Acordar con D el resultado conjunto como evidencia funcional.

## 2. TDD

- [ ] 2.1 Escribir pruebas aisladas RED para CA-1 a CA-4, reutilizando los dobles disponibles.
- [ ] 2.2 Integrar los mecanismos existentes y verificar GREEN sin modificar las suites específicas de C.
- [x] 2.3 Verificar CA-5 con dobles aislados de selección, resultados y cierre, reutilizando las entradas existentes.

## 3. Validación

- [ ] 3.1 Verificar typecheck y regresiones aisladas.
- [ ] 3.2 Validar las baterías completas en los entornos autorizados, una vez satisfechas sus precondiciones.
  - Para CA-5, acreditar ambos destinos Docker y la disponibilidad de los archivos que requiere Vitest. Registrar los tres resultados y cierres sobre la misma revisión.
- [ ] 3.3 Registrar resultados, limitaciones e integrar mediante PR revisado.

## Avance parcial de CA-1

- Especificación integrada sobre c28eee8.
- RED: f884717.
- GREEN: 99583e7.
- Pruebas nuevas: 3/3 aprobadas.
- Regresiones del agregador: 8/8 aprobadas.
- Typecheck: satisfactorio.

Se verifica la integridad del inventario funcional por archivo.
La integración de las selecciones reservadas y la acreditación
de las baterías completas permanecen pendientes.

No se habilitan automáticamente los consumidores de C.
