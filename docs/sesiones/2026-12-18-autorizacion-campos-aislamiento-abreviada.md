# Recopilación abreviada de tres sesiones principales y dos confirmaciones humanas posteriores — Autorización por campo y aislamiento de PostgreSQL

**18 de diciembre de 2026 · Integrante C · Codex CLI · Seguridad, autorización y aislamiento de testing**

> Horarios de actividad en Argentina (UTC−3). User y Assistant reproducen fragmentos literales. Activity resume resultados históricos de herramientas. El contexto, las decisiones y las referencias son editoriales.

## Contexto histórico

La falla 30 exigía observar por HTTP cómo se resuelven campos sensibles al crear pedidos. La auditoría previa, el diseño de una regresión y el intento de implementarla tuvieron alcances distintos.

## S09 · 18:18:24–18:25:45 · Auditoría previa de autorización

## User

> [Contenido omitido por extensión]
>
> En la auditoría inicial se identificaron mecanismos de autorización por rol y por campo, pero parte de su cobertura estaba fuera de npm run test:seguridad o utilizaba funciones aisladas.
>
> [Contenido omitido por extensión]
>
> Realizar una auditoría exclusivamente de lectura y verificación de la falla 30: autorización por campo en GraphQL.
>
> [Contenido omitido por extensión]

[Actividad de herramientas omitida]

## Assistant

> [Contenido omitido por extensión]
>
> - La cobertura automatizada específica de `Pedido.cliente` y `Mesa.pedidos` es insuficiente dentro de `npm run test:seguridad`.
>
> [Contenido omitido por extensión]

## Activity

Pruebas existentes de `autorizacion.test.ts` 20/20. Seguridad 160/160. Funcionales 481/481 (181 Node y 300 Vitest). Checklist 37/37 controles críticos. Typecheck correcto.

### Resumen editorial

La revisión encontró controles de privacidad en `Pedido.cliente` y de rol en `Mesa.pedidos`. Verificar funciones aisladas dejaba abierta su integración con las sesiones y la aplicación real. La consulta definitiva de pedidos y el DataLoader seguían pendientes. La regresión propuesta aprovechaba el recorrido de creación disponible.

## S10 · 18:32:39–18:35:56 · SDD de verificacion-autorizacion-campos

## User

> [Contenido omitido por extensión]
>
> Crear la especificación OpenSpec de cobertura de regresión de la falla 30.
>
> [Contenido omitido por extensión]

[Actividad de herramientas omitida]

## Assistant

> [Contenido omitido por extensión]
>
> La especificación utiliza `ADDED Requirements` y conserva las políticas existentes.
>
> [Contenido omitido por extensión]

### Resumen editorial

El diseño exige la aplicación HTTP, el SDL, el contexto, las sesiones y los resolvers reales. Cada campo se comprueba con cinco perfiles, lo que da diez escenarios para seis criterios.

| Perfil | `Pedido.cliente` | `Mesa.pedidos` |
|---|---|---|
| Sin sesión | CA-24, valor nulo sin error | CA-27, `UNAUTHENTICATED` |
| CLIENTE | CA-25, valor nulo sin error | CA-28, `FORBIDDEN` |
| MOZO, BARISTA y ADMIN, por separado | CA-26, nombre visible | CA-29, acceso permitido |

Los casos requieren persistencia y limpieza exclusiva de los registros propios. La decisión 56 exige una base PostgreSQL de testing aislada y un usuario dedicado sin privilegios sobre desarrollo ni producción. Antes de escribir había que comprobar la identidad y los permisos efectivos del pool.

## S11 · 19:03:33–19:05:48 · Intento de implementación y bloqueo

## User

> [Contenido omitido por extensión]
>
> Si no podés demostrar el aislamiento requerido:
>
> 1. Detenete inmediatamente.
> 2. Informá las comprobaciones realizadas.
> 3. Identificá el requisito incumplido.
> 4. Explicá si depende del cambio base-testing u otro integrante.
>
> [Contenido omitido por extensión]

[Actividad de herramientas omitida]

## Assistant

> [Contenido omitido por extensión]
>
> Me detuve en la etapa 2, antes de implementar los tests o ejecutar comandos que pudieran modificar datos. El pool real de la aplicación está conectado a la base de desarrollo y tiene permisos efectivos de escritura sobre ella.
>
> [Contenido omitido por extensión]

## Activity

La comprobación de solo lectura del pool consultó la identidad efectiva y los privilegios dentro de una transacción terminada con rollback. Reveló acceso a desarrollo con permisos de escritura. Se omiten los identificadores de conexión.

### Resumen editorial

[Dato sensible omitido]

Se suspendió la implementación sin escrituras de datos, sin agregar tests ni ejecutar baterías en el intento bloqueado. Quedaron 0/6 criterios implementados, 0/10 escenarios implementados y 0/22 tareas completadas. Las cifras de S09 pertenecen exclusivamente a la auditoría previa. En S11 seguía pendiente la confirmación metodológica.

## S12 · 19:31:40–19:36:53 · Documentación de seguridad · confirmación humana posterior

## User

> [Contenido omitido por extensión]
>
> El grupo confirmó expresamente la aprobación de la excepción metodológica de verde inicial para verificacion-autorizacion-campos.
>
> [Contenido omitido por extensión]

## S13 · 19:56:57–19:59:14 · Bitácora de uso de IA · aclaración cronológica de C

## User

> [Contenido omitido por extensión]
>
> La aprobación de la excepción de verde inicial fue confirmada expresamente por el integrante C después de la sesión bloqueada.
>
> [Contenido omitido por extensión]

### Resumen editorial

La aprobación grupal comunicada por C permite aceptar un verde inicial si las protecciones existentes satisfacen los casos. Sigue pendiente acreditar el aislamiento PostgreSQL antes de implementar y ejecutar la regresión.

## Referencias comprobadas posteriormente en Git

Especificación `adaa0ef`, PR #102 integrado en `b22f007`. [Criterios](../../openspec/changes/verificacion-autorizacion-campos/specs/autorizacion/spec.md) · [Tareas](../../openspec/changes/verificacion-autorizacion-campos/tasks.md) · [Decisión 56](../../decisiones.md) · [Base de testing](../../openspec/changes/archive/2026-12-29-base-testing/tasks.md) · [Pruebas previas](../../tests/autorizacion.test.ts).
