# Cierre documental de compatibilidad y seguridad del frontend

- Fecha: 2026-12-21.
- Integrante: C (Fabricio Maida).
- Herramientas: Git, registros locales de validación, OpenSpec y Codex.
- Rama: `docs/cierre-compatibilidad-seguridad-frontend`.
- SHA revisado: `a9b4b5e80debd0ef77c931074d6b830089de932e`.
- Registros de cierre: `%TEMP%/origen-cierre-compatibilidad-20261221-154130`.

## Objetivo y decisiones

Completar la evidencia documental del cambio OpenSpec `compatibilidad-seguridad-frontend` sin repetir pruebas ni atribuir resultados de otros SHA al HEAD revisado. Se conserva el cambio activo para su revisión antes de archivar.

Se registraron las aprobaciones grupales del PR #134 y de la excepción metodológica de verde inicial, la implementación integrada por PR #141, la corrección del extractor AST en PR #163 y las vinculaciones posteriores de pedidos (`4a504db`) y reseñas (`9e990c6`).

## Evidencia histórica

S20 registra la línea base 16/16 sobre `5299c02`. Con cambios locales sobre esa base, la primera selección aprobó 12/12 y el archivo completo 26/26. La revisión reforzada sobre `01264c9`, también con cambios locales, registró 27/27 experimentos de aislamiento, 12/12 selectivos, 26/26 del archivo, cero intentos PostgreSQL y typecheck y OpenSpec estrictos aprobados. Esos resultados preceden a su integración y no se atribuyen al SHA de esta sesión.

La integración de frontend-resenas documentó 1144/1144 pruebas Vitest, 308/308 Node funcionales, 213/213 seguridad y 37/37 controles críticos en su etapa. Los tamaños HTTP de contratos provisionales constan en la sección 3.9 de `SEGURIDAD-GRAPHQL.md` como históricos.

## Verificaciones actuales

Los logs conservados registran supervisor 27/27 por modalidad, selección de compatibilidad 12/12 y suite completa 26/26. Las suites Node informadas no tuvieron fallos, cancelaciones, omisiones ni TODO. Node funcional aprobó 308/308, Vitest 1157/1157 en 59 archivos y el total funcional fue 1465/1465. Seguridad aprobó 213/213. Typecheck de ambos proyectos, reconstrucción de imagen y validaciones OpenSpec estrictas finalizaron con salida 0.

La suite de seguridad registró tres instalaciones y cierres de la guarda PostgreSQL con cero intentos, PID 357, 382 y 411. Las delegaciones CA-12 y CA-13 a `development` fueron aprobadas y verificadas explícitamente. El checklist aprobó 37/37 controles críticos. AUTH-13, AUTH-15 y CFG-05 permanecen como advertencias estáticas no bloqueantes.

Después de las validaciones anteriores, C confirmó CA-5 en modo de solo lectura: 1/1, salida 0, sin fallos, cancelaciones, omisiones ni TODO, con el mensaje «Solo lectura. Reset y seed desactivados.» y comparación de identidad del contenedor PostgreSQL verdadera. C confirmó asimismo base saludable, sin puertos publicados, volumen exclusivo y red reservada. Esta acreditación fue posterior y no se presenta como evidencia previa a las otras ejecuciones.

Los documentos reales registraron en ambas ejecuciones locales los siguientes bytes de cuerpo JSON: ConsultarBarra 713, ObtenerCatalogo 252, ConsultarSesion 81, IniciarSesion 278, CerrarSesion 59, CrearPedido 1166, ConsultarPedido 204, ConsultarResenas 180, PublicarResena multibyte 2200, PublicarResena escapable 1200 y CambiarEstadoBarra 253. Todos quedan bajo el límite de 102400 bytes. Son mediciones de cuerpos de solicitudes, no de consultas SQL.

## Alcance y limitaciones

CA-11 y CA-16 a CA-20 transitan por Express y Apollo con esquema y protecciones HTTP reales, mientras los resolvers de compatibilidad son sustituidos. Por tanto, esas pruebas acreditan coerción GraphQL, límites, tamaño, llamadas y forma de datos observada, pero no autorización real, persistencia ni cantidad o ejecución de SQL. CA-9 conserva la aplicación real y el bloqueo PostgreSQL. La batería de seguridad y CA-5 aportan verificaciones independientes.

No se ejecutó `npm run test:todo`. No se archiva el cambio en esta sesión. La evidencia actual no altera las mediciones ni resultados históricos.

## Archivos documentales actualizados

- `openspec/changes/compatibilidad-seguridad-frontend/tasks.md`
- `SEGURIDAD-GRAPHQL.md`
- `USO-DE-IA.md`
- Esta sesión

