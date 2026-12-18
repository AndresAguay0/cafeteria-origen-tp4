# Uso de IA — Bitácora del equipo

## 2026-12-17 · Integrante A · Implementación TDD de `catalogo-productos`

**Herramienta utilizada** — OpenAI Codex con OpenSpec.

**Problema detectado** — JavaScript considera `2147483648` un entero seguro, pero PostgreSQL `INTEGER` admite hasta `2147483647`. Al probar ese ID en Docker, el servicio llegó a la base y PostgreSQL devolvió el error `22003`. CA-22 no cubría ese caso.

**Propuesta del agente** — Ampliar CA-22 para validar el rango de la columna antes de ejecutar SQL.

**Intervención humana** — El integrante A pidió revisar la compatibilidad de los rangos, eligió corregir la especificación antes de implementar el detalle y aprobó los ajustes al criterio, el diseño y las tareas.

**Decisión adoptada** — Tras la conversión con `Number(id)`, el detalle público de GraphQL solo acepta enteros entre 1 y 2147483647 inclusive. Los demás valores devuelven `null` sin errores ni consultas SQL. Se preservó el comportamiento REST.

**Resultado verificado** — En RED, CA-22 ya pasaba porque faltaba el resolver y el campo admitía `null`. La prueba de detalle activo y la de parametrización fallaban. En GREEN pasaron los 23 criterios, incluidos los siete casos de CA-22 sin consultas SQL. Verificar también los IDs válidos permitió distinguir la validación efectiva de una respuesta siempre nula.

**Evidencia** — [Sesión abreviada](docs/sesiones/2026-12-17-implementacion-tdd-catalogo-productos-abreviada.md) · [PR #77 — Corrección SDD de CA-22](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/77)
