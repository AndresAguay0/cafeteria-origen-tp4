# Proposal

## Why

La funcionalidad 4 permite pedir desde el menú sin iniciar sesión, tanto para una mesa como para retirar. El servicio actual exige mesa y cliente y puede dejar pedidos incompletos si falla una escritura.

## What Changes

- Exponer `crearPedido` con mesa y cliente opcionales y validar la entrada con Zod.
- Admitir entre 1 y 20 renglones y entre 1 y 20 unidades por renglón, incluso si se repite un producto.
- Rechazar mesas inválidas y productos inexistentes o inactivos con `BAD_USER_INPUT`.
- Calcular los importes con `calcularPrecio` y guardar el pedido completo en una transacción con estado inicial `PENDIENTE` en GraphQL.
- Mantener el contrato REST hasta completar la migración general.

## Capabilities

### New Capabilities

- `crear-pedido` cubre la creación pública, la validación, los importes y la persistencia atómica del pedido.

### Modified Capabilities

Ninguna. Se respeta el acceso público definido en CA-10 de `autorizacion-rol`.

## Impact

La implementación futura afectará a los resolvers de mutación y campos del pedido, al servicio de pedidos y a las pruebas. Requiere el servidor GraphQL, tipos generados, Zod y PostgreSQL. Se mantienen el SDL, las tablas y el frontend.
