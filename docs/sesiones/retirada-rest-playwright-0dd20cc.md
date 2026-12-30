# Retirada REST · Playwright local sobre 0dd20cc

Revisión ejecutada: `0dd20ccd38f15d79b4032d90b0be8a4165fbb39f`, rama `feat/retirada-rest`. Windows, Node 22, Playwright 1.66.1 y Chromium local. Destino exclusivo `origen_test` en `127.0.0.1:55433`, servicio `postgresql-origen-testing-v2-16`, servidor propio en loopback. La reserva temporal limitó el comando a `cliente.e2e.ts` y `barra.e2e.ts`.

| Comando y selección | Resultado |
| --- | --- |
| `npm run test:db`, CA-5, `TEST_BASE_TESTING_RESET_SEED=0` | 1/1, salida 0. Solo lectura. |
| `npm run test:e2e`, CA-11, `cliente.e2e.ts` | Aprobado. Catálogo, carrito, creación y seguimiento. |
| `npm run test:e2e`, CA-12, `barra.e2e.ts` | Aprobado. Sesión de barista, cola y transiciones. |

La única invocación de E2E terminó con salida 0. El reportero emite una señal interna por archivo, solo si observa exactamente un caso aprobado. El lanzador ejecuta ambos en serie, con reset y seed antes de cada recorrido, y se detiene ante el primer fallo. Los logs públicos de la invocación no enumeran los casos. El comprobante registra la selección exacta, la restauración de la reserva local, ausencia de `.e2e-en-curso` y cierre confirmado. La vía E2E puede dejar datos de prueba; el cierre no acredita que la base quede vacía.

Originales en custodia E, carpeta `playwright-55433-0dd20cc-20261230T2300139795506Z`. Huellas cotejadas:

| Archivo | SHA-256 |
| --- | --- |
| `resultado.json` | `49B54F29C09A9E0FCEC85E9D49DAC561CF787BCF4C172F9B010FCB0841A0991D` |
| `ca5.stdout.log` | `11ABBC188B159223FA80D6DC8AE95A4D65F4BD21E6D17ECDAB8561490EDF293F` |
| `e2e.stdout.log` (vacío por diseño) | `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855` |
| `e2e.stderr.log` (anuncio de npm) | `586C0B425CB9A4E64C42029EBCCBCD3E8C47858427E88293812EDFFC640A46F0` |

## Conformidades pendientes

- Retirada REST 1.2 exige que los responsables de frontend y testing confirmen las selecciones afectadas, perfiles y alcance de R1/R2. E puede registrar su propia conformidad de testing. Falta documentar la conformidad de frontend (D) para el alcance de R1/R2.
- El piloto funcional CA-19/20 en Docker requiere la referencia a la aprobación de A y C en la constancia custodiada. Seguridad reservada CA-26 requiere revisión integrada y aprobada, conformidad del equipo para la selección exacta, destino privado, custodia vigente y ventana coordinada. Los consumidores de C requieren su propia autorización. El cambio de equipo no transfiere una ventana ni una autorización anterior.
- Los recorridos Playwright Windows ya acreditados no requieren conformidad adicional para volver a informar este resultado. Chromium en Docker es un perfil opcional y queda fuera de las corridas pendientes.

Referencias: [tareas de retirada](../../openspec/changes/retirada-rest/tasks.md), [procedimiento de perfiles](../base-testing.md#piloto-reservado-de-pedidos-en-ubuntu-wsl-2), [CA-26](../../openspec/changes/adopcion-reserva-seguridad/specs/reserva-exclusiva-testing/spec.md#scenario-ca-26-acreditación-operativa-por-ejecución).

## CA-75 y CA-76

Falta que el responsable de los consumidores de seguridad complete y revise ambos casos reservados en GraphQL conforme a la especificación, manteniendo sus dos entradas históricas por separado, sesión ADMIN, calibración del doble, BAD_USER_INPUT con mensaje fijo y cero llamadas al ejecutor. La cobertura con hosts inocuos y el verde aislado de admisión no acreditan esos dos casos. Después queda su validación por selección y cierre bajo CA-26. [Especificación](../../openspec/changes/retirada-rest/specs/administracion/spec.md#requirement-validación-graphql-de-host-en-las-regresiones-tp4) · [Impedimento registrado](retirada-rest-green-seguridad.md#seguimiento-de-ca-75-y-ca-76).

## Traspaso a la otra computadora

1. Partir de `origin/feat/retirada-rest` y confirmar HEAD `0dd20ccd38f15d79b4032d90b0be8a4165fbb39f` y checkout limpio. Estas notas documentales pueden trasladarse como parche o registro separado. Mantener evidencia, secretos y constancias fuera del checkout, bajo custodia. Aprovisionar destinos privados propios para el equipo nuevo. El respaldo EFS de Windows se queda bajo custodia y no se necesita para validar.
2. Para funcional sin Docker, usar el perfil privado Ubuntu WSL2 con systemd de la guía y una constancia nueva. El ping CA-22 bloquea la corrida Windows. Cotejar la evidencia por caso de CA-21 de productos, CA-12 de reportes y CA-19/20 de pedidos antes de planificar ejecuciones separadas, para evitar duplicaciones.
3. Para CA-5 funcional Docker, seguir la selección privada aprobada del piloto de pedidos y del complemento histórico en app-test. Vitest completo ya está acreditado en Windows (2254/2254); la acreditación del tramo Vitest sin red del perfil Docker es específica de ese perfil. No repetirlo en Windows ni presentar un resultado de otro perfil como cierre del tramo Docker.
4. Para seguridad, esperar las autorizaciones vigentes y el estado de CA-75/76 antes de lanzar el comando del perfil Docker privado. Registrar por selección e histórico los resultados y el cierre. Para el checklist, reutilizar los controles vigentes ya registrados en Windows y ejecutar en otro perfil solo lo que todavía requiera evidencia, incluida la invocación aprobada en app.
5. Reutilizar Playwright CA-11/12 y CA-5 de este registro, así como Vitest completo, para la misma revisión y alcance. Mantener abiertas 1.2, 4.2, 4.4 y 5.3 hasta completar su propia evidencia.

Guías: [funcional local](../base-testing.md#batería-funcional-con-reserva-local), [funcional Docker](../base-testing.md#validación-funcional-completa-en-docker-ca-5-de-integracion-runners-reserva), [seguridad Docker](../base-testing.md#batería-de-seguridad-en-el-perfil-docker-privado).
