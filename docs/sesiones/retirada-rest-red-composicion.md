# RED de composición de pruebas de retirada REST

Base `d022e62`. Alcance de 5.1. Se conservaron las expectativas de las suites existentes y se ampliaron sus fixtures para contrastar el contrato de [servidor CA-31](../../openspec/changes/archive/2026-12-31-retirada-rest/specs/servidor-graphql/spec.md#scenario-ca-31-la-retirada-conserva-la-cobertura-y-la-evidencia-operativa) y [CA-1 a CA-8 de integración](../../openspec/specs/integracion-runners-reserva/spec.md).

## Fallos esperados

| Prueba | Resultado sobre la base |
| --- | --- |
| CA-31 y CA-1 · selección de seguridad | El script `test:seguridad` y el inventario aprobado aún enumeran `seguridad-reportes-rest.test.ts`, `seguridad-resenas-rest.test.ts` y `seguridad-csrf-admin-productos.test.ts`. Los destinos de reportes, reseñas, administración de productos e imágenes siguen presentes. |
| CA-31 y CA-1 · inventario de descubrimiento | La fixture raíz todavía enumera las mismas tres suites del contrato retirado. La comprobación de correspondencia entre listas y archivos actuales pasa, por lo que un cotejo de igualdad por sí solo no detecta esas entradas. |
| CA-31 · descubrimiento raíz | En un checkout temporal compuesto solo por fixtures, `test:todo` ejecuta el gancho `Pedidos reservados` de un archivo raíz y termina con código 0. Conserva los archivos ordinarios y excluye el archivo Node anidado. Los marcadores se crean en modo exclusivo para detectar ejecuciones repetidas. |
| CA-31 y CA-5 · omisión con duplicado | El complemento de prueba informa seis casos aprobados y código 0 cuando el quinto pedido histórico se sustituye por una segunda ejecución del cuarto. El conteo coincide aunque falte una identidad de caso. |

Las entradas de las tres suites y los cambios de composición quedan para 5.2. La revisión mantiene el bloque reservado de imágenes CA-31 fuera de las listas generales.

## Cobertura reutilizada

| Criterio | Comprobación aislada |
| --- | --- |
| CA-1 | El agregador admite la selección funcional completa una vez y rechaza las variantes incompleta, duplicada e incompatible antes de llevarlas a Node. El mismo tamaño de lista no acredita un archivo ajeno. |
| CA-2 | La admisión funcional y de seguridad conserva el rechazo temprano de constancias o fuentes insuficientes. Las fuentes actuales de CA-31 de imágenes no acreditan la selección con las huellas históricas. |
| CA-3 | La fixture de `npm test` conserva la ejecución Node y comprueba que Vitest recibe `NODE_ENV=test`, sin `DB_*`. La guarda tipada intercepta SQL antes del intento de abrir un socket. |
| CA-4 | Un fallo o cierre incierto impide el resultado exitoso. La regresión de seguridad exige rechazar un resultado reservado duplicado sin despachar el complemento y rechaza un complemento con código 0 si el cierre es incierto. |
| CA-5 | El complemento funcional simulado conserva cinco casos históricos de pedidos y su regresión de limpieza. Rechaza selecciones incompletas, duplicadas, modo incorrecto, casos omitidos y fallos. El duplicado que suplanta una omisión queda en RED. |
| CA-6 | Los puertos simulados del recorrido local Linux comprueban el inventario, el orden de los tramos y el cierre previo al complemento. |
| CA-7 | Las regresiones Linux rechazan evidencia y cobertura histórica insuficientes antes de conectar o cargar la suite. |
| CA-8 | Se conserva la retención y el bloqueo de una segunda admisión ante pérdida del ámbito o un backend simulado todavía activo. |

## Evidencia aislada

| Selección | Aprobadas | Fallos esperados |
| --- | ---: | ---: |
| Composición local y complemento con fixtures | 27 | 1 |
| Inventarios, descubrimiento y guarda | 3 | 3 |
| Admisión y cierre de seguridad simulados | 10 | 0 |
| Total | 40 | 4 |

La guarda de PostgreSQL se cargó desde la configuración habitual de Vitest en las tres corridas. Los subprocesos solo cargaron archivos de prueba sintéticos. En los perfiles simulados, la custodia, la reserva y el cierre se observaron mediante dobles. Los filtros excluyeron 40 pruebas ajenas a la selección. La ejecución operativa queda pendiente de sus perfiles autorizados y de las acreditaciones previas, incluidos CA-75/76. Pasaron `typecheck`, OpenSpec estricto y `git diff --check`.

```powershell
node node_modules/vitest/vitest.mjs run tests/vitest/integracion-runners-reserva.vitest.test.ts tests/vitest/activacion-funcional-docker.vitest.test.ts tests/vitest/funcional-local-linux.vitest.test.ts tests/vitest/recorrido-funcional-local.vitest.test.ts --reporter=dot --maxWorkers=2
node node_modules/vitest/vitest.mjs run tests/vitest/ca-6-8-runner-aggregation.vitest.test.ts --testNamePattern 'CA-31|aislamiento de procesos y PostgreSQL' --reporter=dot --maxWorkers=2
node node_modules/vitest/vitest.mjs run tests/vitest/integracion-seguridad-tp4.vitest.test.ts --testNamePattern 'batería|fuentes de esta revisión' --reporter=dot --maxWorkers=2
```
