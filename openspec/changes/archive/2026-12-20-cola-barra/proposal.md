# Cola de barra

## Motivación

Si hay 51 pedidos pendientes, recuperar los 50 ID mayores deja fuera al de menor ID en cada actualización. La decisión 50 permite que la barra elija los primeros de cada estado sin alterar las consultas actuales del panel.

## Cambios propuestos

- Incorporar solo en `Query.pedidos` el argumento opcional `orden` del enum `OrdenPedido`. Conservar `DESC` al omitirlo o enviar `null`.
- Filtrar, ordenar por ID numérico y limitar cada listado por separado. Restringir la dirección SQL a dos opciones fijas.
- Verificar que `ConsultarBarra` recupere los 50 ID menores por estado en una sola operación y medir el trabajo SQL del grafo con DataLoader.

## Capacidades

### Nueva capacidad

- `cola-barra` — Selección de pedidos por orden explícito y cobertura de las dos columnas activas desde GraphQL.

### Capacidades modificadas

Ninguna de las consolidadas. Los ajustes propuestos a cambios en curso se detallan en [el diseño](design.md) y requieren consulta previa.

## Impacto

**A** se ocupa del contrato GraphQL, los tipos generados, el resolver, el servicio de pedidos y las verificaciones de integración y rendimiento. El esquema solo se tocará tras aprobar la especificación.

**D** administra el documento de consulta del cliente, la pantalla, los avisos por columna y la actualización cada 10 segundos en `frontend-barra`.

Se mantienen REST, `Mesa.pedidos`, permisos, mutaciones y límites generales. Quedan fuera la paginación y la creación de un campo raíz adicional.
