# Regresión de autorización de campos (falla 30)

## Why

La batería de seguridad no verifica por HTTP toda la matriz de roles de `Pedido.cliente` y `Mesa.pedidos` con los resolvers registrados. La mutación pública `crearPedido` permite observar ambos controles hoy. La auditoría no confirmó defectos en ellos.

## What Changes

- Agregar seis escenarios de regresión por HTTP con la aplicación real y datos aislados.
- Comprobar ocultamiento silencioso, errores públicos con datos parciales y acceso individual de cada rol autorizado.
- Solicitar aprobación grupal para registrar un verde inicial si se confirma el comportamiento vigente.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `autorizacion` agrega CA-24 a CA-29 para la respuesta de creación. Se conservan las políticas y los criterios sobre consultas.

## Impact

La implementación futura se limita a `tests/seguridad-graphql.test.ts`, ya incluido en `test:seguridad`. Requiere PostgreSQL local de pruebas. Se mantienen producción, SDL, dependencias, scripts, Docker y front sin cambios. El historial y las consultas pendientes del integrante A quedan fuera del alcance.
