## Why

CA-10 de `correccion-limpieza-pedidos-test` exige detener el arranque o la limpieza si no se puede acreditar el aislamiento. El RED `c035873` está pendiente de GREEN. La falla 30 de `verificacion-autorizacion-campos` y las regresiones persistentes de `adaptacion-tests-tp4-csrf-graphql` tienen la misma precondición. Los validadores de `base-testing` identifican la conexión y sus permisos. Playwright ya coordina un recorrido propio. Falta una acreditación reutilizable, anterior a la carga de la aplicación y vigente hasta el cierre confirmado.

## What Changes

- Definir una entrada explícita de integración que supervisa una ejecución sobre un destino privado previamente aprovisionado y autorizado. Acreditar pertenencia, destino, capacidades y vigencia en cada proceso con acceso a aplicación o base.
- Reutilizar el bloqueo de sesión y la vigilancia de Playwright como coordinación complementaria. Exigir un registro operativo persistente por destino, supervisión de procesos y una frontera de acceso verificable para cada modalidad.
- Mantener protegidas la preparación, las operaciones HTTP y SQL, la verificación de estado persistido, la limpieza propia y el cierre. Retener el destino ante un cierre incierto e informar las incidencias sin secretos.
- Incorporar criterios verificables con Vitest aislado. Las pruebas reales de cada consumidor y sus selecciones quedan sujetas a sus cambios y aprobaciones.

## Capabilities

### New Capabilities

- `reserva-exclusiva-testing` — Admisión, acreditación y cierre de recorridos que necesitan exclusividad sobre una base de testing.

### Modified Capabilities

Ninguna. La capacidad depende de `base-testing` para el destino, el rol, los privilegios y la definición de reset/seed. `testing-infrastructure` sigue definiendo los runners y el aislamiento de Vitest. La reserva es un contrato de ejecución transversal, con un ciclo de vida y consumidores propios. En esta rama, sus antecedentes están integrados como cambios OpenSpec sin consolidar en `openspec/specs/`.

## Impact

En una futura implementación, E mantiene el runner, el bootstrap, la acreditación y los adaptadores de entorno y conexión. Los consumidores mantienen su prueba y su limpieza por propiedad. Se requieren decisiones del equipo sobre la habilitación por destino, el perfil Docker, el acceso restringido local, las suites y modos de entrada aprobados y la transición de los recorridos existentes. Las integraciones de CA-19/20 de pedidos, falla 30, CSRF y fixtures se coordinan por separado. El UUID externo para `conUsuarioExclusivo` queda fuera del cambio.
