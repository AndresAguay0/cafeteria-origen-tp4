# Transcripción abreviada de una sesión — SDD del límite del cuerpo de POST /graphql

**18 de diciembre de 2026 · Integrante C · Codex CLI · SDD**

> Horarios de actividad en Argentina (UTC−3). User y Assistant reproducen fragmentos literales. Activity resume resultados históricos de herramientas. El contexto, las decisiones y las referencias son editoriales.

## Contexto histórico

En `3aed636`, el equipo ya tenía protecciones GraphQL. C necesitaba distinguir qué estaba implementado, qué se probaba y dónde faltaba evidencia.

## S02 · 14:37:54–15:28:05 · Auditoría inicial

## User

> [Contenido omitido por extensión]
>
> En esta sesión quiero que realices únicamente una auditoría del estado actual del proyecto. No modifiques archivos, no generes código, no crees especificaciones, no instales dependencias y no realices commits.
>
> [Contenido omitido por extensión]

[Actividad de herramientas omitida]

## Assistant

> [Contenido omitido por extensión]
>
> La conclusión principal es que **gran parte de tu responsabilidad ya está implementada por el equipo**. Existen mecanismos de seguridad, especificaciones archivadas y tests que conviene reutilizar.
>
> [Contenido omitido por extensión]

### Resumen editorial

La revisión de código, OpenSpec y pruebas separó la existencia del control de su cobertura en `test:seguridad`.

| Falla | Protección observada | Cobertura o verificación pendiente |
|---|---|---|
| 25 | Introspección restringida | Cobertura indirecta en producción |
| 26 | Alias y límite de login | Amplia |
| 27 | Profundidad | Amplia |
| 28 | Cálculo de costo | Faltaba verificar las colecciones de pedidos |
| 29 | Batching | Probado con una aplicación de prueba |
| 30 | Autorización por campo parcial | Faltaban recorridos HTTP reales |
| 31 | Errores filtrados en Apollo | Cobertura amplia |
| 32 | Parser con límite | Faltaba una prueba específica del rechazo |

C priorizó 32, 25, 28 y 30. El primer cambio abordó el contrato de error del parser.

## S02 · 14:37:54–15:28:05 · Propuesta OpenSpec

## User

> $openspec-propose
>
> Vamos a trabajar sobre la falla 32 del TP Final de Programación IV de Cafetería Origen: tamaño de petición GraphQL sin límite.
>
> [Contenido omitido por extensión]
>
> El nombre del cambio de OpenSpec será limite-body-graphql.
>
> En esta etapa trabajaremos exclusivamente con SDD. No implementes código ni escribas tests.
>
> [Contenido omitido por extensión]

[Actividad de herramientas omitida]

## Assistant

> [Contenido omitido por extensión]
>
> **Estado: 🟢 Especificación generada y validada correctamente.**
>
> [Contenido omitido por extensión]

### Resumen editorial

Codex preparó propuesta, diseño, especificación y tareas. CA-18 y CA-19 aceptan cuerpos menores y exactamente iguales a 102400 bytes. CA-20 rechaza 102401. CA-21 exige HTTP 413 y JSON GraphQL con `BAD_USER_INPUT`. CA-22 limita la exposición al mensaje fijo y al código. CA-23 exige que ningún resolver se ejecute tras el rechazo. CA-24 conserva la respuesta de REST.

## S02 · 14:37:54–15:28:05 · Revisión de los cuatro artefactos

## User

> Revisamos los cuatro artefactos del cambio OpenSpec limite-body-graphql y estamos conformes con el alcance, el contrato HTTP 413, los criterios de aceptación y el diseño técnico.
>
> [Contenido omitido por extensión]
>
> Realizá exclusivamente los siguientes ajustes en tasks.md:
>
> 1. Incorporá docker compose exec app npm run typecheck a las verificaciones finales posteriores a la implementación.
>
> [Contenido omitido por extensión]

[Actividad de herramientas omitida]

## Assistant

> [Contenido omitido por extensión]
>
> - ✅ Únicamente se modificó `tasks.md`.
>
> [Contenido omitido por extensión]
>
> **El cambio queda listo para presentar el PR de especificación hacia `dev`.**
>
> [Contenido omitido por extensión]

### Resumen editorial

C comunicó una línea base de 172 pruebas Node, 536 Vitest, 134 de seguridad, 37/37 controles críticos, tres recomendaciones pendientes y typecheck sin errores. Son cifras aportadas por el usuario. Codex ajustó solo las tareas para incluir la verificación de tipos y aclarar el posible fallo de CA-23 por el formato de respuesta. Los tests y la implementación quedaron para la etapa siguiente.

## Referencias comprobadas posteriormente en Git

`660b684` especificó el cambio. El PR #93 se integró en `24a7813`. [Criterios](../../openspec/changes/archive/2026-12-18-limite-body-graphql/specs/servidor-graphql/spec.md) · [Tareas](../../openspec/changes/archive/2026-12-18-limite-body-graphql/tasks.md) · [Selección de pruebas](../../package.json)
