## Why

La migración aprobada de CSRF exige acreditar el aislamiento antes del primer rojo HTTP de sesion CA-24 a CA-29 mientras falte la base exclusiva de la decisión 56. El auxiliar reconoce un solo archivo y el supervisor solo acredita éxitos.

## What Changes

- Autorizar exactamente dos suites de node:test y proteger cada una desde la carga hasta la salida.
- Ampliar los experimentos inertes, conservar las regresiones de límites y separar la evidencia de aislamiento del resultado funcional.
- Introducir modos explícitos para comprobar el futuro rojo y verde sin relajar aserciones.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `testing-infrastructure` recibe requisitos adicionales de aislamiento selectivo y acreditación de resultados. La capacidad está declarada en el cambio activo infra-testing y pendiente de consolidación.

## Impact

Propuesta documental pendiente de aprobación. El trabajo posterior afecta a tests/aislar-pg.cjs, tests/comprobar-aislamiento.cjs y controles inertes. La suite CSRF, su incorporación al inventario y el campo pertenecen a migracion-csrf-token-graphql. Se preservan producción, SDL, scripts, dependencias, Vitest y las expectativas de límites. No habilita otras suites ni reemplaza la decisión 56.
