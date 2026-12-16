# Proposal

## Why

Los cambios activos de frontend necesitan una forma compartida de probar lógica en Node y, selectivamente, con DOM, mientras las suites existentes de `node:test` deben conservar sus aserciones y ejecución. Esta infraestructura permite que el equipo agregue pruebas unitarias y de resolvers con mocks aislados sin conectar las nuevas suites a bases de desarrollo.

## What Changes

- Incorporar Vitest 5.0.5 como runner para suites nuevas, Vite 6.4.6 como peer obligatorio compatible, entorno Node por defecto y jsdom 26.1.0 solo para suites que requieran DOM.
- Definir convenciones de ubicación, nombres, descubrimiento y exclusión mutua entre Vitest y `node:test`.
- Preservar las suites y aserciones existentes; integrar Vitest progresivamente en `npm test` sin omitir suites existentes.
- Añadir `npm run test:vitest` en modo de ejecución única, sin watch.
- Añadir helpers compartidos en `tests/vitest/helpers/doubles.ts` para mocks de funciones de servicios síncronas y asíncronas, contexto GraphQL y `fetch`, con tipos derivados de los contratos reales y sin llamadas externas implícitas.
- Añadir `scripts/vitest-state-setup.ts` para restaurar mocks, timers, `fetch`, globals y `localStorage`, y comprobar que la limpieza preserve el guard de PostgreSQL en las configuraciones reales y temporales.
- Proporcionar patrones de prueba reutilizables para `server.executeOperation` y Supertest, apoyados en las funciones existentes del servidor.
- Incorporar pruebas mínimas de infraestructura para verificar selección de entornos y aislamiento/restauración.
- Mantener `test:todo`, `test:seguridad` y `check:security` compatibles con sus alcances actuales.
- Comprobar y registrar la línea de base de `npm test`, `npm run test:seguridad`, `npm run check:security` y `npm run typecheck` antes del TDD.

La revisión humana de los tests generados por el agente detectó deficiencias en la comprobación del descubrimiento, conservación de suites Node y ejecución no interactiva. También se detectaron avisos de seguridad en las versiones inicialmente propuestas de Vitest y Vite. La auditoría registró ocho vulnerabilidades totales, cinco de producción. Por ello se corrige esta especificación antes de reanudar TDD: Vitest pasa a 5.0.5 y Vite a 6.4.6; jsdom permanece en 26.1.0 y se conserva el requisito acordado de Node. La efectividad de las versiones propuestas queda pendiente de verificar mediante una nueva auditoría después de instalarlas.

La consigna exige que `npm test` pueda ejecutar los niveles unitario, resolvers e integración sin Docker. Esta especificación prepara la ejecución y el descubrimiento de suites; la satisfacción completa del requisito queda condicionada a una especificación posterior de base de datos de testing. No se considera cumplido aquí.

No hay cambios de SDL ni nuevas operaciones GraphQL en esta especificación.

## Capabilities

### New Capabilities

- `testing-infrastructure`: convenciones observables para descubrir y ejecutar suites Vitest y `node:test`, aislar doubles y preservar los comandos existentes.

### Modified Capabilities

Ninguna. `openspec list --specs` no encuentra capacidades archivadas; los artefactos activos del frontend se consultaron como contexto, sin modificar sus specs.

## Impact

- Configuración futura de Vitest y scripts de `package.json`; implementación fuera de esta etapa de propuesta.
- Dependencias de desarrollo propuestas y fijadas: `vitest@5.0.5`, su peer obligatorio `vite@6.4.6` y `jsdom@26.1.0`. La actualización de Vitest y Vite responde a los avisos de seguridad detectados; la auditoría informó ocho vulnerabilidades totales y cinco de producción. La efectividad de las versiones se verificará en una nueva auditoría después de instalarlas; la justificación y compatibilidad constan en `design.md`.
- Pruebas existentes en `tests/` con Node Test Runner, Supertest y PostgreSQL, que deben permanecer intactas.
- Pruebas nuevas en una ubicación dedicada, separadas de las suites existentes.
- Servidor Apollo y Express existente para pruebas mediante `executeOperation` y Supertest, sin cambio de protecciones.
- La especificación posterior de base de datos de testing resolverá la ejecución integral sin Docker.
