# Gestión de pedidos

## Why

La funcionalidad 6 permite al personal consultar la cola de pedidos y actualizar su estado. El listado de cada mesa necesita los mismos filtros y límites que la consulta general, y dos acciones incompatibles sobre un pedido deben resolverse sin perder actualizaciones.

## What Changes

- Compartir el listado parametrizado entre Query.pedidos y Mesa.pedidos, con autorización independiente para BARISTA, MOZO y ADMIN. Aplicar los filtros, ordenar por ID numérico y luego aplicar el límite. El orden descendente es predeterminado en la raíz y fijo en la mesa (decisión 50).
- Habilitar cambiarEstadoPedido para BARISTA y ADMIN con validación de entradas y transiciones atómicas en el servicio.
- Conservar GET y PATCH REST durante la migración y registrar el riesgo de elusión de permisos y transiciones.

## Capabilities

### New Capabilities

- `gestion-pedidos`: listado del personal y control del ciclo de vida de los pedidos.

### Modified Capabilities

Ninguna.

## Impact

La implementación futura afecta a los resolvers, al servicio de pedidos y a las pruebas de integración. Aporta el listado compartido y reutiliza autorizacion-rol. Ambos cambios pueden iniciar TDD por separado con dobles de prueba. Al integrar con consulta-pedido se comparte un único adaptador de Pedido para los estados y el detalle histórico. La conexión de Mesa.pedidos requiere solo el resolver y el servicio de listado. Gestión conserva la base y el front. La incorporación de `orden` al SDL, la regeneración de tipos y el soporte de `ASC` corresponden a [cola-barra](../cola-barra/proposal.md) y no condicionan el cierre independiente de `gestion-pedidos`. DataLoader, su caché y sus pruebas quedan para la funcionalidad 10.
