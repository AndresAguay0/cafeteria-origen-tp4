# Transcripción abreviada de una sesión — Implementación TDD del límite del cuerpo GraphQL

**18 de diciembre de 2026 · Integrante C · Codex CLI · TDD**

> Horarios de actividad en Argentina (UTC−3). User y Assistant reproducen fragmentos literales. Activity resume resultados históricos de herramientas. El contexto, las decisiones y las referencias son editoriales.

## Contexto histórico

Con la especificación de CA-18 a CA-24 integrada, el parser ya rechazaba el exceso de tamaño. Había que comprobar también el cuerpo de la respuesta y si llegaba a ejecutarse `Query.yo`.

## S03 · 16:07:53–16:29:19 · Rojo · escribir y ejecutar los siete tests

## User

> [Contenido omitido por extensión]
>
> Ejecutar exclusivamente las tareas de las etapas 1 y 2 del tasks.md aprobado: escribir los tests y comprobar el rojo.
>
> [Contenido omitido por extensión]
>
> Detenete al finalizar. Esperá mi autorización antes de modificar código de producción o comenzar la etapa verde.

[Actividad de herramientas omitida]

## Assistant

> [Contenido omitido por extensión]
>
> No se modificó código de producción.
>
> [Contenido omitido por extensión]
>
> **El control positivo demuestra que el contador funciona y que la petición excedida no ejecuta el resolver.**
>
> [Contenido omitido por extensión]

## Activity

Pruebas específicas de `seguridad-graphql.test.ts` 17/21. Fallaron CA-20, CA-21, CA-22 y CA-23. Seguridad 137/141. Funcionales 172/172 Node y 300/300 Vitest. `npm run typecheck` terminó con código 0.

### Resumen editorial

El servidor devolvía HTTP 413 con el mensaje del parser en `error`. Faltaban la lista `errors`, el mensaje fijo y el código público. El contador pasó a 1 con el control positivo de 102400 bytes y siguió en 1 tras enviar 102401. CA-23 falló por la respuesta, aunque se había impedido la ejecución. Se conservaron las aserciones.

## S03 · 16:07:53–16:29:19 · Verde · autorización para corregir producción

## User

> [Contenido omitido por extensión]
>
> Ejecutar exclusivamente las etapas 3 y 4 del tasks.md aprobado: implementar la corrección y comprobar el verde.
>
> [Contenido omitido por extensión]
>
> - No modifiques ninguno de los tests del commit rojo.
> - No modifiques tests preexistentes.
>
> [Contenido omitido por extensión]

[Actividad de herramientas omitida]

## Assistant

> [Contenido omitido por extensión]
>
> Se incorporó un middleware de errores de Express denominado `manejarExcesoGraphQL`, tipado mediante `ErrorRequestHandler`.
>
> [Contenido omitido por extensión]

## Activity

Pruebas específicas 21/21, incluidos los 7/7 criterios nuevos. Seguridad 141/141. Funcionales 472/472 (172 Node y 300 Vitest). Checklist 37/37 controles críticos. Typecheck terminó con código 0. El registro de OpenSpec quedó en 12/12 tareas.

### Resumen editorial

El middleware intercepta el exceso de tamaño del parser en `POST /graphql` y reutiliza `errorConMensajeFijo` con `BAD_USER_INPUT`. Delega los demás errores y conserva el comportamiento REST.

**Diferencia de Vitest.** C había comunicado 536 pruebas en S02. El informe de S03 relacionó la reducción con la reversión del frontend de carrito y pedidos en `5b52b54`. Las dos ejecuciones de S03 registran 300 pruebas Vitest. La cifra anterior pertenece a otro estado del proyecto.

## Referencias comprobadas posteriormente en Git

`660b684` especificación · `5c219eb` rojo · `ba3cd1c` verde · PR #96 integrado en `7d02376`. La comparación `git diff --name-only 5c219eb ba3cd1c` solo enumera [tareas](../../openspec/changes/archive/2026-12-18-limite-body-graphql/tasks.md), [app.ts](../../src/app.ts) y [seguridad.ts](../../src/graphql/seguridad.ts). Los [tests](../../tests/seguridad-graphql.test.ts) permanecieron intactos. [Especificación](../../openspec/changes/archive/2026-12-18-limite-body-graphql/specs/servidor-graphql/spec.md).
