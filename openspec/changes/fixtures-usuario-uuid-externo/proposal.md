## Why

El diseño aprobado de `verificacion-autorizacion-campos` pide un UUID por caso y rol que identifique cliente, producto y usuario. `conUsuarioExclusivo(rol, caso)`, integrado en el PR #169, genera internamente el sufijo del username. El integrante C necesita pasarle el UUID que ya usa el escenario de falla 30 y conservar la comprobación de propiedad del fixture.

## What Changes

- Agregar un tercer argumento opcional `{ uuid }`. Validar el UUID externo y el username resultante antes de acceder a la base. Conservar la llamada de dos argumentos y su generación aleatoria.
- Usar `fx_` seguido del UUID v4 canónico completo en minúsculas. Conservar la comprobación de colisiones, la contraseña independiente, las guardas de conexión y los criterios de recuperación y limpieza.

- Definir pruebas aisladas de Vitest. La adopción en falla 30 y el uso desde una ejecución reservada corresponden a sus respectivos cambios.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `testing-infrastructure` — Agregar requisitos del fixture reutilizable de usuarios, con criterios desde CA-14. El contrato previo de esta capacidad está integrado en `infra-testing`, con CA-1 a CA-13. Los criterios de sesión, creación de pedidos y autorización conservan su numeración y sus expectativas.

## Impact

La implementación futura se concentra en `tests/usuario-exclusivo.ts`, una suite nueva de Vitest y la documentación de fixtures. La aprobación de este delta cubre la interfaz y el ciclo de vida del usuario de prueba. La falla 30 conserva los recursos y escenarios a cargo de C y requiere acreditación según `reserva-exclusiva-testing` antes de su ejecución real.
