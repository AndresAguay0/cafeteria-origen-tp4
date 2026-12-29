# Tareas después de la aprobación

## 1. Cierre de Apollo desde Express

- [x] 1.1 Registrar primero el commit `spec: teardown de Apollo para Supertest` tras la aprobación.
- [x] 1.2 Rojo. Agregar regresiones de CA-33, CA-34 y CA-35 con Supertest y Apollo real, sin PostgreSQL. Verificar por separado que fallan por la ausencia del cierre público. Mantener intactos los tests existentes. Registrar `test: teardown de Apollo para Supertest (rojo)`.
- [ ] 1.3 Verde. Implementar el cierre por instancia y la coordinación de arranque de [este diseño](design.md) para que pasen CA-33, CA-34 y CA-35. Ejecutar las pruebas dirigidas, `npm run typecheck` y `npm test`, y verificar los contratos GraphQL con las comprobaciones de seguridad existentes en el entorno autorizado. Registrar `feat: teardown de Apollo para Supertest (verde)`.

## Seguimiento

- Después de integrar este cambio, retomar CA-12 en `infra-testing` y completar allí el helper reutilizable de Supertest y su acreditación.

## Evidencia RED y GREEN

El commit de especificación `1fd3868` quedó integrado en `origin/dev` mediante el PR #297, en `43c8960`. El RED `4632f60` agrega únicamente las [tres pruebas focalizadas](../../../tests/vitest/teardown-apollo-supertest.vitest.test.ts). Ambas fases usaron Node `v22.23.3`, Vitest `5.0.5`, Supertest y Apollo real, con la guarda de Vitest que bloquea PostgreSQL y sin Docker.

| Criterio | RED en `4632f60` | GREEN con las mismas expectativas |
| --- | --- | --- |
| CA-33 | Pasaron las comprobaciones iniciales de HTTP 200, datos y contexto sin sesión. El caso falló al pedir `detenerApollo()`. | Apollo se detuvo una vez. El POST siguiente devolvió `INTERNAL_SERVER_ERROR` sin datos ni detalles internos y el resolver conservó una sola ejecución. |
| CA-34 | Las dos instancias respondieron correctamente por HTTP. El caso falló al pedir `detenerApollo()` en la app por defecto. | La app por defecto quedó cerrada y la segunda instancia siguió respondiendo correctamente. |
| CA-35 | La app recién creada carecía de `detenerApollo()` antes de la primera petición. | Las llamadas inmediatas, concurrentes y repetidas completaron con un solo `stop()` efectivo. La consulta posterior recibió el error fijo. |

En RED se ejecutó `node node_modules/vitest/vitest.mjs run tests/vitest/teardown-apollo-supertest.vitest.test.ts -t <criterio> --testTimeout=30000` por separado para cada criterio. Las tres ejecuciones terminaron con salida `1` y el mensaje «Falta el cierre público detenerApollo() en la aplicación Express.». En GREEN se ejecutó el mismo archivo sin filtro y con `--reporter=verbose`. El resultado fue 3/3 con salida `0`. También pasaron `npm run typecheck`, `openspec validate teardown-apollo-supertest --strict` y `git diff --check`.

La revisión del diff ubicó la implementación en `src/app.ts` y `src/graphql/servidor.ts`. Se conserva la creación síncrona de Express, el arranque en segundo plano de los consumidores directos de `crearServidor`, el contexto y la configuración de seguridad de Apollo. El fallo de arranque devuelve HTTP 500 con el error fijo. El cierre queda ligado a cada instancia. El título del commit GREEN solicitado para este cambio es `feat: implementar teardown de Apollo para Supertest`.

## Correcciones y verificación focalizada posteriores a `3db0bcf`

La ejecución integral informada para `3db0bcf` registró 304/304 en Node y 2119/2187 en Vitest, con salida `1` y registro de reservas vacío. De los 68 fallos de Vitest, 36 correspondían a espías del arranque anterior, 20 a la acreditación de grafos y runners, y 12 a `EACCES` al crear temporales en el checkout aislado de WSL.

- Los espías de `base-testing` observan `iniciarApolloParaExpress` y capturan su instancia real de Apollo. La fixture de integración espera la promesa observada en `ApolloServer.start()`. Se conservaron las aserciones y las garantías de autorización, reset, seed y orden de cierre.
- El cotejo estático con `c899660` confirmó que `src/app.ts` y `src/graphql/servidor.ts` conservan sus dependencias de ejecución. Se actualizaron solo sus dos huellas en el manifiesto TP4 y CA-31. Coinciden 79/79 fuentes. CA-26 y CA-27 mantienen los requisitos de autorización y acreditación operativa por selección. [Spec de adopción de seguridad](../adopcion-reserva-seguridad/specs/reserva-exclusiva-testing/spec.md#scenario-ca-26-acreditación-operativa-por-ejecución).

| Pruebas focalizadas | Resultado |
| --- | --- |
| `base-testing-isolation`, `base-testing-limpieza` y `base-testing-reset-seed` | 139/139 |
| `adopcion-reserva-seguridad-ca31`, `ca-6-8-runner-aggregation`, `integracion-seguridad-tp4` y `runner-seguridad-docker` | 60/61 |
| **Total, con los resultados de las repeticiones** | **199/200** |

Las pruebas usaron Vitest 5.0.5 y Node 22.23.3 en Windows, con PostgreSQL bloqueado y sin Docker. Se repitieron los archivos con subprocesos tras un error `uv_os_get_passwd` de `tsx` en el sandbox. CA-20/CA-66 siguió pendiente por `spawnSync node.exe ETIMEDOUT` en la corrida conjunta y al repetirlo por separado. Se conservó el límite original de seis segundos del subproceso y todas sus expectativas. Pasaron `npm run typecheck`, OpenSpec estricto para `adopcion-reserva-seguridad` y `git diff --check`.

## Verificaciones pendientes antes del PR

- Verificar CA-20/CA-66 con su límite de seis segundos y sus expectativas vigentes.
- Preparar un checkout de testing donde el usuario de Vitest pueda crear los temporales que produjeron `EACCES` en WSL.
- Ejecutar la suite funcional completa con `npm test` en el entorno de testing autorizado.
- Ejecutar `npm run test:seguridad` en ese entorno para verificar los contratos GraphQL con la batería existente.
- Ejecutar `npm run check:security` y registrar el resultado del checklist de `AGENTS.md`.

La [validación integral de `c899660`](../../../docs/base-testing.md#validación-integral-de-e-sobre-c899660) es un antecedente anterior al cambio de ciclo de vida. La tarea 1.3 queda abierta hasta acreditar las verificaciones pendientes sobre GREEN.
