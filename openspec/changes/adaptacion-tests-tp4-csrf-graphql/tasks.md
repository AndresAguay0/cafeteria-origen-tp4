## 1. Condiciones previas

- [ ] 1.1 C presenta el commit spec independiente en PR hacia dev. Obtener revisión de B, aprobación e integración y solicitar aprobación grupal específica y documentada del posible verde inicial y de su secuencia de commits. Detenerse sin la autorización correspondiente.
- [ ] 1.2 Antes de iniciar cualquier implementación o ejecución dependiente, confirmar que E completó, integró y acreditó la infraestructura de testing conforme a la decisión 56 y que realizó las verificaciones del diseño, incluidos SQL de imagen, limpieza e identidad y privilegios efectivos antes de toda ejecución, incluso rojo.
- [ ] 1.3 Confirmar con B y C que migracion-csrf-token-graphql entregó Query.csrfToken según sesion CA-24 a CA-29 con tipos y loaders preservados y GET temporal vigente. Revalidar rutas y numeración.
- [ ] 1.4 Antes de cada ejecución acreditar con E el aislamiento correspondiente, incluidos grafo de importaciones, guard, entorno y restauración de Vitest. Verificar exclusividad de recursos y compatibilidad de los hooks de limpieza.

## 2. Preparación de pruebas por C

Preparar un test por criterio con CA-N en el nombre. Integrar las comprobaciones de transporte con dobles cuando corresponda en los casos previstos, usando la infraestructura existente y aprobada.

- [ ] 2.1 En tests/seguridad.test.ts agregar pruebas nuevas sesion CA-66, CA-67, CA-68, CA-69 y CA-70 para tests/helpers.ts con observación de transporte y casos reales.
- [ ] 2.2 En tests/seguridad-sesion-cookies.test.ts adaptar sesion-cookies CA-1 y CA-2 por decisión 17. Conservar CA-3 y verificar CA-4 a CA-9.
- [ ] 2.3 En tests/seguridad.test.ts reforzar logout de línea 574 según sesion CA-71 y alta de línea 323 según crear-pedido CA-72, con verificación de efectos y limpieza.
- [ ] 2.4 En tests/seguridad.test.ts reforzar línea 442 según imagenes-ruta CA-73 y agregar CA-74. Contrastar tests/seguridad-imagenes-ruta.test.ts CA-1 a CA-12.
- [ ] 2.5 En tests/seguridad.test.ts reforzar líneas 648 y 667 según administracion CA-75 y CA-76 con doble calibrado. Preservar tests/seguridad-probar-conexion.test.ts y tests/seguridad-administracion-graphql.test.ts.
- [ ] 2.6 Preparar limpieza por caso antes de crear recursos, registrar ids antes de aserciones, recuperar altas sin id solo con propiedad inequívoca y hacer fallar el caso ante residuos o errores según el diseño. Verificar estado lógico sin reiniciar secuencias ni usar limpieza global.

## 3. Ejecución, clasificación y commit de pruebas

- [ ] 3.1 Ejecutar selectivamente los tests CA-N autorizados. Clasificar CA-66 a CA-70 nuevos, CA-1/2 adaptados por PR y CA-71 a CA-76 de regresión según resultados reales. Registrar rojo contractual, verde inicial o ejecución inválida y su evidencia. No fabricar fallos ni debilitar controles.
- [ ] 3.2 Confirmar aprobación específica para cada excepción aplicable. Separar el commit test (rojo) de los verdes iniciales según la secuencia aprobada, sin exigir fallos en todos los CA ni commits vacíos.

## 4. Implementación posterior de auxiliares

- [ ] 4.1 Tras el commit de pruebas implementar en tests/helpers.ts y consumidores el lector común CA-66 a CA-70. Sustituir el lector local y los GET de cookies. Exigir sesión y token antes de escribir, separar anónimos explícitos y preservar negativos deliberados y aserciones aprobadas.
- [ ] 4.2 Verificar verde selectivo de CA-1 a CA-3 y CA-66 a CA-76, regresiones indirectas, tipado y limpieza. Commit feat separado y refactor solo si corresponde.

## 5. Coordinación y cierre

- [ ] 5.1 C coordina con D y B la reconciliación de contratos de frontend y verifica evidencia de sesion CA-30 y CA-31 del change de migración.
- [ ] 5.2 Repetir inventario de rutas, HTML, auxiliares, fixtures, scripts, documentación y clientes. Entregar a B y D evidencia de cero consumidores pendientes antes de habilitar el retiro.
- [ ] 5.3 Verificar que el change de migración ejecutó su propio CA-32 después de las precondiciones y que CA-24 a CA-31 siguen verdes. No implementar aquí el retiro.
- [ ] 5.4 Con E en entorno autorizado confirmar npm test, npm run test:seguridad y npm run check:security en verde con ✔, sin residuos. Registrar evidencia integral compartida y revisar validación, permisos y errores.
- [ ] 5.5 Documentar resultados, validar estrictamente, comprobar consolidación de imagenes-ruta y secuencia de archivo con sesion, marcar solo con evidencia y archivar conforme a OpenSpec.
