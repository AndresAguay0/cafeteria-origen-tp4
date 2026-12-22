# CA-18 de cliente-graphql · Operaciones administrativas constantes

21 de diciembre de 2026 · Valentina Vitale (integrante D) · OpenAI Codex

Rama `fix/operaciones-constantes-frontend-admin`

## Pedido de Valentina

> Registrar RED 811bd69, GREEN e106495 y Vitest 1198/1198.
> Documentar la reproducción del ciclo por el corte eléctrico.

## Reproducción del ciclo

Tras el corte eléctrico se reprodujo el ciclo de CA-18. Codex consultó los dos commits consecutivos de la rama para reconstruir la secuencia.

1. **RED `811bd69`** agregó cuatro pruebas en `tests/vitest/cliente-graphql-admin.vitest.test.ts`. R3 y R4 comprueban que las operaciones se declaren con `const` y se pasen por referencia. R5 compara las huellas de los 16 documentos, sus consumidores y sus variables. R6 cubre la exigencia de CSRF en la subida de imágenes y comprueba que un rechazo 403 no provoque un reintento.
2. **GREEN `e106495`** extrajo las 13 operaciones que aún estaban escritas directamente en las llamadas de `src/public/js/admin.js` y las reemplazó por referencias a constantes.

## Registro inicial

Valentina informó **1198/1198 pruebas aprobadas en Vitest** con Node 24. En `2bb5137` quedaron pendientes la confirmación con Node 22 y `npm test`, además de completar la evidencia de RED y del extractor.

## Cierre posterior del PR #182

El equipo comunicó la validación externa de `2bb5137602d5d87e506e84ad4edcc17424cde231` con Node v22.24.0. Codex revisó el historial y registró los resultados sin repetir las pruebas.

- Aprobaron typecheck, `codegen:check` y `openspec validate cliente-graphql --strict`. Vitest aprobó 1198/1198 en 61 archivos.
- Con desarrollo detenido y `origen_test` aislada, `npm test` aprobó 308/308 de Node y 1198/1198 de Vitest. `npm run test:seguridad` aprobó 213/213. Ambos comandos terminaron con salida 0.
- El equipo ejecutó `npm run check:security` sobre el clon de la rama, sin usar `docker compose exec app`. Pasaron 37/37 controles críticos. AUTH-13, AUTH-15 y CFG-05 quedan fuera del alcance de esta rama.
- Con desarrollo encendido, CA-7 de `ca-6-8-runner-aggregation.vitest.test.ts` agotó los 60 segundos. E revisará la hipótesis de carga de la máquina planteada por el equipo.

Se cerraron las [tareas 7.1 y 7.2](../../openspec/changes/cliente-graphql/tasks.md). Para 7.1 se contrastó el resultado exploratorio registrado en OpenSpec (R3 y R4 fallaron, R5 y R6 pasaron) con la identidad de los archivos del panel y del cliente entre `63fd2da` y `811bd69` y las 13 sustituciones del GREEN. Para 7.2, la validación incluye el panel y R3–R6 en Vitest. La suite `tests/seguridad-limites-consulta.test.ts` importa `tests/documentos-frontend.ts`, que ejecuta el extractor sobre el cliente real.
