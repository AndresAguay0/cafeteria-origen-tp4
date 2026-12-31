# Tareas después de la aprobación

## 1. Cierre de Apollo desde Express

- [x] 1.1 Registrar primero el commit `spec: teardown de Apollo para Supertest` tras la aprobación.
- [x] 1.2 Rojo. Agregar regresiones de CA-33, CA-34 y CA-35 con Supertest y Apollo real, sin PostgreSQL. Verificar por separado que fallan por la ausencia del cierre público. Mantener intactos los tests existentes. Registrar `test: teardown de Apollo para Supertest (rojo)`.
- [x] 1.3 Verde. Implementar el cierre por instancia y la coordinación de arranque de [este diseño](design.md) para que pasen CA-33, CA-34 y CA-35. Ejecutar las pruebas dirigidas, `npm run typecheck` y `npm test`, y verificar los contratos GraphQL con las comprobaciones de seguridad existentes en el entorno autorizado. Registrar `feat: teardown de Apollo para Supertest (verde)`.

## Seguimiento

- Después de integrar este cambio, retomar CA-12 en `infra-testing` y completar allí el helper reutilizable de Supertest y su acreditación.

## Evidencia RED y GREEN

El commit de especificación `1fd3868` quedó integrado en `origin/dev` mediante el PR #297, en `43c8960`. El RED `4632f60` agrega únicamente las [tres pruebas focalizadas](../../../../tests/vitest/teardown-apollo-supertest.vitest.test.ts). Ambas fases usaron Node `v22.23.3`, Vitest `5.0.5`, Supertest y Apollo real, con la guarda de Vitest que bloquea PostgreSQL y sin Docker.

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
- El cotejo estático con `c899660` confirmó que `src/app.ts` y `src/graphql/servidor.ts` conservan sus dependencias de ejecución. Se actualizaron solo sus dos huellas en el manifiesto TP4 y CA-31. Coinciden 79/79 fuentes. CA-26 y CA-27 mantienen los requisitos de autorización y acreditación operativa por selección. [Spec de adopción de seguridad](../../adopcion-reserva-seguridad/specs/reserva-exclusiva-testing/spec.md#scenario-ca-26-acreditación-operativa-por-ejecución).

| Pruebas focalizadas | Resultado |
| --- | --- |
| `base-testing-isolation`, `base-testing-limpieza` y `base-testing-reset-seed` | 139/139 |
| `adopcion-reserva-seguridad-ca31`, `ca-6-8-runner-aggregation`, `integracion-seguridad-tp4` y `runner-seguridad-docker` | 60/61 |
| **Total, con los resultados de las repeticiones** | **199/200** |

Las pruebas usaron Vitest 5.0.5 y Node 22.23.3 en Windows, con PostgreSQL bloqueado y sin Docker. Se repitieron los archivos con subprocesos tras un error `uv_os_get_passwd` de `tsx` en el sandbox. CA-20/CA-66 siguió pendiente por `spawnSync node.exe ETIMEDOUT` en la corrida conjunta y al repetirlo por separado. Se conservó el límite original de seis segundos del subproceso y todas sus expectativas. Pasaron `npm run typecheck`, OpenSpec estricto para `adopcion-reserva-seguridad` y `git diff --check`.

## Validación integral en `a2004fb`

E informó la validación integral de `a2004fb42d480d115fb59c1c9dc2cbc338c2c3be` en el entorno reservado autorizado.

| Comprobación | Resultado informado |
| --- | --- |
| `npm test` | Node 304/304 y Vitest 2187/2187. |
| `npm run check:security` | 37/37 controles críticos. |
| `npm run test:seguridad` | Seis selecciones aprobadas y liberadas, con CA-73 y CA-74 aprobados en `imagenes-ruta`. Complemento histórico de 20 archivos confirmado, salida `0` y registro de reservas vacío. |

El reintento de seguridad se registró en `origen-seguridad-a2004fb-reintento-20261229T073019Z.log`, con SHA-256 `18afcb43a177e6a3dc99d5019e4a32ee00743f94c4d697ab05b4cae3eea2f5c3`, según la constancia de E. La huella queda sin cotejo independiente desde este checkout.

En el intento anterior sobre `a2004fb`, sesión y crear-pedido aprobaron y liberaron sus reservas. En `imagenes-ruta` aprobó CA-73 y falló CA-74. El control terminó, el cierre del participante quedó sin confirmar y PostgreSQL seguía activo. E autorizó el descarte del destino privado y la recuperación mediante el supervisor existente, que dejó la marca en estado `liberada`. La recuperación acredita la liberación posterior de la marca. El registro disponible carece del detalle de la aserción, por lo que la causa del fallo de CA-74 queda indeterminada.

El GREEN quedó registrado en `3db0bcf` con el título acordado `feat: implementar teardown de Apollo para Supertest`. Las pruebas focalizadas de CA-33 a CA-35 y typecheck ya estaban acreditadas, con typecheck repetido después de las correcciones. La validación integral de `a2004fb` completa 1.3. El timeout focalizado de CA-20/CA-66 en Windows queda en el registro histórico con su límite y sus expectativas originales. CA-12 sigue pendiente en `infra-testing`.
