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

## Resultado y pendientes

Valentina informó **1198/1198 pruebas aprobadas en Vitest**. En esta sesión documental no se volvió a ejecutar Vitest ni se repitieron auditorías.

Quedan pendientes la validación con Node 22 y la ejecución de `npm test`. Los commits y el total de Vitest no acreditan por sí solos el detalle de los fallos en RED ni la verificación del extractor de documentos reales. Se mantienen abiertas las [tareas 7.1 y 7.2](../../openspec/changes/cliente-graphql/tasks.md).
