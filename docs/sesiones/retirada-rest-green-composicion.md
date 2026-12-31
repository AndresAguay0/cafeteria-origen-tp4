# GREEN aislado de composición de runners

Base `11f949f`. Alcance de 5.2 sobre el [RED revisado de 5.1](retirada-rest-red-composicion.md).

| Fallo de 5.1 | Ajuste de 5.2 |
| --- | --- |
| Selección explícita de seguridad | El comando y el inventario coinciden después de retirar de la selección las tres suites de rutas REST deshabilitadas. Los destinos GraphQL y la subida de imágenes conservan sus entradas. |
| Fixture de inventario raíz | Las tres suites se trasladaron a `tests/historicos-rest/`. Sus cuerpos y aserciones se conservaron. Se ajustaron únicamente los imports relativos y las referencias de la composición de seguridad y de descubrimiento. |
| Hook reservado descubierto por `test:todo` | El glob sigue limitado a `tests/*.test.ts`. Node excluye el bloque `Pedidos reservados` con el mismo selector del complemento histórico. Las pruebas ordinarias de pedidos siguen en el inventario. |
| Omisión oculta por un duplicado | El reportero exige identidades distintas en el archivo de conteo fijo y rechaza argumentos duplicados. Conserva el conteo previo, las exclusiones aprobadas y las comprobaciones de resultado y cierre. |

Los equivalentes por caso figuran en la [matriz de seguridad](retirada-rest-red-seguridad.md#casos-de-transición-de-la-matriz). Reportes y reseñas conservan comprobaciones de autorización en GraphQL. Las aserciones aplicables a CSRF de productos conservan los rechazos de Apollo y los controles de origen, sesión y token en imágenes. La lista funcional y las exclusiones vigentes de seguridad se mantienen. Ninguna selección reservada obtiene una nueva autorización.

Cada selección reservada de seguridad coteja su propio grafo antes del despacho, aunque comparta el archivo de entrada con otra capacidad. Las huellas históricas se conservan. La revisión definitiva de fuentes, CA-75/76 y las acreditaciones de persistencia y cierre del perfil real siguen pendientes.

## Cotejo de las tres suites archivadas

| Suite y casos | Equivalente o motivo aprobado |
| --- | --- |
| Reportes REST CA-1 | `seguridad-reportes-graphql.test.ts` CA-1 comprueba cuatro consultas sin cookie y `seguridad-administracion-graphql.test.ts` CA-1 comprueba `reportePorOrigen` sin cookie. Los dos subcasos nuevos comprueban sid desconocida y sesión ADMIN vencida en las cinco consultas. En cada petición con sesión vencida se registra una sid distinta y luego se comprueba su eliminación. |
| Reportes REST CA-2 | `seguridad-reportes-graphql.test.ts` CA-2 y `seguridad-administracion-graphql.test.ts` CA-2 verifican los roles ajenos a ADMIN. |
| Reportes REST CA-3 | `reportes-graphql.test.ts` CA-3/4/5/7/12 y `administracion.test.ts` CA-14/17 cubren los resultados para ADMIN de los cinco reportes. |
| Reseñas REST CA-1 y CA-2 | `seguridad-resenas-graphql.test.ts` CA-21/22 conserva el rechazo y comprueba que la reseña permanezca. |
| Reseñas REST CA-3 y CA-4 | `resenas.test.ts` CA-20/23 y `seguridad-resenas-graphql.test.ts` CA-24 conservan el borrado autorizado y los errores de identificación. |
| Reseñas REST CA-5 | Se extingue el token de esa ruta. La spec aprobada conserva la protección de transporte en `seguridad-graphql.test.ts` CA-5/6/7, con cero ejecuciones de la mutación ante rechazo. |
| CSRF de productos CA-1/2/3 y CA-4 | Se extingue el POST REST y su token. `seguridad-graphql.test.ts` CA-5/6/7 cubre el transporte y `administracion-productos.test.ts` CA-3 conserva el alta. |
| CSRF de productos CA-5/6/7 y CA-8 | Se extingue el PUT REST. Se conserva la protección de Apollo y la edición en `administracion-productos.test.ts` CA-8/12/16. |
| CSRF de productos CA-9/10/11 y CA-12 | Se extingue el DELETE REST. Se conserva la protección de Apollo y la baja lógica en `administracion-productos.test.ts` CA-17/18. |
| CSRF de productos CA-13/14/15 | `retirada-rest-sesion-seguridad.vitest.test.ts` verifica en imágenes el Referer ajeno, la precedencia del origen y el token cruzado, con cero escrituras ante los rechazos. |

La [matriz aprobada](../../openspec/changes/archive/2026-12-31-retirada-rest/design.md#matriz-de-seguridad-y-de-transporte) exige las dos variantes de sesión en reportes. Pasaron **2/2 subcasos de Reportes CA-1** con Apollo y Supertest, diez solicitudes en total. La ejecución de Node filtró el bloque `Reportes GraphQL · CA-1 sin persistencia` y precargó una guarda que bloquea `connect` y `query` de `Pool` y `Client` de PostgreSQL. Las diez solicitudes devolvieron `UNAUTHENTICATED` sin datos. Se verificó que las cinco sesiones vencidas se quitaron del almacén. Los dos subcasos pasaron en su primera ejecución. Las acreditaciones reales siguen pendientes.

## Evidencia aislada

Pasaron **44/44 pruebas** de la selección RED con la guarda PostgreSQL activa. Fueron 28 de composición local y complemento simulado, seis de inventarios, descubrimiento y guarda, y diez de admisión y cierre de seguridad. Se conservaron las cuatro suites modificadas en el RED de 5.1. Se verificaron los tres archivos históricos contra sus originales. Las comprobaciones finales del agregador y la admisión volvieron a pasar en 15 pruebas, 14 de ellas repetidas de la selección RED.

Pasaron `typecheck`, OpenSpec estricto y `git diff --check`. Las pruebas usaron fixtures locales y puertos simulados. La verificación real de 5.3 sigue pendiente.

### Revisión posterior del grafo TP4

Tras la corrida local sobre 24d0bdb, cuatro regresiones aisladas quedaron bloqueadas en la admisión, antes del despacho de seguridad. Se cotejaron las dependencias añadidas y se actualizaron 13 huellas específicas de TP4. Se conservaron las 73 huellas históricas, los inventarios, la separación de CA-31 y los rechazos por fuentes alteradas. Los despachos simulados TP4 usan el árbol actual. CA-31 sigue cotejando su revisión histórica.

Pasaron 27 pruebas seleccionadas en cuatro archivos con la guarda de PostgreSQL, incluidas las cuatro regresiones pendientes. La evidencia es aislada. Las acreditaciones de CA-75/76 y los perfiles reales siguen abiertas, así como el fallo de ping en Windows observado en la corrida local.
