# Tareas pendientes

## 1. Aprobaciones previas a TDD

- [ ] 1.1 Esperar revisión, aprobación grupal e integración del PR de especificación. Revalidar las 28 filas de design.md sobre la revisión integrada, incluida la cobertura combinada de D3.
- [x] 1.2 Obtener aprobación expresa del tratamiento de verdes iniciales y de la secuencia de commits. Sin acuerdo, detenerse. Conservar evidencia real y distinguir fallos funcionales, de infraestructura y de limpieza.
- [ ] 1.3 Coordinar con C el estado de adaptacion-tests-tp4-csrf-graphql y migracion-csrf-token-graphql, los hooks y los turnos de uso exclusivo de la base. Cualquier modificación de auxiliares compartidos requiere coordinación previa con C y alcance aprobado por separado.
- [x] 1.4 Verificar la resolución independiente e integrada de la incidencia REST de pedidos CA-19 y CA-20 antes de cualquier ejecución afectada, directa o indirecta, incluida npm test. Mantener ambas regresiones y sus aserciones. No cerrar esta tarea por ausencia de colisiones.

## 2. Preparación segura de la fase posterior

- [x] 2.1 Acordar el runner Node, selección explícita, referencia de selecciones aprobadas y compatibilidad con el descubrimiento global. Revisar los procesos hijos y las guardas según design.md. No trasladar PostgreSQL a Vitest ni alterar runners sin aprobación.
- [x] 2.2 Acreditar el entorno privado de base-testing, destino y privilegios efectivos, catálogo, exclusividad y estado previo antes de inicializar o escribir. Confirmar que el proceso de conUsuarioExclusivo recibe NODE_ENV=test y que un entorno incompatible impide su uso. Bloquear ante cualquier duda.
- [x] 2.3 Revisar el recorrido de preparación de CA-1 a CA-7 sin REST, con agentes independientes, variables tipadas y limpieza por propiedad incluso ante fallo. Mantener intactas las guardas y evitar hooks de borrado general.

## 3. Regresiones propuestas para después de la aprobación

- [x] 3.1 Escribir la prueba CA-1 de login ADMIN real, identidad, sid y yo.
- [x] 3.2 Escribir la prueba CA-2 de logout MOZO con sesión comprobada, cookie vencida y reutilización de la sid anterior.
- [x] 3.3 Escribir la prueba CA-3 de nombres exactos y seis precios literales en la lista pública.
- [x] 3.4 Escribir la prueba CA-4 de Ana, mesa 3, dos líneas, 13980 y privacidad por rol.
- [x] 3.5 Escribir la prueba CA-5 de tres filtrados por 20100.
- [x] 3.6 Escribir la prueba CA-6 de lectura autorizada por ID del pedido de Caro por 11140.
- [x] 3.7 Escribir la prueba CA-7 de facturación ADMIN antes y después de crear el pedido, diferencias +10040 y +1 y recuperación de la línea de base. Rechazar valores no finitos y aserciones omitidas.
- [x] 3.8 Documentar el primer resultado auténtico de CA-1 a CA-7 según el acuerdo de 1.2. No inducir fallos, modificar tests para que pasen ni cambiar la aplicación. Elevar divergencias reales al equipo.

## 4. Validación futura y acreditación

- [ ] 4.1 Comprobar por caso ausencia de llamadas REST nuevas, ejecución efectiva sin omisiones, limpieza individual, sesiones retiradas e igualdad de filas previas tras éxito o fallo. Ante propiedad dudosa, detener y reportar sin borrar.
- [ ] 4.2 Con los bloqueos resueltos y el entorno autorizado, verificar npm test, npm run test:seguridad, npm run check:security (✔), npm run typecheck y npm run codegen:check. Conservar el aislamiento de Vitest, las delegaciones aprobadas y la separación de test:db y E2E. No marcar tareas completas antes de npm test.
- [ ] 4.3 Adjuntar evidencia por fila de las 17 equivalencias existentes, ocho filas complementadas por siete pruebas y tres contratos HTTP. Revisar permisos, privacidad, validación, errores, CSRF y compatibilidad REST por separado. Confirmar con C las dependencias históricas pendientes antes de cualquier retiro futuro.

## Evidencia de cierre documental

- **1.2 y 2.1.** El acuerdo expreso en `36b5b45`, integrado por PR #262, conserva los verdes iniciales auténticos para CA-1 a CA-7 y los ciclos RED/GREEN para los mecanismos nuevos. El mismo acuerdo fija Node en serie, `NODE_ENV=test` desde el arranque del hijo y la entrada reservada independiente.
- **1.4.** Los PR #196 y #224 integraron la corrección de CA-19 y CA-20 y sus regresiones. El piloto `05eb5e6` acreditó la selección correspondiente antes de la ejecución de la migración. [Registro del piloto](../../../docs/base-testing.md#piloto-reservado-de-pedidos-en-ubuntu-wsl-2).
- **2.2, 2.3 y 3.1–3.8.** El PR #262 integró los siete casos y su preparación GraphQL con agentes independientes y recursos propios. La acreditación en `0249f29` registró el primer resultado auténtico de los siete casos, salida `0` y reserva liberada. [Acreditación operativa del 27/12](../../../docs/base-testing.md#acreditación-operativa-de-la-migración-funcional-tp4-del-27122026).

La revisión común registra ambas baterías en verde. Quedan pendientes el cotejo de las 28 filas y de las garantías por caso, la coordinación final con C y las comprobaciones de checklist, tipado y Codegen que exige el cierre de la migración original. [Acreditación de la revisión común](../../../docs/base-testing.md#acreditación-integral-de-la-revisión-común).
