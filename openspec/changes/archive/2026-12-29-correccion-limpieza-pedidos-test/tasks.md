# Tareas pendientes

No marcar tareas antes de completar `npm test` en condiciones autorizadas. Conservar la secuencia de commits de AGENTS.md (spec, test en rojo, feat en verde y refactor si corresponde).

## 1. Condiciones previas al TDD

- [x] 1.1 Confirmar revisión humana, aprobación e integración de esta especificación en dev mediante la referencia del PR integrado antes de escribir pruebas o implementar.
- [x] 1.2 Revisar el alcance con E y A y registrar que se mantienen las regresiones REST, las selecciones aprobadas y el bloqueo de ejecuciones afectadas. Si hicieran falta cambios compartidos, detenerse y coordinar con C para su aprobación independiente.

## 2. Pruebas aisladas antes de la corrección

- [x] 2.1 Preparar un test por criterio CA-4 a CA-10 con el número en el nombre bajo Vitest. Verificar con dobles el registro real de ambos casos y subcasos, los cierres y la ausencia de acceso real a aplicación, red y PostgreSQL.
- [x] 2.2 Probar CA-4 y CA-5 con colisiones, orden del registro, aserciones originales y fallo posterior al alta. Guardar la traza del selector indebido de CA-19.
- [x] 2.3 Probar CA-6 y CA-7 con ambas omisiones, cuerpos y conteos exactos y altas inesperadas. Guardar la evidencia de los intentos de borrado tras HTTP 400.
- [x] 2.4 Probar CA-8, CA-9 y CA-10 en ambos casos con IDs ausentes, inválidos, previos o ambiguos, fallos combinados y pérdida de garantías. Verificar qué errores se conservan y qué escrituras se intentan.
- [x] 2.5 Ejecutar únicamente la verificación aislada y registrar resultados auténticos por criterio. Exigir rojo atribuible al defecto, distinguir verdes iniciales y detenerse ante errores de instrumentación.

## 3. Corrección local y revisión

- [x] 3.1 Corregir CA-19 según CA-4, CA-5 y CA-8 a CA-10. Verificar con dobles el registro temprano, propiedad, transacción parametrizada, preservación de filas y errores.
- [x] 3.2 Corregir los dos subcasos de CA-20 según CA-6 a CA-10. Verificar con dobles cero borrados tras rechazo y fallo visible ante alta inesperada incluso después de limpiar.
- [x] 3.3 Revisar el diff y la evidencia aislada en verde para los siete criterios. Confirmar datos y aserciones intactos y ausencia de selectores amplios, cambios compartidos o alteraciones de permisos. Registrar revisión e integración de ambas correcciones antes de levantar el bloqueo de ejecución real.

## 4. Verificación posterior a la integración

- [x] 4.1 Acreditar aislamiento, exclusividad, identidad y privilegios efectivos en preparación, ejecución e hijos y limpieza según design.md. Suspender si falta cualquier garantía.
- [x] 4.2 Verificar CA-19 y CA-20 y la regresión CA-1 a CA-3 con las suites corregidas. Contrastar estado lógico previo y final y ejecución efectiva de los hijos. Informar anomalías sin borrar residuos dudosos.
- [x] 4.3 En los entornos autorizados y auditados verificar typecheck, npm test completo, test:seguridad y check:security con ✔. Registrar resultados y selecciones para la tarea 1.4 de migración sin alterar sus archivos.

## Evidencia de cierre documental

- **1.1–1.2 y 2.1–2.5.** El PR #174 integró la especificación antes del RED `c035873`, que registró las regresiones de selector, omisiones y limpieza de CA-19 y CA-20 con dobles. El acuerdo de alcance conservó los casos REST y sus aserciones.
- **3.1–3.3 y 4.1–4.2.** El PR #196 integró las correcciones y la adopción de reserva. El piloto `05eb5e6` acreditó CA-19 y CA-20, con salida `0` y registro vacío. El PR #224 integró la corrección de la delegación y sus regresiones de limpieza, y CA-5 de `integracion-runners-reserva` registró la ejecución de los casos históricos y los hijos sobre `d7829a6`. [Piloto reservado de pedidos](../../../../docs/base-testing.md#piloto-reservado-de-pedidos-en-ubuntu-wsl-2) · [Validación funcional Docker](../../../../docs/base-testing.md#resultado-de-la-validación-funcional-docker--23122026).

### Conciliación de 4.3

| Comprobación | Registro existente |
| --- | --- |
| `npm run check:security` | ✔ 37/37 críticos, tres avisos y salida `0` en Windows, con entradas equivalentes a `43b1733`. Se conserva el 37/37 histórico de `d7148c6` como antecedente. [Verificaciones estáticas](../../../../docs/base-testing.md#verificaciones-estáticas-con-entradas-equivalentes). |
| Typecheck | Se reutiliza la aprobación de los dos proyectos de `8edbf85`, con entradas equivalentes a `43b1733`. [Registro de la corrección](../../../../USO-DE-IA.md#2026-12-28--regresiones-de-la-validación-integral). |
| Funcional y seguridad | En `43b1733`, `npm test` aprobó 304/304 Node y 2172/2172 Vitest. `npm run test:seguridad` aprobó las seis selecciones y el complemento de 20 archivos. Ambos terminaron con salida `0` y sus cierres quedaron confirmados. [Acreditación de la revisión común](../../../../docs/base-testing.md#acreditación-integral-de-la-revisión-común). |

**4.3 acreditada.** Los cuatro resultados quedan vinculados con la revisión común y sus entradas equivalentes. La incidencia de pedidos de `migracion-tests-funcionales-tp4` 1.4 conserva la acreditación de su propio recorrido.
