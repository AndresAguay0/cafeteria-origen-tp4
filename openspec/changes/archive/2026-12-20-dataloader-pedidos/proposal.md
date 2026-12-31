# Propuesta de DataLoader para pedidos

## Motivación

Una lectura por cada pedido, línea o mesa multiplica las consultas al recorrer el grafo. La funcionalidad 10 debe mantener acotado ese costo y evitar que una solicitud reutilice datos de otra.

## Cambios propuestos

- Agrupar ítems, productos históricos y pedidos de varias mesas con SQL parametrizado y DataLoader por solicitud.
- Conservar orden, repeticiones, importes, retiros y controles de acceso incluso con datos en caché.
- Medir el listado de 20 pedidos con líneas, productos y números de mesa. El máximo de tres consultas corresponde a cabeceras, ítems y productos. La mesa ya figura en la cabecera.
- Medir aparte la selección de Mesa.pedidos por estado y límite.

## Capacidades

### Nueva capacidad

- `dataloader-pedidos` garantiza correspondencia por clave, aislamiento y ausencia de N+1 en el grafo de pedidos.

### Capacidades modificadas

Ninguna. Quedan fuera los cambios al SDL, REST, front, persistencia y la agrupación de consultas raíz por ID mediante alias.

## Impacto

La integración futura afecta al contexto GraphQL, loaders, resolvers, servicios de lectura y pruebas funcionales. Requiere disponer de `dataloader` y coordinar las entregas pendientes de servidor-graphql, catalogo-productos, crear-pedido, consulta-pedido y gestion-pedidos. Este cambio de planificación solo agrega documentación.
