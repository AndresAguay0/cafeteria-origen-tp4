# Cierre documental

HEAD de cierre `a9b4b5e80debd0ef77c931074d6b830089de932e` (dev integrado). Las verificaciones locales se registraron en `%TEMP%/origen-cierre-compatibilidad-20261221-154130`. La acreditación CA-5 fue confirmada posteriormente por C, por lo que se informa por separado y en su orden real.

## 1. Aprobaciones

- [x] 1.1 Aprobación grupal de la especificación integrada por PR #134.
- [x] 1.2 Excepción metodológica de verde inicial aprobada por el grupo y documentada por C en S20.

## 2. Aislamiento y línea base

- [x] 2.1 Revisión de imports, hooks, controlador, orden de carga y rutas; no se usan helpers ni preparación en los casos sustituidos.
- [x] 2.2 Dobles inertes y procesos desechables verifican aislamiento y fallos capturados, con evidencia histórica S20 de 27/27.
- [x] 2.3 Auxiliar y supervisor integrados. En la validación actual cada modalidad aprobó 27/27 controles; selección y suite completa cerraron con guarda instalada y cero intentos.
- [x] 2.4 Línea base histórica registrada en S20 sobre `5299c02`: 16/16 y cero intentos. No se atribuye esa ejecución al HEAD de cierre.

## 3. Regresiones con nombre CA-N por escenario

- [x] 3.1 CA-11 extrae el documento real y comprueba variables, selección, métricas y dos llamadas. CA-10 se conserva.
- [x] 3.2 Soporte implementado con SDL y transporte HTTP reales; PR #163 corrigió el extractor AST. `4a504db` vinculó pedidos y `9e990c6` vinculó reseñas.
- [x] 3.3 Cuatro casos CA-16 presentes y aprobados en la selección actual.
- [x] 3.4 CA-17 presente y aprobado; tamaño actual 1166 bytes.
- [x] 3.5 CA-18 presente y aprobado; tamaño actual 204 bytes.
- [x] 3.6 Tres casos CA-19 presentes y aprobados; tamaños actuales 180, 2200 y 1200 bytes.
- [x] 3.7 CA-20 presente y aprobado; tamaño actual 253 bytes.
- [x] 3.8 La evidencia original se conserva en S20. La ejecución actual se registra por separado en los logs de cierre y en la nueva sesión. No se fabricó fase roja.
- [x] 3.9 La corrección del defecto de extracción está respaldada por PR #163 y regresiones. No se observaron fallos en las validaciones actuales.

## 4. Verificación y evidencia

Las evidencias históricas y actuales se mantienen diferenciadas por SHA. Los logs de validación actual están en el directorio temporal indicado arriba. CA-5 fue acreditado después de las demás validaciones y se consigna como confirmación posterior de C.

- [x] 4.1 Supervisor actual: 27/27 por modalidad; selección 12/12; archivo completo 26/26. Sin fallos, cancelaciones, omisiones ni TODO. La batería de seguridad muestra tres instalaciones y cierres con cero intentos, PID 357, 382 y 411. CA-12 y CA-13 delegados a development fueron confirmados.
- [x] 4.2 Typecheck de ambos proyectos y OpenSpec estricto aprobados en las validaciones actuales.
- [x] 4.3 Evidencia actual, SHA, alcance y límites documentados en `SEGURIDAD-GRAPHQL.md`, `USO-DE-IA.md` y la sesión de cierre. Se mantiene separado `verificacion-autorizacion-campos`.
- [x] 4.4 En el entorno reservado: Node 308/308, Vitest 1157/1157 en 59 archivos, total funcional 1465/1465, seguridad 213/213 y checklist 37/37. No se ejecutó ni se afirma `npm run test:todo`. Advertencias estáticas no bloqueantes: AUTH-13, AUTH-15 y CFG-05.

### Orden y alcance de la evidencia actual

Las validaciones locales de selección, suite completa, reconstrucción, typecheck, funcionales, seguridad y checklist constan en los registros del directorio temporal. Los resultados indicados por C complementan esos registros. Después, C confirmó CA-5 en modo de solo lectura, 1/1, salida 0, sin fallos, cancelaciones, omisiones ni TODO, mensaje «Solo lectura. Reset y seed desactivados.» e identidad del contenedor conservada. No se afirma que CA-5 estuviera acreditado antes de las demás validaciones.

La evidencia de estas tareas no acredita autorización real ni consultas SQL mediante los resolvers sustituidos. La batería de seguridad y CA-5 son verificaciones separadas. El cambio queda listo para revisión documental y posterior archivo conforme al flujo OpenSpec.
