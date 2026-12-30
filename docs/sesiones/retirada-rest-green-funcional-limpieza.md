# Revisión del GREEN funcional y de limpieza

Base `569a88f`. Implementación acotada a las tareas 3.2 y 3.4.

## Cobertura funcional

Los recorridos históricos de autenticación, catálogo, pedidos y reportes usan GraphQL. Se conservaron las verificaciones de navegación y salud. Se migraron el detalle de pedido de `consulta-pedido-http` CA-18, la edición parcial de productos CA-22 y los accesos REST remanentes en los recorridos GraphQL de creación de pedidos y edición de usuarios.

Se retiraron únicamente dos cuerpos funcionales cuyo contrato REST se extinguió. `gestion-pedidos-limites` CA-27 exigía un listado REST sin límite y comprobaba la forma REST de la transición. Las aserciones vigentes tienen destino en CA-10 a CA-14 del mismo change y CA-20/21/26 de `gestion-pedidos-transiciones`. `resenas` CA-25 exigía autor desde el cuerpo, recortaba texto y aceptaba 501 caracteres por REST. Se conservan los casos GraphQL de autoría, texto literal y límites. Los destinos y las exclusiones por caso están detallados en la [matriz conciliada](retirada-rest-red-funcional-limpieza.md#matriz-funcional-por-caso).

Los cinco casos históricos de pedidos y los ocho de reportes conservan su delegación y se comprueba el total exacto de casos aprobados de cada suite hija. La limpieza histórica solo admite el ID identificado por GraphQL y acreditado contra las filas anteriores y posteriores. La transacción toma el bloqueo de escritura de ambas tablas durante la comprobación y el borrado. Antes de confirmar, comprueba que se restituyeron los pedidos e ítems anteriores.

## Participante reservado

CA-19 envía 20 unidades por `crearPedido`. CA-20 hace tres peticiones independientes para omitir mesa, omitir cliente y rechazar 21 unidades. La extracción de `data.crearPedido.id` ocurre antes de las aserciones. Se comprueba la exclusividad, se acreditan el ID y los campos persistidos y se conserva la limpieza transaccional por ID. El fallo funcional, el de limpieza y la pérdida de vigencia se conservan en la evidencia de error. El participante exige los nombres y niveles de los casos aprobados y rechaza archivos, capacidades o selecciones calificadas adicionales. Los propósitos autorizados y el recorrido CA-AM conservan su propio alcance.

## Verificación aislada

- Antes de adaptar el doble, la selección completa registró **84 fallos y 189 pases**. Los 84 se concentraron en los casos heredados de `correccion-limpieza-pedidos-test.vitest.test.ts` y fallaron en la comprobación de instrumentación. En 81 casos el registro mostró un rechazo de `/graphql` por el doble configurado para REST. Los otros tres agruparon varios rechazos de ese mismo transporte (los dos escenarios CA-AD-5 y CA-6).
- El doble histórico usa ahora `POST /graphql`, el sobre `data.crearPedido` y el ID como cadena. Las omisiones válidas de mesa y cliente tienen controles propios de restitución. El rechazo de 21 exige `BAD_USER_INPUT`, conteos intactos y cero borrados. El alta inesperada, con o sin respuesta parcial, conserva los fallos funcionales y solo admite la limpieza del ID acreditado. Se mantuvieron los controles de aislamiento, bloqueo, restitución y errores en todos los escenarios. Los 11 casos RED nuevos permanecen idénticos a `569a88f`.
- Con la guarda de PostgreSQL activa, pasaron **273/273 pruebas** de la selección completa y **34/34 regresiones directas** en `delegacion-limpieza-pedidos`, `reserva-pedidos-node`, `reserva-preparacion-pedidos` y `retirada-rest-servidor`. Las corridas aisladas posteriores dieron salida 0 y no reprodujeron fallos funcionales.
- Pasaron `npm run typecheck`, `openspec validate retirada-rest --strict` y `git diff --check`. CA-21, CA-12 y la restitución operativa de las selecciones histórica y reservada siguen pendientes de PostgreSQL. Las casillas 3.2 y 3.4 quedan abiertas para esa acreditación.

### Resultados por caso recuperados del log de 24d0bdb

El stdout bajo custodia de la corrida Windows de origen_test en 55433 tiene SHA-256 0B761426E7D9424991235D0A8B8600001E9E143789C7A851D46FAA5C12AF57EB. Registra como aprobados Administración de productos CA-21 (consulta de un pedido con producto dado de baja) y Reportes GraphQL CA-12 (comparación de cuatro reportes con la fixture conocida). Son resultados individuales de 24d0bdb. La corrida integral terminó con salida 1 y la delegación histórica dejó una marca retenida. El cierre y la recuperación posterior tienen evidencia separada. Este cotejo no acredita la batería completa ni traslada automáticamente los dos resultados a otra revisión.
