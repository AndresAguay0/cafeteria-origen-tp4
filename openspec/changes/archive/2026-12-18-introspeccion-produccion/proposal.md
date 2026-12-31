# Cobertura de introspección por entorno

## Why

Apollo ya protege el esquema en producción (falla 25, decisión 38). El diseño archivado de `servidor-graphql` delegó la comprobación a `scripts/verificar-introspeccion.sh`. La batería de seguridad cubre los límites de consulta pero podría pasar aunque se habilitara la introspección en producción.

## What Changes

- Incorporar cobertura de regresión de la protección preexistente en `npm run test:seguridad`.
- Comprobar el rechazo de `__schema` y `__type` con errores públicos fijos y el funcionamiento de `__typename` en producción.
- Verificar la introspección estándar en desarrollo y conservar el script como control complementario.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `servidor-graphql` incorpora CA-25 a CA-28. El cambio `limite-body-graphql` ya ocupa CA-18 a CA-24.

## Impact

Se reutilizará `tests/seguridad-graphql.test.ts` y las dependencias actuales. Se mantienen producción, SDL, permisos, validación, mensajes, comandos y límites.

El PR de especificación hacia `dev` requiere aprobación grupal de los criterios y de una excepción al flujo rojo-verde de AGENTS.md. Si todo pasa de entrada, registrar el verde inicial y proponer solo un commit de tests tras la especificación, sin commit vacío de producción. No fabricar un rojo debilitando la protección, usando expectativas falsas o provocando errores de infraestructura. Ante un incumplimiento real, detenerse y analizarlo antes de tocar producción. Aplicar TDD rojo-verde si corresponde y se aprueba la corrección.
