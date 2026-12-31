# Carrito, creación y seguimiento público de pedidos

## Motivación

El sitio del TP4 envía pedidos por REST y pide mesa y nombre. La migración debe permitir retirar por barra, proteger el carrito cuando el resultado es incierto y ofrecer una consulta pública por número de pedido.

## Cambios propuestos

- Mantener la persistencia del carrito y permitir corregir datos inválidos antes del envío.
- Crear pedidos sin sesión mediante el cliente compartido, impedir envíos simultáneos y limpiar el carrito solo tras confirmar la creación.
- Consultar y actualizar manualmente el estado, los renglones e importes históricos sin exponer datos privados.

## Capacidades

### Nuevas

- `frontend-carrito-pedidos` cubre la preparación, confirmación y consulta del pedido desde la página principal.

### Modificadas

Ninguna especificación consolidada se edita aquí. Se propone sustituir la exigencia transitoria del POST REST de CA-16 de `frontend-catalogo` mediante la revisión separada descrita en el diseño. La transición requiere aprobación antes de reemplazar esa expectativa en las pruebas.

## Impacto

La implementación futura afecta a `src/public/index.html`, `src/public/js/app.js`, los estilos que requiera la pantalla y las pruebas del frontend. Depende de `cliente-graphql`, `frontend-catalogo`, `crear-pedido`, `consulta-pedido` y la infraestructura de pruebas de E.

Quedan fuera los cambios al SDL, resolvers, rutas del servidor, autenticación, panel, barra del personal, cambio de estado, historial persistente, consultas periódicas e idempotencia del servidor.
