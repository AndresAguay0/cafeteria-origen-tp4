# Proposal

> **Archivado sin implementar.** No se implementó nada: la consigna no pide este cambio en REST, porque elimina esas rutas, y `PUT /api/admin/usuarios/:id` se retiró en `cf480e1`.
> La regla de no cambiarse el propio rol la cumple GraphQL (`src/graphql/resolvers/mutation.ts:308`).

## Why

`PUT /api/admin/usuarios/:id` acepta el campo `rol` y solo controla que quien llama sea ADMIN. No compara el id con el de la sesión, así que un ADMIN puede cambiarse su propio rol. Además, el cambio pasa por `usuarios.actualizar`, que no cierra sesiones cuando cambia solo el rol: el usuario afectado conserva su rol anterior en la sesión hasta que vence, a los 30 minutos. Por GraphQL, `cambiarRol` ya impide el autocambio (dec. 26) y cierra las sesiones (dec. 44). El REST permite saltear esas dos reglas (falla 19). La consigna dice que nadie puede cambiarse el rol.

El panel de administración cambia los roles por esta ruta: cada `change` de un selector de rol manda `PUT` con `{ rol }` (`src/public/js/admin.js`, `cambiarRol`). Por eso el campo `rol` se mantiene.

## What Changes

- Si el cuerpo trae `rol` y el id de la ruta es el del usuario de la sesión, la ruta responde 403 con "No se puede cambiar el propio rol.". Rige para cualquier valor de `rol`, también el actual, y también cuando `rol` viene junto con otros campos. El rechazo no cambia datos ni cierra sesiones.
- Si se acepta un cambio con `rol` y el rol guardado cambia de verdad, se cierran todas las sesiones del usuario afectado. Si el rol pedido es el que ya tenía, ese campo no cierra sesiones. El panel puede mandar el rol actual si su tabla quedó desactualizada.
- Si en la misma petición cambian `username`, `nombre` o `password`, las sesiones se cierran por la regla de la dec. 54, igual que ahora.
- Sin `rol` no cambia nada: un ADMIN puede seguir editando su propio `username`, `nombre` o `password` (dec. 54).
- Se mantienen la lista blanca de roles (400), el 404 de un usuario inexistente, el token anti-CSRF y el 401/403 de `requiereSesion` y `requiereRol("admin")`.
- Se actualizan las dec. 26 y 44 para incluir, mientras exista el REST, `PUT /api/admin/usuarios/:id`.
- Los criterios de aceptación son CA-1 a CA-7 en `specs/usuarios-rest/spec.md`.

Fuera de alcance:
- Pasar el panel a la mutación `cambiarRol`. Se hace cuando el panel use GraphQL.
- Retirar `PUT /api/admin/usuarios/:id`.
- Cambiar el comportamiento de `cambiarRol` por GraphQL, que sigue cerrando sesiones aunque el rol pedido sea el actual (dec. 44).
- Las demás rutas REST de administración.

## Capabilities

### New Capabilities
- `usuarios-rest`: autocambio de rol y cierre de sesiones al cambiar el rol por la ruta REST mientras siga montada.

### Modified Capabilities
Ninguna. El requirement "Regla y cierre de sesiones en el REST" de `administracion-usuarios` (CA-23) sigue igual: cubre `username`, `nombre` y `password`.

## Impact

- Código: `src/routes/admin.routes.ts` (ruta PUT) y `src/services/usuarios.service.ts` (cerrar sesiones solo si el rol cambia de verdad).
- `decisiones.md`: dec. 26 y 44.
- El panel sigue igual. Si un ADMIN cambia su propia fila, ve el alert con el mensaje del 403 y la tabla se recarga con su rol sin cambios.
- Sin cambios en el esquema GraphQL, la base, el front ni las dependencias.
- Toca permisos y sesiones: se tiene que revisar en conjunto.

## Riesgos

- **Reglas distintas en REST y GraphQL ante el mismo rol:** el REST no cierra sesiones y GraphQL sí. Es intencional: el panel no tiene que sacar a nadie cuando manda un rol que ya estaba guardado. Queda escrito en la dec. 44.
- **Dos cambios de rol al mismo tiempo sobre el mismo usuario:** saber si el rol "cambió de verdad" exige comparar con el valor guardado. El design define cómo hacerlo sin una lectura previa que pueda quedar vieja.
