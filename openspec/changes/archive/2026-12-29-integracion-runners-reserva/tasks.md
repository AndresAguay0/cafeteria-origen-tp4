## 1. Aprobación

- [x] 1.1 Revisar, aprobar e integrar esta especificación antes de implementar.
- [x] 1.2 Acordar los inventarios, delegaciones y condiciones de activación de las selecciones afectadas.
  - Inventario funcional del PR #212, delegaciones de los PR #217, #227 y #228 y composición de seguridad del PR #256, con falla 30 una sola vez y un complemento separado de 20 archivos.
- [x] 1.3 Aprobar por PR CA-5, la delegación histórica en Docker y el alcance de su acreditación. Acordar con D el resultado conjunto como evidencia funcional.
  - CA-5 quedó documentado e integrado por PR #231. El registro de D acepta la reutilización del resultado funcional en su alcance. [Validación funcional Docker](../../../../docs/base-testing.md#resultado-de-la-validación-funcional-docker--23122026).
- [x] 1.4 Aprobar por PR la extensión del perfil local a Linux y acordar con Ailén la evidencia de custodia, supervisión y recuperación exigida por CA-6 a CA-8. Extensión integrada en el PR #232. Evidencia operativa registrada el 24/12/2026.

## 2. TDD

- [x] 2.1 Escribir pruebas aisladas RED para CA-1 a CA-4, reutilizando los dobles disponibles.
- [x] 2.2 Integrar los mecanismos existentes y verificar GREEN sin modificar las suites específicas de C.
  - Los ciclos por mecanismo quedan registrados en el avance de CA-1, la integración aislada de seguridad TP4 y los PR #218 y #228 del runner funcional.
- [x] 2.3 Verificar CA-5 con dobles aislados de selección, resultados y cierre, reutilizando las entradas existentes.
- [x] 2.4 Escribir pruebas RED aisladas para CA-6 a CA-8 con dobles de evidencia del host, supervisión, registro y conexión. Cubrir selección y orden, rechazo previo a conexión e imports, pérdida de cobertura, retención y recuperación. Verificar por regresión que Windows conserva su recorrido.
- [x] 2.5 Adaptar la observación y supervisión del perfil local a Linux y verificar GREEN de CA-6 a CA-8 sobre la reserva y el runner existentes.

## 3. Validación

- [x] 3.1 Verificar typecheck y regresiones aisladas.
- [x] 3.2 Validar las baterías completas en los entornos autorizados, una vez satisfechas sus precondiciones.
  - Para CA-5, acreditar ambos destinos Docker y la disponibilidad de los archivos que requiere Vitest. Registrar los tres resultados y cierres sobre la misma revisión.
  - CA-6 a CA-8 acreditados el 24/12/2026. La evidencia de la ejecución y el cierre de `npm test` sin Docker con PostgreSQL 16 privado en Ubuntu WSL2 con systemd figura abajo.
  - Batería integral de seguridad acreditada por E el 26/12/2026 sobre `a9d6c5b` (PR #260). `npm run test:seguridad` terminó con salida `0`, seis reservas liberadas, complemento histórico cerrado y sin residuos de los pilotos. [Registro operativo](../../../../docs/base-testing.md#acreditación-operativa-de-seguridad-del-26122026).
  - En `43b173378c80c696d127c4400b22a26439136839`, `npm test` aprobó 304/304 Node y 2172/2172 Vitest. Seguridad aprobó y liberó las seis selecciones y confirmó el cierre del complemento de 20 archivos. Ambos comandos devolvieron `0` y los dos registros quedaron vacíos. CA-5 conserva la revisión Docker `d7829a6`. [Registro de la revisión común](../../../../docs/base-testing.md#acreditación-integral-de-la-revisión-común).
- [x] 3.3 Registrar resultados, limitaciones e integrar mediante PR revisado.
  - Resultados y alcance de CA-6 a CA-8 registrados en [docs/base-testing.md](../../../../docs/base-testing.md#acreditación-operativa-de-ca-6-a-ca-8-del-24122026).
  - Resultados de seguridad, antecedentes de retención y recuperación supervisada y referencia del log registrados en la [acreditación de seguridad del 26/12/2026](../../../../docs/base-testing.md#acreditación-operativa-de-seguridad-del-26122026).
  - El [PR #282](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/282) integró el registro y sus limitaciones mediante `51d73a5`. La revisión ejecutada sigue siendo `43b173378c80c696d127c4400b22a26439136839`. CA-5 en Docker, CA-6 a CA-8 en Linux y la acreditación operativa de seguridad conservan sus registros anteriores por separado.

### Verificación aislada de CA-6 a CA-8

- RED en `05c17d5` con cuatro fallos esperados de Linux y una regresión de Windows aprobada.
- GREEN con los cinco casos nuevos aprobados y 199 casos aprobados en 16 archivos de la selección de regresión.
- Typecheck, OpenSpec strict y `git diff --check` satisfactorios.

### Acreditación operativa de CA-6 a CA-8

- El 24/12/2026, en la revisión `b774ed22867c847ae71c0d3fc7e54301b3f4c6e3`,
  `npm test` sin Docker terminó con salida 0 en Ubuntu 24.04 WSL2 con
  systemd, cgroups v2, Node 22.24.0 y PostgreSQL 16.16 privado.
- CA-6. Node aprobó 304/304 pruebas y Vitest aprobó 2025/2025 en 115
  archivos. El registro de reservas quedó vacío, con cero ámbitos
  systemd pendientes y cero conexiones PostgreSQL pendientes.
- CA-7. El rechazo antes de conectar o cargar la suite afectada está
  cubierto por las pruebas aisladas indicadas arriba.
- CA-8. El fallo previo de CA-22 produjo una retención real. La
  recuperación autorizada se ejecutó mediante el supervisor, con
  descarte confirmado del destino.
- El PR #234 corrigió el `PATH` y el PR #235 adaptó la aserción de ping a
  Ubuntu. El ping real se ejecutó en el namespace privado sin capacidades
  elevadas, con el ejecutable original del host.
- Registro operativo `origen-npm-test-20261224T032954Z.log`.

## Avance parcial de CA-1

- Especificación integrada sobre c28eee8.
- RED: f884717.
- GREEN: 99583e7.
- Pruebas nuevas: 3/3 aprobadas.
- Regresiones del agregador: 8/8 aprobadas.
- Typecheck: satisfactorio.

Se verifica la integridad del inventario funcional por archivo.
En esa etapa quedaban pendientes la integración de las selecciones
reservadas y la acreditación de las baterías completas.

No se habilitan automáticamente los consumidores de C.

## Integración aislada de seguridad TP4

- `origin/dev` contiene los consumidores del PR #225 (`8574fde`) y la CLI de falla 30 del PR #255 (`dc95d90`). El RED `4fdf8cf` observó seis incumplimientos de inventario y atribución de CA-69.
- Cada participante coteja el grafo fijado y su registro físico antes de cargar la suite. La sesión usa BARISTA en CA-70 y CA-71. CA-72, CA-73, CA-74, CA-75 y CA-76 usan ADMIN. CA-66, CA-67 y cookies CA-1 a CA-3 usan el mapa de sesión y carecen de acceso SQL propio. CA-70 y CA-72 reciben fachadas reservadas para sus pedidos y productos exclusivos. La evidencia HTTP de CA-69 queda en el resultado de CA-71.
- El runner asigna los doce casos TP4 a cinco selecciones independientes y asigna una sola vez falla 30 a su propia selección, con doce registros para diez escenarios efectivos. El complemento conserva los veinte archivos históricos y excluye los ocho casos TP4 trasladados. `seguridad-graphql.test.ts` permanece en el complemento para sus 25 casos históricos, cuyo registro excluye el bloque reservado de falla 30. El complemento solo se despacha después de resultados completos y liberación confirmada de las seis reservas.
- La validación aislada cubrió discrepancias de grafo y registro, autorización IPC, precarga, cierre y ausencia de delegación histórica ante rechazo. En esa etapa quedaban pendientes la autorización operativa, la acreditación de los recursos, la ventana por selección y el cierre en el destino privado. La ejecución del 26/12/2026 está registrada en la tarea 3.2.
- La selección de regresión aprobó 168 pruebas aisladas en 13 archivos y el runner funcional aprobó sus tres pruebas aisladas. Typecheck, OpenSpec strict para los tres cambios y `git diff --check` finalizaron correctamente.

### Revisión previa al PR

- En `origin/dev` (`8574fde`) el CA-2 de `infra-testing` ya fallaba por dos archivos del PR #225 ausentes de la referencia de 53 archivos. Se incorporaron `cierre-tp4-reservado.test.ts` y `evidencia-tp4-reservada.test.ts` únicamente al inventario de raíz. CA-2 autoriza esta actualización ordinaria y mantiene la comparación exacta con una referencia independiente.
- El CA-7 de `infra-testing` aprobaba en `origin/dev`. Con la reserva, su fixture de éxito necesita aportar la admisión y los cierres simulados para comprobar el mismo inventario histórico de salida. El fixture conserva el runner real y las aserciones de marcadores. El caso sin admisión comprueba la salida de error y la ausencia de marcadores según CA-2 de este cambio.
- La batería de cinco selecciones informaba éxito sin falla 30. Los requisitos de `verificacion-autorizacion-campos`, CA-17 de `adopcion-reserva-seguridad` y CA-1 de este cambio ya exigen esa cobertura. Las pruebas aisladas verificaron el despacho único, el rechazo si falta o se duplica la selección, y el bloqueo del complemento si falla la admisión o falta evidencia de un rol. La CLI de falla 30 y su bloqueo operativo conservan su alcance.
