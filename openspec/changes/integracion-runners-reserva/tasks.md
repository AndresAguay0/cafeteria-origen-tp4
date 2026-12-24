## 1. Aprobación

- [x] 1.1 Revisar, aprobar e integrar esta especificación antes de implementar.
- [ ] 1.2 Acordar los inventarios, delegaciones y condiciones de activación de las selecciones afectadas.
- [ ] 1.3 Aprobar por PR CA-5, la delegación histórica en Docker y el alcance de su acreditación. Acordar con D el resultado conjunto como evidencia funcional.
- [ ] 1.4 Aprobar por PR la extensión del perfil local a Linux y acordar con Ailén la evidencia de custodia, supervisión y recuperación exigida por CA-6 a CA-8.

## 2. TDD

- [ ] 2.1 Escribir pruebas aisladas RED para CA-1 a CA-4, reutilizando los dobles disponibles.
- [ ] 2.2 Integrar los mecanismos existentes y verificar GREEN sin modificar las suites específicas de C.
- [x] 2.3 Verificar CA-5 con dobles aislados de selección, resultados y cierre, reutilizando las entradas existentes.
- [x] 2.4 Escribir pruebas RED aisladas para CA-6 a CA-8 con dobles de evidencia del host, supervisión, registro y conexión. Cubrir selección y orden, rechazo previo a conexión e imports, pérdida de cobertura, retención y recuperación. Verificar por regresión que Windows conserva su recorrido.
- [x] 2.5 Adaptar la observación y supervisión del perfil local a Linux y verificar GREEN de CA-6 a CA-8 sobre la reserva y el runner existentes.

## 3. Validación

- [x] 3.1 Verificar typecheck y regresiones aisladas.
- [ ] 3.2 Validar las baterías completas en los entornos autorizados, una vez satisfechas sus precondiciones.
  - Para CA-5, acreditar ambos destinos Docker y la disponibilidad de los archivos que requiere Vitest. Registrar los tres resultados y cierres sobre la misma revisión.
  - Para CA-6 a CA-8, acreditar el PostgreSQL 16 privado en Ubuntu WSL2 con systemd antes de la validación operativa. Registrar el resultado y cierre de `npm test` sin Docker sobre el inventario aprobado.
- [ ] 3.3 Registrar resultados, limitaciones e integrar mediante PR revisado.

### Verificación aislada de CA-6 a CA-8

- RED en `05c17d5` con cuatro fallos esperados de Linux y una regresión de Windows aprobada.
- GREEN con los cinco casos nuevos aprobados y 199 casos aprobados en 16 archivos de la selección de regresión.
- Typecheck, OpenSpec strict y `git diff --check` satisfactorios.
- La acreditación real y el cierre operativo de Ubuntu WSL2 siguen pendientes. Las precondiciones están documentadas en `docs/base-testing.md`.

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
