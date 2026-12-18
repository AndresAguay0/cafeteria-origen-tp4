# Uso de IA — Bitácora del equipo

## 2026-12-17 · Integrante A · Implementación TDD de `catalogo-productos`

**Herramienta utilizada** — OpenAI Codex con OpenSpec.

**Problema detectado** — JavaScript considera `2147483648` un entero seguro, pero PostgreSQL `INTEGER` admite hasta `2147483647`. Al probar ese ID en Docker, el servicio llegó a la base y PostgreSQL devolvió el error `22003`. CA-22 no cubría ese caso.

**Propuesta del agente** — Ampliar CA-22 para validar el rango de la columna antes de ejecutar SQL.

**Intervención humana** — El integrante A pidió revisar la compatibilidad de los rangos, eligió corregir la especificación antes de implementar el detalle y aprobó los ajustes al criterio, el diseño y las tareas.

**Decisión adoptada** — Tras la conversión con `Number(id)`, el detalle público de GraphQL solo acepta enteros entre 1 y 2147483647 inclusive. Los demás valores devuelven `null` sin errores ni consultas SQL. Se preservó el comportamiento REST.

**Resultado verificado** — En RED, CA-22 ya pasaba porque faltaba el resolver y el campo admitía `null`. La prueba de detalle activo y la de parametrización fallaban. En GREEN pasaron los 23 criterios, incluidos los siete casos de CA-22 sin consultas SQL. Verificar también los IDs válidos permitió distinguir la validación efectiva de una respuesta siempre nula.

**Evidencia** — [Sesión abreviada](docs/sesiones/2026-12-17-implementacion-tdd-catalogo-productos-abreviada.md) · [PR #77 — Corrección SDD de CA-22](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/77)

---

## 2026-12-18 · Integrante A · Implementación TDD de `crear-pedido`

**Herramienta utilizada** — OpenAI Codex con OpenSpec.

**Problema detectado** — El test RED de CA-22 confirmó que un fallo durante la segunda inserción de ítems dejaba una cabecera y un ítem parcialmente persistidos. Al incorporar una transacción, CA-17 dejó de funcionar porque la conexión dedicada no podía acceder a los cambios sin confirmar realizados desde la conexión del fixture.

**Propuesta del agente** — Implementar la creación del pedido mediante una única conexión transaccional y adaptar los tres helpers de pruebas afectados para utilizar datos temporales visibles entre conexiones.

**Intervención humana** — El integrante A revisó el fallo de atomicidad, autorizó la adaptación de los tres helpers y exigió conservar los escenarios, las aserciones, los criterios de aceptación y el test CA-22 sin modificaciones.

**Decisión adoptada** — Ejecutar la lectura de productos y las escrituras mediante una única conexión, utilizando `BEGIN`, `COMMIT` y `ROLLBACK`, con liberación garantizada mediante `finally`. Adaptar el aislamiento de los fixtures mediante datos temporales confirmados y limpieza individual. Se preservó el comportamiento REST.

**Resultado verificado** — En RED, CA-22 detectó una cabecera y un ítem parciales. En GREEN, una conexión independiente confirmó cero escrituras parciales. GraphQL devolvió `INTERNAL_SERVER_ERROR` con el mensaje «Error interno.», sin exponer SQL ni trazas. Se aprobaron los 22 criterios de aceptación, las 28 tareas de OpenSpec, las 610 pruebas de la suite integral y los 37 controles críticos de seguridad.

**Evidencia** — [Sesión abreviada](docs/sesiones/2026-12-18-implementacion-tdd-crear-pedido-abreviada.md)