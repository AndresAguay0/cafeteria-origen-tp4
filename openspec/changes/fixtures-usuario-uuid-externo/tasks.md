## 1. Revisión SDD

- [x] 1.1 Revisar y aprobar el delta de `testing-infrastructure`, la opción `{ uuid }`, el formato v4 canónico y la coordinación con C y `reserva-exclusiva-testing` antes de TDD.

## 2. TDD aislado del auxiliar

- [x] 2.1 Escribir pruebas CA-14 a CA-16 en `tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts`. Usar generación controlada, dobles de bcrypt y un pool sin red; comprobar identidad persistida y devuelta, longitud, entradas inválidas, ausencia de acceso a DB ante rechazo y compatibilidad de dos argumentos.
- [x] 2.2 Escribir pruebas CA-17 a CA-19. Usar filas con hashes diferenciados y comprobar el predicado de propiedad y de baja por parámetros. Inyectar colisión previa, carrera con `23505`, respuesta perdida, candidato con hash o id ajeno y respuesta ambigua. Verificar que no se modifica la fila rival.
- [x] 2.3 Escribir pruebas CA-20 a CA-22. Trazar validaciones en cada cliente, escrituras y `release`. Inyectar rechazo de entorno, destino, identidad o privilegios, baja sin confirmación, residuos y fallos simultáneos. Comprobar errores ordinarios y del driver, su orden y el saneamiento. Usar centinelas de `Pool` y `Client`, sin credenciales ni PostgreSQL real.
- [x] 2.4 En la fase RED autorizada, ejecutar solo las suites Vitest del auxiliar con la configuración existente. Registrar el fallo contractual del argumento nuevo y la evidencia de cualquier criterio de conservación que ya pase. No atribuir el rojo a fallos de tipado, carga o entorno.
- [x] 2.5 Implementar la opción y su validación previa en `tests/usuario-exclusivo.ts`. Reutilizar el flujo existente para las guardas, alta, colisión, hash, recuperación, limpieza y errores. Conservar consumidores y aserciones previos.
- [x] 2.6 En la fase GREEN autorizada, verificar las suites aisladas nuevas y previas y el tipado estricto. Mantener runner y selecciones. Registrar la evidencia sin datos sensibles. El cierre posterior de la implementación queda sujeto a las verificaciones de `AGENTS.md` en un entorno autorizado.

## 3. Documentación y entrega futura

- [x] 3.1 Tras verificar la implementación, documentar el tercer argumento y sus ejemplos en `docs/testing-fixtures-exclusivas.md`. Incluir formato, colisiones, responsabilidad del callback y el alcance del UUID.
- [x] 3.2 Coordinar con C la adopción en CA-24 a CA-29 de falla 30. Acreditar la ejecución mediante el cambio de reserva y mantener la futura adaptación de ese consumidor en su propio alcance.
  - El PR #178 integró la fixture. El contrato con C se registró en `adopcion-reserva-seguridad`. La selección de falla 30 que consume el UUID externo aprobó 10/10 escenarios y liberó su reserva en `a9d6c5b`. El cierre de los criterios del consumidor corresponde a C. [Acreditación de seguridad](../../../docs/base-testing.md#acreditación-operativa-de-seguridad-del-26122026).
