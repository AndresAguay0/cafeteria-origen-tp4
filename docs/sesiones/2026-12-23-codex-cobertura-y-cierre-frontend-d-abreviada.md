# Cafetería Origen · Cobertura y cierre del frontend · 22 y 23 de diciembre de 2026

Valentina Vitale, integrante D · Programación IV · OpenAI Codex

Versión abreviada de la conversación original. Las citas son fragmentos literales de pedidos y respuestas públicas. El resto resume intervenciones y resultados visibles en esta conversación. Se distinguen las ejecuciones informadas por Valentina de las realizadas por Codex y las referencias históricas de los commits creados en la sesión.

## 1. Verificación manual del 22/12

> Valentina — Diferenciá la evidencia directa de las comprobaciones informadas por la usuaria. No inventes payloads, capturas ni respuestas para carrito, reseñas o administración.

Codex preparó el [registro manual](../verificacion-manual-frontend.md) y lo vinculó desde el cierre de D. Valentina identificó la revisión local `07fc1c3`, basada en `03a36a0`, en desarrollo con Windows y Node v22.24.0. Compartió cuatro solicitudes GraphQL con HTTP 200, la respuesta `yo: null`, la captura inicial de 20 productos y una consulta con EXPRESO y Colombia que devolvió los productos 4, 5 y 6 sin errores GraphQL observados.

El carrito local, la lectura pública de reseñas y el acceso anónimo al panel quedaron como comprobaciones informadas. No se confirmó un pedido ni se publicó una reseña. Una sola consulta filtrada no demuestra que el documento GraphQL permanezca idéntico al cambiar filtros.

Codex corrigió una línea vacía y una alteración de codificación introducida al editar el cierre. Git denegó la creación de `.git/index.lock` y el intento de commit falló. En una consulta posterior al historial aparecieron `7fe022d` y la integración del PR #191 en `76bdea3`.

## 2. Selección de regresiones y límites de la autorización

> Valentina — No fabriques estados imposibles; si hay incompatibilidad contractual, documenta el bloqueo.

La primera tabla de Codex dejó sin resolver el contraste de seis tareas. Valentina aportó el contexto de las suites y delimitó la intervención a escenarios pendientes de reseñas y barra. Solicitó preservar pruebas y producción, sin duplicar casos de barra 3.1 y 6.1 ni ejecutar la suite agregada.

Los antecedentes consultados atribuían la autorización grupal de verdes iniciales a las ampliaciones de los PR #184 (`b25c289`, 167/167 tras corregir dobles) y #186 (`5f7e05d`, ocho casos nuevos y 175/175). Valentina pidió no extender esa autorización sin verificar su alcance.

Codex añadió tres casos en las suites existentes.

- **Reseñas 5.1, CA-20.** Conservación del texto y puntaje anónimos en el primer login y limpieza visible tras simular una salida incierta y notificar el cierre. El doble no ejecuta la consulta real de identidad ni verifica al reingresar la eliminación de ediciones y avisos protegidos.
- **Barra 4.1, CA-16.** Turno automático durante una mutación y durante la reconciliación prioritaria.
- **Barra 7.1, CA-27 y CA-29.** Finalización de una mutación tras perder permisos, sin restaurar la cola ni iniciar otra consulta.

Para reseñas 6.1, CA-13 excluye otra publicación hasta terminar la anterior, incluso si cambia la generación. Codex descartó simular dos publicaciones simultáneas. CA-23 exige respetar los bloqueos ajenos. Las pruebas existentes contemplan bloqueos de sesión durante verificación y cierre. Quedó pendiente aclarar la interpretación del bloqueo ajeno y de los permisos restringidos, dado que CA-8 admite los cuatro roles autenticados.

## 3. Fallo de CA-16 y corrección del doble

Codex pudo completar el control de tipos mediante `npm.cmd`. En su entorno, esbuild encontró un acceso denegado al cargar la configuración de Vitest. Las suites no llegaron a ejecutarse en ese intento. El control del diff pasó.

> Valentina — Typecheck aprobado. Vitest focalizado: 177/178 pruebas aprobadas. Único fallo en frontend-barra-consulta.dom.vitest.test.ts:517, CA-16: omite el turno automático durante una mutación y prioriza la reconciliación pendiente. Esperaba 3 llamadas y obtuvo 4.

> Valentina — Yo ejecutaré las pruebas desde PowerShell.

> Codex — Como `cambiarEstado` inicia la reconciliación en su `finally`, esta usaba la respuesta resuelta por defecto y ya había terminado cuando `turno()` se invocaba.

Codex había configurado la promesa de lectura demasiado tarde. Movió su preparación antes de resolver la mutación, comprobó que el resolver estuviera asignado y mantuvo la expectativa de tres llamadas. El cuarto envío era legítimo con la secuencia anterior. El fallo del doble no acreditó un defecto productivo ni una fase RED funcional.

Valentina comunicó el resultado final con Node v24.16.0, **178/178 pruebas en cuatro archivos**, typecheck y `git diff --check` aprobados. El historial local identificó `40ba9be` y el PR #192 integrado en `5bd27ac`. Al documentarlo, el intento de commit de Codex volvió a fallar por permisos sobre el índice. No se ejecutó `npm test` agregado en ese ciclo.

## 4. Acuerdos de preparación

> Valentina — No presentes confirmaciones actuales como acuerdos anteriores al RED.

Valentina compartió confirmaciones del 22/12 de Alesio Cragno, Andrés Aguayo y Ailén Villalba. Codex registró dos cierres documentales.

- **Carrito 1.2.** A confirmó `pedido: null` sin errores para ausencia e ID fuera de dominio según consulta-pedido CA-4 y CA-5, validación local y tratamiento diferenciado de `NOT_FOUND`. Se vinculó la revisión separada de catálogo con los PR #83 y #89 y el mapa de regresiones. El registro de transición consultado acredita salida 0 y 536/536 Vitest. La edición de Codex mezcló ese resultado con los 123 casos Node y 120 de seguridad de una etapa anterior. La transición registra 134/134 de seguridad.
- **Reseñas 1.1.** B confirmó autoría desde sesión, orden y límites, puntaje, conservación del texto, espacios, Unicode, historial y moderación ADMIN. Se contrastaron las decisiones 21, 24 y 42 y el relevo de sesión CA-17.

A confirmó para barra el orden FIFO por ID ascendente, 50 pedidos por estado y dos alias sin instantánea común. Informó cuatro consultas SQL, profundidad 4 y costo 802. Quedó pendiente acordar con C la recuperación por tasa. Las confirmaciones de E sobre Vitest, jsdom, módulos, temporizadores y promesas no acreditaban por sí solas la coordinación previa exigida por cliente y barra 1.2.

El 23/12 Valentina comunicó que E había revisado los dobles de acceso, imágenes y concurrencia, incluidos `consultar`, `sesion`, `File` y `FileReader`. Codex cerró **administración 1.2** con esa confirmación y la evidencia histórica del entorno aislado. Administración 11.1 siguió abierta para integración real por roles. El historial posterior mostró `9ef93c7`, integrado por el PR #198 en `7818397`.

## 5. Revisión estática y propuesta de Playwright

> Valentina — La propuesta queda sujeta a aprobación grupal; no se autoriza implementación todavía.

Valentina comunicó la autorización de E para preparar ampliaciones mínimas y la validación de pilotos de catálogo y pedidos de los PR #195 y #196. Aclaró que esos pilotos no autorizaban ejecutar Playwright ni suites integrales.

Codex contrastó los recorridos del PR #164 con los requisitos pendientes. Cliente CA-11 comprueba la visita anónima, compra y seguimiento. Barra CA-12 usa clics y una sesión BARISTA. Sesión 2.2 quedó para verificación manual de identidad, estados, generación y retirada de datos privados.

El lanzador prepara la base por archivo y el reporte exige un test por archivo. Codex redactó la propuesta separada `ampliacion-playwright-e2e`, CA-16 a CA-24, con cinco archivos de administración por identidad, uno de reseñas y ampliación del caso existente de barra. Propuso acordar con E las fixtures ADMIN y MOZO, limitar credenciales por trabajador y preservar reset, seed, aislamiento y aserciones originales.

Para reseñas CA-12/13 y barra CA-16/21 propuso retener la solicitud real antes de enviarla, observar el bloqueo y repetir las teclas nativas. La liberación debía garantizarse incluso ante fallos, sin fabricar respuestas ni acreditar concurrencia mediante esperas arbitrarias. OpenSpec estricto y el control del diff aprobaron. La intervención se limitó a la propuesta, con todas las tareas abiertas.

## 6. Balance documental y validación aislada del 23/12

> Valentina — Cerrar únicamente tareas cuyos requisitos completos estén acreditados. No inventar evidencia, fases rojas ni coordinaciones anteriores a su fecha real.

Desde `7818397`, Codex cerró **cliente GraphQL 5.1**. El PR #67 identificaba los doce criterios y los puntos de revisión. El PR #182 registraba sobre `2bb5137` los resultados históricos de 308/308 Node, 1198/1198 Vitest, 213/213 de seguridad y 37/37 controles críticos. La validación estricta de cliente, reseñas y barra y el control del diff aprobaron. Codex creó el commit documental `764527b`. El balance fue **88/109 tareas cerradas y 21 abiertas**.

Barra 3.1, 4.1 y 6.1 quedaron como candidatas tras validación agregada. Persistían los límites de reseñas 5.1 y 6.1, el cierre explícito con operación pendiente de barra 7.1, el teclado nativo, las verificaciones por roles y los acuerdos pendientes. El [cierre de D](../cierre-frontend-integrante-d.md) detalla el alcance.

Valentina informó una ejecución posterior sobre `814fe8a` (PR #199), con árbol limpio, Windows, repositorio dentro de OneDrive y Node v24.16.0 frente a Node 22 exigido. Aprobaron `npm run typecheck` y `npm run codegen:check`. En 304,58 segundos, `npm run test:vitest` registró **1814/1820 pruebas y 93/97 archivos aprobados**, incluidas **178/178 de reseñas y barra**.

| Suite | Fallos informados |
|---|---|
| base-testing-entornos | 1 por tiempo de espera agotado |
| ca-2-node-runner | 1 con ETIMEDOUT |
| ca-6-8-runner-aggregation | 3 con ETIMEDOUT y errores EPERM durante la limpieza |
| reserva-pedidos-node | 1 por falta de evidencia dentro del plazo |

Windows, OneDrive y la versión de Node quedaron como posibles factores ambientales. No se determinó la causa. Codex registró los resultados en `8bcdc48` sin repetir pruebas ni cerrar tareas adicionales. El árbol quedó limpio y no se hizo push.
