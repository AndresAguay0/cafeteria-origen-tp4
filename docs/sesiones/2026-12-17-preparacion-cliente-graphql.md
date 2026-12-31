# Preparación de cliente-graphql

La tarea 1.2 sigue abierta. Antes de agregar los tests, `npm.cmd run test:vitest` pasó 24 de 24 pruebas en 8 archivos tanto en `0996314` como en la nueva base `168586a`.

## Excepción metodológica pendiente de aprobación del equipo

Valentina autorizó adelantar únicamente el primer RED de CA-1 a CA-5 con Vitest, antes de completar la verificación general de la tarea 1.2. Esta excepción todavía no tiene aprobación del equipo.

En `feat/cliente-graphql-impl`, `npm.cmd run test:vitest -- tests/vitest/cliente-graphql.vitest.test.ts` informó `Tests 5 failed (5)` y salió con código 1. Los cinco casos se detuvieron en la misma aserción, antes de invocar el cliente. Falta `src/public/js/graphql.js` y se obtuvo `undefined` en lugar de una función para `globalThis.consultar`. El comando `npm.cmd run typecheck` terminó sin errores.

## Verificaciones pendientes

Queda pendiente coordinar con E la verificación de `npm test` sin Docker con una base aislada. No se detectó una base local de prueba. El CA-8 de infra-testing difiere esa solución a otra especificación.

También falta registrar la línea de base en Docker de `npm test`, `npm run test:seguridad` y `npm run check:security`. Compose informó que faltaban DB_PASSWORD y SESSION_SECRET. Antes de ejecutar las suites que escriben datos hay que confirmar el aislamiento de PostgreSQL.
