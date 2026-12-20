## 1. Especificación y aprobación

- [ ] 1.1 Auditar decisiones, grafo, auxiliares, conteos, capacidades y referencias. Validar estrictamente el cambio y revisar alcance, espacios y numeración.
- [ ] 1.2 Preparar el commit exclusivamente documental `spec: ampliación del aislamiento de PostgreSQL para pruebas selectivas`.
- [ ] 1.3 Abrir PR hacia dev, revisar con el equipo y E, obtener aprobación e integrar antes de escribir pruebas o implementar.

## 2. TDD de infraestructura sin aplicación real

- [ ] 2.1 Escribir controles CA-46 a CA-49 con nombre CA-N por escenario para ambas rutas inertes, Windows, entrada directa, envoltorios, workers, marco inmediato, consumidor ajeno con ruta o módulo prestado, instancia duplicada y caché cruzada.
- [ ] 2.2 Probar CA-50 a CA-53 con dobles en modo ordinario local y supervisado, entorno, orden, módulos críticos y tercera suite libre. Rechazar degradación de modo y conservar controles anteriores.
- [ ] 2.3 Probar CA-54 a CA-57 con marcadores de verificación, alteraciones y matriz completa de llamadas capturadas, incluidos propietarios y salida posterior al cierre. Contar delegaciones.
- [ ] 2.4 Probar CA-58 a CA-60 con señales y TAP manipulados, timeout y terminaciones anómalas.
- [ ] 2.5 Probar CA-61 a CA-65 con inventarios, fuente futura ausente, bloque contractual, SDL, TAP y eventos inertes. Simular el mismo 400 por causas alternativas aun con control exitoso, eventos ausentes o cruzados y errores distintos. Con aprobación expresa verificar registro, delegación transparente y restauración del observador en dobles.
- [ ] 2.6 Registrar el rojo por garantías nuevas ausentes en el mecanismo vigente, separado de errores del arnés. No fabricar fallos ni cambiar expectativas. Hacer commit exclusivo `test: ampliación del aislamiento (rojo)`.
- [ ] 2.7 Para CA-46 a CA-57 ampliar mínimamente el auxiliar, identidad fija, integridad y ciclo de comprobaciones.
- [ ] 2.8 Para CA-50 a CA-65 ampliar mínimamente el supervisor, precondiciones, modos y validación de evidencias.
- [ ] 2.9 Verificar verde de CA-46 a CA-65 con dobles, sin exigir suite CSRF real, y guardar `feat: ampliación del aislamiento (verde)` por separado.

## 3. Regresión y entrega a la migración

- [ ] 3.1 Revalidar Node, grafo y entorno. Registrar por separado CA-61 con seleccion 12/12 y completo 26/26, preservando aserciones y cero intentos hasta salir.
- [ ] 3.2 Coordinar con migracion-csrf-token-graphql la escritura posterior de la suite real y su inventario. Antes de ejecutar cualquier caso repetir CA-46 a CA-62 aplicables con los bloques efectivos en dobles y confirmar las regresiones de límites.
- [ ] 3.3 En el TDD separado de la migración exigir aprobación y verificación de la observación causal antes del rojo. Acreditar CA-64 y descartar CA-65 antes del commit rojo de sesion CA-24 a CA-29. Solo después implementar allí el campo y verificar CA-63 antes del commit verde. El verde de infraestructura es independiente del campo.
- [ ] 3.4 Documentar revisión, runtime, entorno sin secretos, PID, señales, inventarios, resultados de ambos ciclos, limitaciones y bloqueos pendientes.

## 4. Cierre

- [ ] 4.1 Con E y entorno privado autorizado según decisión 56, verificar base exclusiva y usuario dedicado, aislamiento Vitest y configuración e identidad antes de reset o seed. Ejecutar typecheck, npm test, npm run test:seguridad y npm run check:security hasta verde y ✔.
- [ ] 4.2 Mantener todo sin marcar hasta npm test y verificación integral satisfactoria. Revisar evidencias por tarea, validar estrictamente, coordinar consolidación con infra-testing y marcar solo lo acreditado.
- [ ] 4.3 Archivar únicamente tras completar todas las tareas, aprobaciones y verificaciones. Coordinar archivos sucesivos con infra-testing, revisar colisiones antes de cada uno y verificar la unión final de 11 requisitos y 33 escenarios.
