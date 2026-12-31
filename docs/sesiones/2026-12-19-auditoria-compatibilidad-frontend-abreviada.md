# Sesión abreviada — Compatibilidad de las operaciones del frontend

**19 de diciembre de 2026 · Integrante C · Codex CLI**

> Horarios de inicio en Argentina (UTC−3). User y Assistant contienen citas literales. Contexto y Activity son resúmenes editoriales. Se omiten los mensajes intermedios.

## Contexto histórico

Rama `feat/compatibilidad-seguridad-frontend`. Comparación del CA-11 anterior con la barra en `ecf30c4`. C pidió continuar el informe truncado en la sección 10.3.

## S18 · 19:07 · Compatibilidad de las operaciones del frontend

## User

> [Contenido omitido por extensión]
>
> Determinar si todas las operaciones legítimas implementadas o previstas por el frontend son compatibles con las protecciones de seguridad GraphQL existentes.
>
> Identificar la cobertura automatizada disponible y proponer, únicamente si resulta necesario, una ampliación de las pruebas de compatibilidad que pueda ejecutarse sin PostgreSQL.
>
> [Contenido omitido por extensión]

## User

> [Contenido omitido por extensión]
>
> El informe que recibí quedó truncado en la sección 10.3, durante la tabla comparativa entre CA-11 y la operación real ConsultarBarra, inmediatamente después de la fila correspondiente al primer estado.
>
> Continuá el informe desde ese punto, sin repetir las secciones anteriores.
>
> [Contenido omitido por extensión]

## Assistant

> [Contenido omitido por extensión]
>
> | Característica | CA-11 de `limites-consulta` | Implementación real de `barra.js` |
> |---|---|---|
> | Segundo estado | `EN_PREPARACION` | `EN_PREPARACION` |
> | Variable del primer estado | `$estadoPendiente` | `$estadoPendientes` |
> | Variable del segundo estado | `$estadoPreparacion` | `$estadoPreparacion` |
> | Variable de límite | `$limit: Int!` | `$limit: Int!` |
> | Límite por columna | 50 | 50 |
> | Orden de pendientes | Omitido, predeterminado DESC | `ASC` explícito |
> | Orden de preparación | Omitido, predeterminado DESC | `ASC` explícito |
>
> [Contenido omitido por extensión]
>
> | Profundidad | 4 | 4 |
> | Alias | 2 | 2 |
> | Costo | 802 | 802 |
>
> [Contenido omitido por extensión]

## Activity

El costo coincidía aunque la consulta anterior omitía el orden. Esa diferencia motivó revisar el documento y sus variables junto con los contratos pendientes.
