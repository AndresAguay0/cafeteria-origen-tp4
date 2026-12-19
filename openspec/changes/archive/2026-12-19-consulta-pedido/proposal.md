# Consulta pública de un pedido

## Why

La funcionalidad 5 permite seguir un pedido sin iniciar sesión. Durante la migración a GraphQL, el detalle debe conservar los importes de la compra y proteger los datos del cliente y de otras mesas.

## What Changes

- Resolver `pedido(id)` con estado, ítems y total históricos, incluso si se desactivó un producto.
- Devolver null sin errores ante ausencia o ID fuera de dominio. Distinguir los errores de coerción del SDL.
- Aplicar los permisos de `autorizacion-rol` en los campos sensibles y parametrizar las lecturas SQL.
- Conservar REST transitoriamente y señalar la exposición de cliente para revisión del equipo.

## Capabilities

### New Capabilities

- `consulta-pedido`: seguimiento público por identificador con privacidad por campo.

### Modified Capabilities

Ninguna.

## Impact

La implementación futura abarca los resolvers de consulta y campos anidados, el servicio de pedidos y las pruebas de integración. Depende del servidor GraphQL y de los controles de autorización compartidos. Se mantienen el SDL, la base, el front y las rutas REST.

## Dependencias pendientes

- **Gestión de pedidos.** Este cambio controla el acceso a Mesa.pedidos. El futuro cambio de gestión aportará el listado compartido, sus filtros y límites.
- **Funcionalidad 10.** Este cambio lee productos por lote parametrizado. La implementación de DataLoader, la caché por solicitud y sus pruebas específicas quedan para la funcionalidad 10.
