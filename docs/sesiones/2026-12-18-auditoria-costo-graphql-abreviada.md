# Transcripción abreviada de una sesión — Auditoría de costo y paginación GraphQL

**18 de diciembre de 2026 · Integrante C · Codex CLI · Auditoría de seguridad**

> Horarios de actividad en Argentina (UTC−3). User y Assistant reproducen fragmentos literales. Activity resume resultados históricos de herramientas. El contexto, las decisiones y las referencias son editoriales.

## Contexto histórico

La falla 28 requería contrastar el cálculo previo a la ejecución con los límites aplicados al recuperar datos. C revisó el trabajo ya integrado por el equipo.

## S08 · 17:54:09–18:01:00 · Verificación de las colecciones y sus límites

## User

> [Contenido omitido por extensión]
>
> Otros integrantes del grupo estaban desarrollando esas funcionalidades. Necesitamos determinar su estado actual antes de realizar cualquier modificación.
>
> [Contenido omitido por extensión]
>
> Realizar una auditoría exclusivamente de lectura y verificación de la falla 28 sobre el dev actualizado.
>
> [Contenido omitido por extensión]

[Actividad de herramientas omitida]

## Assistant

> [Contenido omitido por extensión]
>
> La paginación de productos y reseñas también está implementada y comprobada mediante pruebas con datos reales.
>
> Sin embargo, la integración con pedidos continúa pendiente en el `dev` remoto actual.
>
> [Contenido omitido por extensión]

## Activity

Pruebas de `seguridad-limites-consulta.test.ts` 16/16. Seguridad 160/160. Funcionales 181/181 Node y 300/300 Vitest, en total 481/481. Checklist 37/37 controles críticos. Typecheck correcto.

### Resumen editorial

La decisión 49 fija profundidad máxima 6 y costo máximo 1000. El costo estimado de una lista paginada es 1 más el límite multiplicado por el costo de sus campos. Según la decisión 9, el límite predeterminado es 50 y el máximo 100. Una operación dentro del presupuesto todavía puede recuperar demasiadas filas si el repositorio ignora ese límite.

| Colección | Evidencia al momento de S08 |
|---|---|
| `Query.productos` | Paginación aplicada en SQL |
| `Query.resenas` | Límite aplicado en SQL |
| `Query.pedidos` | Sin resolver definitivo |
| `Mesa.pedidos` | Resolver provisional, sin verificación completa del límite |

**Decisión y pendiente.** C evitó duplicar la especificación o implementar otra regla de costo. La comprobación integral requería coordinar con el integrante A la integración de pedidos y su DataLoader. Las 16 pruebas acreditan la cobertura observada del cálculo. Quedó abierta la comprobación de filas efectivas y carga por lotes en pedidos.

## Referencias comprobadas posteriormente en Git

El equipo ya había implementado `limites-consulta` en `cefedcb`, integrado por PR #62 en `6166c00`. La participación de C en S08 fue una auditoría. [Decisiones](../../decisiones.md) · [Especificación archivada](../../openspec/changes/archive/2026-12-17-limites-consulta/specs/limites-consulta/spec.md) · [Pruebas](../../tests/seguridad-limites-consulta.test.ts).
