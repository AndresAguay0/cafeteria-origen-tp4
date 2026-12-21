## 1. Aprobación y línea base

- [ ] 1.1 Obtener aprobación grupal de la especificación y registrar el paso `spec:` antes de implementar.
- [ ] 1.2 Confirmar runtime y `NODE_ENV=test` de entrada. Acreditar el entorno principal mediante `base-testing` de E, con CA-5 efectivo en solo lectura, destino, red y privilegios verificados según la decisión 56. Antes de ejecutar, confirmar las condiciones de 3.5 y 3.6 según el archivo. Detenerse si faltan.
- [ ] 1.3 Registrar commit, entorno sin secretos, resultados, totales y salidas actuales de los cinco comandos de 4.1 a 4.5. Separarlos de la evidencia histórica.
- [ ] 1.4 Identificar individualmente en la línea base servidor-graphql CA-17, CA-12 y CA-22 y limites-consulta CA-12 y CA-13 por archivo, título, aserción y causa. Investigar diferencias antes de avanzar.
- [ ] 1.5 Obtener aprobación grupal explícita del tratamiento del rojo preexistente y su registro en la secuencia TDD.

## 2. Pruebas y corrección

- [ ] 2.1 Vincular cada CA nuevo a una prueba identificada por CA. Para servidor-graphql CA-29 a CA-32 y limites-consulta CA-21 a CA-24 reutilizar la evidencia suficiente aprobada y cubrir las garantías faltantes. Registrar `test: … (rojo)` si hay una regresión nueva necesaria y reproducible. Sin duplicados, fallos artificiales ni commits vacíos.
- [ ] 2.2 Implementar la mínima delegación, comprobación de resultado y limpieza para servidor-graphql CA-29 a CA-32 y limites-consulta CA-21 a CA-24. Reutilizar los mecanismos suficientes de Node y del proyecto, sin construir un supervisor general. Conservar nombres, cuerpos, aislamiento y aserciones, y comprobar 413 en la respuesta marcada. Registrar `feat: … (verde)` al verificar el verde.

## 3. Verificación específica en entorno acreditado

- [ ] 3.1 Desde `test` seleccionar por separado y juntos servidor-graphql CA-17, CA-12, CA-22 y limites-consulta CA-12, CA-13. Contrastar las cinco ejecuciones únicas en desarrollo con la matriz del diseño y todas las aserciones originales.
- [ ] 3.2 Repetir por la vía habitual en `development` con destino exclusivo de testing acreditado, sin base de desarrollo real. Verificar ejecución directa y entorno principal intacto en ambas vías.
- [ ] 3.3 Se pueden agrupar las verificaciones de 3.3 y 3.4 manteniendo toda la cobertura. Verificar rechazo de selección ausente, vacía, equivocada, múltiple, duplicada, omitida o pendiente y salida 0 sin evidencia del cuerpo solicitado.
- [ ] 3.4 Verificar propagación de aserción fallida, fallo de arranque, salida no exitosa, señal, cancelación, cierre inesperado y timeout. Confirmar limpieza de descendientes, ausencia de recursión y entorno intacto incluso ante fallo.
- [ ] 3.5 En cada proceso que ejecuta `seguridad-limites-consulta.test.ts`, verificar activación auténtica, identidad, integridad y cierre con cero intentos de acceso a PostgreSQL mediante los controles existentes de `tests/aislar-pg.cjs`, sin modificarlo ni agregar instrumentación redundante.
- [ ] 3.6 En cada ejecución directa o delegada de `seguridad-graphql.test.ts`, verificar antes de importar la aplicación que la configuración explícita, la red y el rol conservan el destino exclusivo de 1.2. Si se demuestra, no hace falta otra conexión por hijo. Comprobar el bloqueo ante evidencia insuficiente sin contactar destinos ajenos ni inicializar datos comunes. Si la adaptación localizada y los mecanismos existentes no bastan, detener la implementación y elevarlo al grupo.

## 4. Verificación conjunta y cierre

- [ ] 4.1 Ejecutar `npm run test:seguridad` en testing acreditado y comprobar los cinco resultados individuales.
- [ ] 4.2 Ejecutar `npm run test:todo` y comprobar cobertura y ausencia de duplicados.
- [ ] 4.3 Ejecutar `npm test` y comprobar las suites funcionales.
- [ ] 4.4 Ejecutar `npm run check:security` y exigir todos los controles críticos aprobados.
- [ ] 4.5 Ejecutar `npm run typecheck` y exigir salida 0.
- [ ] 4.6 Revalidar con `openspec validate compatibilidad-entorno-seguridad-graphql --strict`.
- [ ] 4.7 Documentar resultados reales, diferencias con la línea base, evidencia por criterio y cualquier bloqueo sin exponer secretos.
- [ ] 4.8 Solicitar revisión grupal, integrar tras aprobación y archivar posteriormente mediante OpenSpec.
