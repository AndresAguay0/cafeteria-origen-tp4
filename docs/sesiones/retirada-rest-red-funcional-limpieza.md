# Inicio de RED funcional y de limpieza en `retirada-rest`

Base `cf480e1`. Alcance limitado a 3.1 y 3.3. La conciliación identifica la aserción que se conserva y su destino. Una referencia a una suite identifica cobertura prevista. La ejecución aislada de puertos o DOM aporta evidencia de ese nivel y la acreditación con PostgreSQL sigue pendiente.

## Matriz funcional por caso

Los destinos de la tabla son archivos de `tests/`. «Migración» identifica los siete casos de `migracion-tests-funcionales-tp4.preparacion.ts`. Su certificación se mantiene separada de la reserva de CA-19 y CA-20.

| Caso de origen | Aserción conservada y destino |
| --- | --- |
| `auth.test.ts` · login válido | Identidad y cookie de sesión en `sesion.test.ts` CA-1 y migración CA-1. |
| `auth.test.ts` · usuario tras login | `yo` devuelve la identidad de esa cookie en `sesion.test.ts` CA-2 y migración CA-1. |
| `auth.test.ts` · contraseña incorrecta | `UNAUTHENTICATED` en `seguridad-sesion-graphql.test.ts` CA-5. |
| `auth.test.ts` · usuario inexistente | `UNAUTHENTICATED` en `seguridad-sesion-graphql.test.ts` CA-4. |
| `auth.test.ts` · consulta anónima | Ausencia de sesión en `sesion.test.ts` CA-20 como `yo: null`. El 401 era propio de REST. |
| `auth.test.ts` · logout | Cierre, vencimiento de cookie e invalidación de la sid anterior en `sesion.test.ts` CA-12/13 y migración CA-2. |
| `productos.test.ts` · catálogo completo | Lista pública de 20 activos, con orden y contenido en `catalogo-graphql.test.ts` CA-1. |
| `productos.test.ts` · tres orígenes y pastelería | Variedades y tipos en `catalogo-graphql.test.ts` CA-1/2 y nombres de referencia en migración CA-3. |
| `productos.test.ts` · nueve expresos | Conteo exacto en `catalogo-graphql.test.ts` CA-2. |
| `productos.test.ts` · dos productos de pastelería | Conteo exacto en `catalogo-graphql.test.ts` CA-2. |
| `productos.test.ts` · filtro Colombia | Seis cafés de Colombia en `catalogo-graphql.test.ts` CA-3. |
| `productos.test.ts` · fórmula de precio | Espresso 2500 + 18 × 140 = 5020 y muffin 2500 en `catalogo-graphql.test.ts` CA-16/17. |
| `productos.test.ts` · precios del parcial | Migración CA-3 exige 20 activos y los seis pares nombre/precio originales: 5020, 11140, 4040, 9200, 2500 y 4200. |
| `productos.test.ts` · detalle existente | Identidad, datos y precio del espresso y el muffin en `catalogo-graphql.test.ts` CA-16/17. |
| `productos.test.ts` · detalle inexistente | `producto: null` y respuesta sin errores en `catalogo-graphql.test.ts` CA-18. El 404 era propio de REST. |
| `pedidos.test.ts` · total mixto | Migración CA-4 exige cantidades, subtotales y total del pedido de Ana en mesa 3. |
| `pedidos.test.ts` · precio por cantidad | Migración CA-5 exige tres filtrados de 6700 y total 20100. `crear-pedido.test.ts` conserva creación e importes persistidos. |
| `pedidos.test.ts` · listado de todas las mesas | Listado autenticado sin filtro de mesa, incluido retiro, en `gestion-pedidos-filtros.test.ts` CA-5/6. |
| `pedidos.test.ts` · detalle e ítems | Migración CA-6 y `consulta-pedido-{http,detalle}.test.ts` conservan pedido identificado, ítems e importes. La visibilidad del cliente se valida por rol. |
| `pedidos.test.ts` · cambio de estado | `gestion-pedidos-mutacion.test.ts` y `gestion-pedidos-transiciones.test.ts` CA-20 comprueban la transición a preparación, persistencia e importes históricos. |
| `pedidos.test.ts` · CA-19 | Alta reservada de 20 unidades y total esperado. El máximo REST de 100 se extingue. El RED verifica el transporte y la restitución por ID acreditado. |
| `pedidos.test.ts` · CA-20 sin mesa | Alta válida para retiro, verificación de campo ausente y limpieza por ID. `crear-pedido.test.ts` CA-3 cubre la ausencia de mesa con cliente propio. El recorrido reservado tiene su propio RED. |
| `pedidos.test.ts` · CA-20 sin cliente | Alta válida en mesa, verificación de cliente ausente y limpieza por ID. `crear-pedido.test.ts` CA-2 cubre el caso funcional. El recorrido reservado tiene su propio RED. |
| `pedidos.test.ts` · CA-20 cantidad 21 | `BAD_USER_INPUT` en `crear-pedido.test.ts` CA-10. El RED reservado agrega el subcaso y exige conteos intactos y cero borrados ante rechazo confirmado. |
| `reportes.test.ts` · facturación | Importe redondeado y cantidad de pedidos en `reportes-graphql.test.ts` CA-3. |
| `reportes.test.ts` · incremento de facturación | Migración CA-7 exige incremento de 10040 y un pedido, y recuperación del resultado inicial tras limpiar. |
| `reportes.test.ts` · agrupación por tipo | Tipos, unidades y orden exactos en `reportes-graphql.test.ts` CA-4. |
| `reportes.test.ts` · más vendido | Identidad y unidades del ganador en `reportes-graphql.test.ts` CA-5 y desempate por menor ID en CA-6. |
| `reportes.test.ts` · filtro de variedad | Filas de unidades e importes por producto en `administracion.test.ts` CA-14/17. |
| `reportes.test.ts` · página principal | Se conserva la comprobación de estáticos. Verificación HTTP aislada realizada en 2.2. |
| `reportes.test.ts` · panel | Se conserva la comprobación de estáticos. Verificación HTTP aislada realizada en 2.2. |
| `reportes.test.ts` · salud | Se conserva `GET /api/salud`. `vitest/retirada-rest-servidor.vitest.test.ts` CA-2 lo comprobó en 2.2. |
| `reportes-graphql.test.ts` · CA-12 | Consulta sin filtros contra una fixture de PostgreSQL en tablas temporales. Dos pedidos, uno cancelado, dan 302 facturados y ticket 151. Unidades 4/4/2 y ganador de ID 10 por desempate. El esperado sale de la fixture. Ejecución pendiente. |
| `consulta-pedido-http.test.ts` · CA-18 | Detalle, ítems e importes pasan a los casos GraphQL de consulta de pedido CA-1 a CA-17. CA-4/5 conserva `pedido: null` sin errores para los IDs ausentes o inválidos aplicables. Se extinguen los 400/404 y el formato REST de este caso. |
| `gestion-pedidos-limites.test.ts` · CA-27 GET | Los filtros y límites de GraphQL se ejercitan en CA-10 a CA-14. El listado REST sin límite pierde vigencia. |
| `gestion-pedidos-limites.test.ts` · CA-27 PATCH | La transición y los datos persistidos se conservan en `gestion-pedidos-transiciones.test.ts` CA-20/21 y los errores en CA-26. |
| `administracion-productos.test.ts` · CA-21 | El mismo `pedido(id)` se consulta sin sesión antes y después de `eliminarProducto` como ADMIN. Se exige el ítem exacto, subtotal y total de 5000, y baja lógica. La limpieza de pedidos de la suite usa los IDs registrados. Ejecución pendiente. |
| `administracion-productos.test.ts` · CA-22 | Edición parcial, campos omitidos, opcionales y reactivación en CA-8/12/16. |
| `seguridad-administracion-productos.test.ts` · CA-23 | Validaciones sin efectos aplicables en CA-5/9/10/11 y sus subcasos. El HTTP 400 era propio de REST. |
| `seguridad-administracion-productos.test.ts` · CA-24 | Conflicto sin escrituras y `BAD_USER_INPUT` en CA-6/7/13. El HTTP 409 era propio de REST. |
| `seguridad-administracion-usuarios.test.ts` · CA-22 | Contraseña propia y revocación en `administracion-usuarios.test.ts` CA-4/5/7/8 y rechazo en seguridad CA-6. |
| `seguridad-administracion-usuarios.test.ts` · CA-23 | Edición y revocación en los CA-9 a CA-21 de administración de usuarios y su suite de rechazos. |
| `usuarios-rest` · CA-1 y CA-2 | Cambio de rol ajeno y cierre de sesiones con conservación de las ajenas en `administracion.test.ts` CA-5/11/12. |
| `usuarios-rest` · CA-3 y CA-4 | Prohibición de cambiarse el rol en administración CA-7 y rechazo de `rol` en `seguridad-administracion-usuarios.test.ts` CA-14. |
| `usuarios-rest` · CA-5 | La excepción REST para no revocar al pedir el mismo rol se extingue por decisión 44. |
| `usuarios-rest` · CA-6 | Roles inválidos e inexistentes en administración CA-8/10/13. |
| `usuarios-rest` · CA-7 | Edición del nombre y preservación de los demás campos en administración de usuarios CA-9 a CA-21. |
| `resenas.test.ts` · CA-25 | Autoría de sesión, máximo y guardado literal se conservan en CA-6 a CA-19 de reseñas. Autor suministrado y recorte de 501 caracteres eran exclusivos de REST. |
| `servidor-graphql.test.ts` · CA-2 | Salud y 404 bajo `/api` comprobados por `vitest/retirada-rest-servidor.vitest.test.ts` en 2.2. |
| `seguridad-graphql.test.ts` · CA-24 | El límite de body de GraphQL conserva su alcance. La comprobación aislada de servidor en 2.2 conservó el 404 para un cuerpo permitido en `/api`. |
| `seguridad-csrf-token-graphql.test.ts` · sesión CA-32 | Ambos 404 del GET de token anterior conservados en la selección aislada de 2.2. |
| `seguridad-imagenes-ruta.test.ts` · imágenes CA-12 | El nombre anterior responde 404 con y sin ADMIN en la selección aislada de 2.2. |

Los dobles DOM de la matriz se ajustaron en 2.4. En esta fase se reejecutaron catálogo, sesión, detalle de carrito y reportes del panel como regresiones aisladas de consumidores. Las referencias a seguridad son destinos de la matriz funcional. La modificación de esas suites y la retirada de casos históricos quedan fuera de este RED.

## RED aislado de limpieza

- CA-4/5 comprueban el máximo 20, el importe y la captura temprana de `data.crearPedido.id`, con filas coincidentes previas. La limpieza solo puede borrar ese ID acreditado, con bloqueo y transacción en el mismo cliente.
- CA-6/7 cubren las dos omisiones válidas, el rechazo de 21 y el alta inesperada con esa cantidad. Se exige la restitución del estado previo en las altas acreditadas y que un rechazo confirmado conserve ambos conteos sin invocar el borrado.
- CA-8/9/10 conservan los escenarios de ID ausente o anterior, altas ambiguas, errores de aserción y borrado, y pérdida de vigencia. Las comprobaciones preexistentes de CA-4 a CA-10 y CA-AD-1 a CA-AD-6 siguen usando el mecanismo de reserva real dentro de la VM con puertos simulados.
- CA-11/CA-AD-5 exigen que el registro reservado ejecute CA-19 y los tres subcasos de CA-20 sin inicializar la vía histórica. CA-1/2/3 y la acreditación conjunta de CA-11 requieren la batería histórica y el perfil reservado aprobados. Sus comprobaciones de restitución por IDs siguen pendientes de ejecución real.

La selección aislada dio **11 fallos esperados y 262 pruebas aprobadas** en nueve archivos. Ocho casos todavía invocan `/api/pedidos`, dos no envían ninguna petición porque falta el subcaso de 21 y la verificación de registro detecta esa misma omisión. Las aserciones GraphQL posteriores dependen del cambio de transporte en 3.4. La guarda de PostgreSQL estuvo activa y se mantuvo la separación de los CA-AM de migración funcional. Pasaron `typecheck`, OpenSpec estricto y `git diff --check`.

## Impedimento de ejecución

CA-21 necesita insertar, consultar y dar de baja un producto del pedido real. CA-12 necesita una conexión PostgreSQL para crear las tablas temporales, ejecutar las consultas de los servicios y revertir la transacción. Los recorridos de limpieza que comparan filas reales también necesitan la reserva exclusiva de PostgreSQL y la selección acreditada. Estos casos y la batería funcional quedan pendientes por el alcance autorizado. Los dobles solo verifican los puertos y los controles aislados, sin acreditar escrituras, persistencia ni restitución reales.

Selección ejecutada desde el worktree

```powershell
$seleccionRed = @(
  'tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts',
  'tests/vitest/adopcion-reserva-reversion-pedidos.vitest.test.ts',
  'tests/vitest/reserva-pg-guard.vitest.test.ts',
  'tests/vitest/migracion-funcional-recorrido.vitest.test.ts',
  'tests/vitest/frontend-catalogo-consulta.dom.vitest.test.ts',
  'tests/vitest/frontend-sesion-inicio.dom.vitest.test.ts',
  'tests/vitest/frontend-sesion-cierre.dom.vitest.test.ts',
  'tests/vitest/frontend-carrito-pedidos-seguimiento.dom.vitest.test.ts',
  'tests/vitest/frontend-admin-reportes.dom.vitest.test.ts'
)
node node_modules/vitest/vitest.mjs run @seleccionRed --reporter=dot
```
