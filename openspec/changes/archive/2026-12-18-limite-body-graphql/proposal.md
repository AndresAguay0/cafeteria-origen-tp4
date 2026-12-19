# Propuesta de límite del cuerpo JSON de GraphQL

## Why

La falla 32 quedó abierta en el diseño de `servidor-graphql`. Express ya limita el cuerpo a 100 KiB, pero el rechazo ocurre antes de Apollo y el manejador general devuelve el mensaje del parser. Falta acordar la respuesta pública y comprobar la frontera exacta.

## What Changes

- Mantener el máximo inclusivo de 102 400 bytes para POST /graphql con JSON.
- Responder al exceso con HTTP 413, un único error BAD_USER_INPUT y el mensaje fijo vigente, sin ejecutar resolvers.
- Cubrir el contrato y la independencia de REST en la batería de seguridad.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `servidor-graphql`: agregar el requisito de tamaño del cuerpo JSON y sus criterios CA-18 a CA-24.

## Impact

El futuro cambio afecta al manejo de errores de entrada en Express y a `tests/seguridad-graphql.test.ts`. Los consumidores del 413 de GraphQL pasarán de recibir `error` a recibir `errors`. Se conservan SDL, permisos, rutas REST, dependencias y comandos. La implementación requiere aprobación previa del PR de especificación hacia `dev`.
