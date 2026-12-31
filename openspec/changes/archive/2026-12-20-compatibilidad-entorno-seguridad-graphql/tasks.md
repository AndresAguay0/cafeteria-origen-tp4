## 1. Aprobación y línea base

- [x] 1.1 Obtener aprobación grupal de la especificación y registrar el paso `spec:` antes de implementar.
- [x] 1.2 Confirmar runtime y `NODE_ENV=test` de entrada. Acreditar el entorno principal mediante `base-testing` de E, con CA-5 efectivo en solo lectura, destino, red y privilegios verificados según la decisión 56. Antes de ejecutar, confirmar las condiciones de 3.5 y 3.6 según el archivo. Detenerse si faltan.
- [x] 1.3 Registrar commit, entorno sin secretos, resultados, totales y salidas actuales de los cinco comandos de 4.1 a 4.5. Separarlos de la evidencia histórica.
- [x] 1.4 Identificar individualmente en la línea base servidor-graphql CA-17, CA-12 y CA-22 y limites-consulta CA-12 y CA-13 por archivo, título, aserción y causa. Investigar diferencias antes de avanzar.
- [x] 1.5 Obtener aprobación grupal explícita del tratamiento del rojo preexistente y su registro en la secuencia TDD.

## 2. Pruebas y corrección

- [x] 2.1 Vincular cada CA nuevo a una prueba identificada por CA. Para servidor-graphql CA-29 a CA-32 y limites-consulta CA-21 a CA-24 reutilizar la evidencia suficiente aprobada y cubrir las garantías faltantes. Registrar `test: … (rojo)` si hay una regresión nueva necesaria y reproducible. Sin duplicados, fallos artificiales ni commits vacíos.
- [x] 2.2 Implementar la mínima delegación, comprobación de resultado y limpieza para servidor-graphql CA-29 a CA-32 y limites-consulta CA-21 a CA-24. Reutilizar los mecanismos suficientes de Node y del proyecto, sin construir un supervisor general. Conservar nombres, cuerpos, aislamiento y aserciones, y comprobar 413 en la respuesta marcada. Registrar `feat: … (verde)` al verificar el verde.

## 3. Verificación específica en entorno acreditado

- [x] 3.1 Desde `test` seleccionar por separado y juntos servidor-graphql CA-17, CA-12, CA-22 y limites-consulta CA-12, CA-13. Contrastar las cinco ejecuciones únicas en desarrollo con la matriz del diseño y todas las aserciones originales.
- [x] 3.2 Repetir por la vía habitual en `development` con destino exclusivo de testing acreditado, sin base de desarrollo real. Verificar ejecución directa y entorno principal intacto en ambas vías.
- [x] 3.3 Se pueden agrupar las verificaciones de 3.3 y 3.4 manteniendo toda la cobertura. Verificar rechazo de selección ausente, vacía, equivocada, múltiple, duplicada, omitida o pendiente y salida 0 sin evidencia del cuerpo solicitado.
- [x] 3.4 Verificar propagación de aserción fallida, fallo de arranque, salida no exitosa, señal, cancelación, cierre inesperado y timeout. Confirmar limpieza de descendientes, ausencia de recursión y entorno intacto incluso ante fallo.
- [x] 3.5 En cada proceso que ejecuta `seguridad-limites-consulta.test.ts`, verificar activación auténtica, identidad, integridad y cierre con cero intentos de acceso a PostgreSQL mediante los controles existentes de `tests/aislar-pg.cjs`, sin modificarlo ni agregar instrumentación redundante.
- [x] 3.6 En cada ejecución directa o delegada de `seguridad-graphql.test.ts`, verificar antes de importar la aplicación que la configuración explícita, la red y el rol conservan el destino exclusivo de 1.2. Si se demuestra, no hace falta otra conexión por hijo. Comprobar el bloqueo ante evidencia insuficiente sin contactar destinos ajenos ni inicializar datos comunes. Si la adaptación localizada y los mecanismos existentes no bastan, detener la implementación y elevarlo al grupo.

## 4. Verificación conjunta y cierre

- [x] 4.1 Ejecutar `npm run test:seguridad` en testing acreditado y comprobar los cinco resultados individuales.
- [x] 4.2 Ejecutar `npm run test:todo` y comprobar cobertura y ausencia de duplicados.
- [x] 4.3 Ejecutar `npm test` y comprobar las suites funcionales.
- [x] 4.4 Ejecutar `npm run check:security` y exigir todos los controles críticos aprobados.
- [x] 4.5 Ejecutar `npm run typecheck` y exigir salida 0.
- [x] 4.6 Revalidar con `openspec validate compatibilidad-entorno-seguridad-graphql --strict`.
- [x] 4.7 Documentar resultados reales, diferencias con la línea base, evidencia por criterio y cualquier bloqueo sin exponer secretos.
- [x] 4.8 Solicitar revisión grupal, integrar tras aprobación y archivar posteriormente mediante OpenSpec.

## Evidencia de validación y cierre

El integrante C ejecutó la línea base y la implementación local sobre `5e382cc7dd2e6830a28566d9e874af0cc8973332`. El PR #157 incorporó la especificación. C confirmó la aprobación grupal para reutilizar los cinco fallos por esperar `development` y recibir `test` como rojo de TDD.

- C acreditó la infraestructura exclusiva de E en `origen-testing` con Node 22.24.0. CA-5 aprobó 1/1 en solo lectura. La comprobación de configuración previa al import y sus negativos cubren servidor CA-32 junto con la red y los permisos acreditados por E.
- Servidor CA-29 y CA-30 corresponden a CA-17, CA-12 y CA-22 originales. Límites CA-21 y CA-22 corresponden a CA-12 y CA-13 originales. Cada selección individual aprobó 1/1. En conjunto aprobaron 5/5 con cinco delegaciones desde `test` y 5/5 directamente en `development`, sin delegaciones.
- Servidor CA-31 y límites CA-23 se verificaron con los casos de selección, resultado, fallo y cierre de `compatibilidad-entorno.test.ts` (4/4 incluyendo CA-32). La limpieza comprobada abarca el proceso del archivo iniciado por el runner. Para límites CA-24 se verificaron 14 instalaciones y cierres del protector por ejecución y PID, con cero intentos.
- Seguridad pasó de 202/207 a 207/207 y Node completo de 514/519 a 523/523, incluidas las cuatro pruebas nuevas. Node funcional mantuvo 308/308. Vitest aprobó 549/549 en 36 archivos en ambos agregados posteriores. El checklist mantuvo 37/37 críticos con tres avisos y ambos proyectos TypeScript pasaron. C confirmó salida 0 en los cinco comandos posteriores.

Se contrastaron los logs 02 a 15 de `origen-testing-validacion-20261220-224801` fuera del repositorio. Los totales combinados fueron 1072/1072 en la suite completa y 857/857 en funcionales. Se mantuvieron los avisos AUTH-13, AUTH-15 y CFG-05. La validación estricta global previa de OpenSpec aprobó 40/40.

- 2.2 El commit `17b2076` registró el verde de la implementación.
- 4.8 C confirmó la aprobación grupal del PR #158 y su integración en `dev` mediante el merge `601f3a8`. OpenSpec consolidó ambos requisitos y archivó el cambio en `openspec/changes/archive/2026-12-20-compatibilidad-entorno-seguridad-graphql/`.
