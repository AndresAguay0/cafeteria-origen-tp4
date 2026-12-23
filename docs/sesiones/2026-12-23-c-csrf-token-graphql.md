# Migración del token CSRF a GraphQL — Fabricio Maida

Registro retrospectivo elaborado el 23/12/2026. No es una transcripción literal ni un log de ejecución.

## Herramienta

Codex.

## Solicitud, revisión humana y decisión

Se especificó y añadió csrfToken al contexto y Query, conservando la identidad de la sesión y el endpoint REST transitorio. Se usaron sesiones sintéticas propias para las pruebas HTTP.

## Resultado y límites de evidencia

PR #160: RED cc02a26 con seis rechazos HTTP 400; GREEN e4347d2. Seguridad histórica 213/213, Node 529/529 y Vitest 549/549 en test:todo. Quedan 7/18 tareas completadas; faltan integración y retirada del GET REST.

Base documental actual: `dbee999f1d0e4a2369d60b219b1a4c6d9c9a8da9`. Los resultados históricos se atribuyen a sus respectivas revisiones, no a esta base.
