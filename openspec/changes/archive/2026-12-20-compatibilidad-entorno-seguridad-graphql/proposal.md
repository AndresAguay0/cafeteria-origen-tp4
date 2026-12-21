# Compatibilidad del entorno de las pruebas de seguridad GraphQL

## Why

La ejecución principal con la infraestructura de `base-testing` (PR #149) usa `NODE_ENV=test`. Cinco pruebas comprueban explícitamente `development` para observar sugerencias, trazas, rechazo del cuerpo e introspección en las condiciones contratadas. Aceptar `test` en esas aserciones perdería cobertura.

## What Changes

- Ejecutar los cinco cuerpos originales una vez por selección en procesos configurados desde el inicio para desarrollo cuando la batería corre en testing. Mantener la ejecución directa en desarrollo.
- Exigir evidencia individual de ejecución y éxito, conservar el entorno principal y el aislamiento de PostgreSQL.
- Mantener los contratos históricos completos mediante requisitos adicionales de ejecución. La aprobación grupal y la acreditación del entorno quedan pendientes.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `servidor-graphql` agrega garantías para CA-17, CA-12 y CA-22.
- `limites-consulta` agrega garantías para CA-12 y CA-13.

## Impact

Solo afecta a la futura ejecución de `tests/seguridad-graphql.test.ts` y `tests/seguridad-limites-consulta.test.ts`. Se mantienen producción, SDL, frontend, validación, permisos, errores, dependencias, scripts, configuración, Docker, `tests/aislar-pg.cjs` y la infraestructura y contratos de E. Sin reset ni seed globales. Rigen las decisiones 30, 31, 34, 38, 49, 51 y 56.
