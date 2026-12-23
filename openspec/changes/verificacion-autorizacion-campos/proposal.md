# Regresión de autorización de campos (falla 30)

## Why

La batería de seguridad no verifica por HTTP toda la matriz de roles de `Pedido.cliente` y `Mesa.pedidos` con los resolvers registrados. La mutación pública `crearPedido` permite observar ambos controles hoy. La auditoría no confirmó defectos en ellos.

## What Changes

- Agregar diez escenarios efectivos de regresión por HTTP con la aplicación real y recursos propios bajo la reserva exclusiva compartida. Los seis criterios conservan su alcance y CA-26 y CA-29 se verifican por separado para cada rol autorizado.
- Comprobar ocultamiento silencioso, errores públicos con datos parciales y acceso individual de cada rol autorizado.
- Presentar la adecuación operativa a revisión grupal antes de implementar. Conservar la excepción metodológica ya aprobada y aplicarla si la primera ejecución autorizada confirma un verde inicial.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `autorizacion` agrega CA-24 a CA-29 para la respuesta de creación. Se conservan las políticas y los criterios sobre consultas.

## Impact

C adapta los casos, hooks, agentes HTTP y recursos propios de la selección de `tests/seguridad-graphql.test.ts`. E integra el inventario efectivo, los runners y la acreditación con la infraestructura compartida. La validación persistente requiere una selección integrada y autorizada en un perfil existente y acreditado de la decisión 56, con destino privado, custodia vigente y ventana coordinada. La acreditación del recorrido de E cubre sus interfaces dentro de ese recorrido. Producción, SDL, dependencias, Docker, front y las consultas e historial a cargo de A quedan fuera del alcance de la adaptación de C.
