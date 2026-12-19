# Tareas pendientes

## 1. Aprobaciones

- [ ] 1.1 Obtener aprobación grupal del PR de especificación para limites-consulta y registrar el paso spec.
- [ ] 1.2 Obtener aprobación específica y documentada del posible verde inicial para estas regresiones y acordar la secuencia de commits de prueba según el resultado real. Sin excepción aprobada, detenerse antes de implementar.

## 2. Aislamiento y línea base

- [ ] 2.1 Revisar imports, hooks, controlador efectivo, orden de carga, entorno y rutas de acceso de CA-9 a CA-11 y CA-16 a CA-20. Descartar helpers, acceso a datos y mecanismos de preparación.
- [ ] 2.2 Definir pruebas de aislamiento para CA-9, CA-11 y CA-16 a CA-20 con dobles inertes en procesos desechables, incluida la captura de excepciones durante importación y cierre.
- [ ] 2.3 Preparar el auxiliar exclusivo de pruebas y acreditar antes de ejecutar la suite que bloquea todas las vías desde la precarga hasta la salida. Ante incertidumbre detenerse y presentar la alternativa separada para aprobación.
- [ ] 2.4 Registrar la línea base selectiva del archivo completo bajo bloqueo con cero intentos, incluidos CA-9, CA-10 y CA-11 originales, sin ejecutar otras suites.

## 3. Regresiones con nombre CA-N por escenario

- [ ] 3.1 Actualizar el test CA-11 en su lugar con el documento real, variables, selección, métricas y dos llamadas diferenciadas. Conservar intacto CA-10.
- [ ] 3.2 Preparar solo el soporte de pruebas de CA-11 y CA-16 a CA-20 para extracción, detección de divergencias, variables estructuradas, envío exacto, bytes y captura de llamadas con SDL real.
- [ ] 3.3 Agregar cuatro tests CA-16 para filtros combinados, yo null, login sintético y logout sin efectos.
- [ ] 3.4 Agregar el test CA-17 de máximos simultáneos y bytes enviados.
- [ ] 3.5 Agregar el test CA-18 de seguimiento sin sesión con selección pública y datos anidados.
- [ ] 3.6 Agregar tres tests CA-19 para consulta y publicaciones multibyte y escapable con mediciones independientes.
- [ ] 3.7 Agregar el test CA-20 para CambiarEstadoBarra con destino EN_PREPARACION.
- [ ] 3.8 Registrar en cada primera ejecución protegida los casos, resultado real, bytes aplicables y evidencia de aislamiento, sin inventar un rojo ni desactivar protecciones.
- [ ] 3.9 Analizar cualquier fallo inesperado antes de continuar. Ante defecto real pedir revisión sin modificar producción. Si el criterio es erróneo corregir primero la spec en commit propio. Nunca modificar pruebas válidas para que pasen.

## 4. Verificación y evidencia

Mientras siga vigente el bloqueo de la decisión 56, solo podrán ejecutarse verificaciones selectivas cuya independencia de PostgreSQL se haya acreditado previamente. Se podrán registrar avances y resultados como evidencia manteniendo las casillas pendientes. AGENTS.md exige ejecutar npm test antes de marcar cualquier tarea como completada. No ejecutar las baterías completas para satisfacer esa exigencia mientras falte un entorno autorizado. El cambio solo podrá archivarse cuando se hayan completado todas las verificaciones obligatorias.

- [ ] 4.1 Verificar selectivamente CA-10, CA-11 y CA-16 a CA-20 y repetir el archivo completo aislado con CA-9. Comprobar casos efectivos, llamadas, respuestas y cero intentos hasta el cierre.
- [ ] 4.2 Ejecutar typecheck y repetir la validación estricta OpenSpec tras las regresiones.
- [ ] 4.3 Actualizar posteriormente evidencia y documentación con resultados observados, alcance, limitaciones y bloqueos. Mantener separado verificacion-autorizacion-campos.
- [ ] 4.4 Solo con entorno autorizado según decisión 56, verificar npm test, npm run test:seguridad y npm run check:security hasta el ✔ y registrar resultados. Respetar la exigencia de npm test antes de tildar tareas.
