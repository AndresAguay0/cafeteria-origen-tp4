## 1. Revisión previa

- [ ] 1.1 Obtener revisión humana de esta spec y registrar después de la aprobación el cambio `spec: playwright-e2e`. Mantener pendientes todas las tareas en esta propuesta.
- [ ] 1.2 Para iniciar pruebas sin conexión, obtener aprobación de la spec y herramientas necesarias. Registrar versiones, plataforma, resultados y códigos de salida previos de la sección 4, incluido CA-22 de `tests/administracion.test.ts` por ping en Windows.
- [ ] 1.3 Antes de conectar, confirmar aprobación e integración de base-testing, reservar la base y verificar destino y permisos. Seguir por separado su validación Docker pendiente.
- [ ] 1.4 Antes de ejecutar y acreditar CA-11 y CA-12, confirmar aprobación de Playwright y Chromium, servidor propio y disponibilidad de sesión, catálogo, carrito, creación, seguimiento, cola y cambios de estado GraphQL. Verificar el DOM integrado.

## 2. Fase roja

- [ ] 2.1 Escribir pruebas de CA-1 a CA-6 con nombres que citen cada CA. Verificar descubrimiento, rechazo previo a escrituras, puerto ocupado, concurrencia entre invocaciones E2E que comparten bloqueo, salida y cierre. Usar destinos descartables de testing para casos de integración y validar configuraciones inválidas sin conectar a destinos reales ajenos.
- [ ] 2.2 Escribir pruebas de CA-7 a CA-10 para orden, corte en cada paso, confidencialidad y contextos nuevos. Probar el validador de respuestas con entradas inválidas fuera del recorrido real.
- [ ] 2.3 Escribir los dos recorridos CA-11 y CA-12 con sus aserciones visibles, transporte real y preparación independiente. Identificar cada prueba con su CA.
- [ ] 2.4 Escribir verificaciones reproducibles de CA-13 a CA-15 para Windows local, arranque habitual de Compose y comparación con la línea de base. Registrar los fallos esperados de comportamiento en `test: playwright-e2e (rojo)`. Un entorno incompleto o una dependencia ausente no demuestran el rojo. No ejecutar mutaciones hasta tener las guardas verificadas.

## 3. Fase verde

- [ ] 3.1 Para CA-1 a CA-6 incorporar dependencia aprobada y bloqueo de versiones, configuración estricta, comando aislado, exclusión, validación del destino y ciclo de vida del servidor propio. Comprobar primero los rechazos seguros.
- [ ] 3.2 Para CA-7 a CA-10 habilitar preparación GraphQL desde Node, comprobaciones estrictas, protección de secretos y contextos efímeros. Verificar fallos sin filtrar datos.
- [ ] 3.3 Para CA-11 y CA-12 completar la preparación auxiliar y localizadores sobre la interfaz integrada. Ejecutar ambos casos individualmente, juntos y en orden inverso. No alterar tests para hacerlos pasar.
- [ ] 3.4 Para CA-13 a CA-15 completar ejecución portátil y documentación de instalación, variables sin valores sensibles, reserva exclusiva sin `test:db` concurrente, advertencia de borrado y ejecución local desde Git Bash o PowerShell. Documentar Chromium en Docker solo si el equipo aprueba esa opción y su imagen aislada.

## 4. Regresión y cierre futuro

- [ ] 4.1 Ejecutar `npm test`, `npm run test:node`, `npm run test:vitest`, `npm run test:node:todo`, `npm run test:todo`, `npm run test:seguridad`, `npm run check:security`, `npm run typecheck` y `npm run codegen:check`. Verificar `docker compose up -d --build` y la operación habitual sin requerir Chromium. Repetir funcionales, seguridad y checklist con `docker compose exec app` según AGENTS.md. Verificar guardia de PostgreSQL de Vitest.
- [ ] 4.2 Ejecutar por separado `npm run test:db` según base-testing en su entorno autorizado y luego `npm run test:e2e` en Windows local. Probar Chromium en Docker solo si se aprueba, conservando el aislamiento de base-testing. Comparar por entorno y caso, conservar salidas saneadas y códigos reales, informar CA-22 sin omitirlo ni modificarlo y bloquear el cierre ante nuevas regresiones.
- [ ] 4.3 Validar OpenSpec, revisar permisos, validación y errores, y registrar `feat: playwright-e2e (verde)` solo con verificaciones completas. Reservar refactor para un paso posterior si corresponde.
