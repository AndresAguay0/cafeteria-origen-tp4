# Design

## Context

Ver `proposal.md` (Why) y `specs/usuarios-rest/spec.md` (requisitos CA-1 a CA-7).

Estado actual (rama `spec/usuarios-rest-rol`, desde `dev`):
- `src/routes/admin.routes.ts` aplica `proteccionCsrf` y `requiereSesion, requiereRol("admin")` a todo el router. La ruta `PUT /usuarios/:id` valida el id, arma `cambios` con `username`, `nombre`, `rol` y `password`, controla `rol` contra una lista blanca en minúsculas y llama a `usuarios.actualizar`. No compara el id con el de la sesión.
- `usuarios.actualizar` (`src/services/usuarios.service.ts`) cierra sesiones solo si cambian `username`, `nombre` o `password`. Un cambio de `rol` no las cierra.
- `usuarios.cambiarRol` llama a `actualizar(id, { rol })` y después cierra las sesiones siempre. Lo usa solo la mutación `cambiarRol`, que ya impide el autocambio con `FORBIDDEN`.
- `src/db.ts` expone solo `query` sobre el pool: no hay transacciones con varias sentencias.
- El panel (`src/public/js/admin.js`) manda `PUT` con `{ rol }` en cada `change` de un selector de rol.

## Goals / Non-Goals

**Goals:**
- Nadie puede cambiarse el propio rol por REST.
- Un cambio real de rol por REST cierra las sesiones del usuario afectado; mandar el rol actual no.
- El panel y el resto de las respuestas de la ruta no cambian.

**Non-Goals:**
- Cambiar la mutación `cambiarRol`, que sigue cerrando sesiones también con el mismo rol (dec. 44).
- Cambiar el esquema GraphQL, la base, el front o las dependencias.
- Retirar la ruta o pasar el panel a GraphQL.

## Decisions

### 1. Control del propio rol en la ruta

La ruta controla el permiso, igual que el resolver de `cambiarRol`. Después de validar el id, si `rol !== undefined` e `id === req.usuario.id`, responde 403 con `{ "error": "No se puede cambiar el propio rol." }`, sin llamar al service. El mismo mensaje que en GraphQL.

Orden de la ruta:

| Paso | Respuesta |
|---|---|
| Sin sesión, sin token anti-CSRF o sin rol ADMIN (router) | 401 o 403, como hasta ahora |
| Id que no es entero positivo | 400 `El ID debe ser un entero positivo.` |
| `rol` presente e id propio, con cualquier valor | 403 `No se puede cambiar el propio rol.` (CA-3, CA-4) |
| `rol` fuera de la lista blanca | 400 `El rol solicitado no es válido.` (CA-6) |
| Service: datos inválidos / usuario inexistente / aceptado | 400 / 404 / 200 |

El control va antes de la lista blanca: así `{ "rol": "superadmin" }` sobre el propio id responde 403 (CA-3). Como va antes del service, un rechazo no toca la base ni cierra sesiones, aunque el cuerpo traiga otros campos (CA-4).

`req.usuario.id` es un `number` (`UsuarioSesion`) y el id de la ruta ya está validado como entero positivo, así que la comparación es entre números.

**Alternativa descartada:** controlar el autocambio en el service. El service no conoce a quien hace la petición, y AGENTS.md pone el control de permisos en la capa de entrada.

### 2. Cierre de sesiones cuando el rol cambia de verdad, en `actualizar`

`actualizar` suma una condición a la de la dec. 54: también cierra las sesiones si vino `rol` y el rol guardado antes era otro. Para saberlo sin una lectura previa que pueda quedar vieja, el `UPDATE` lee el rol anterior en la misma sentencia y bloquea la fila:

    WITH anterior AS (
      SELECT id, rol FROM usuarios WHERE id = $N FOR UPDATE
    )
    UPDATE usuarios SET <columnas fijas> = $1, ...
    FROM anterior
    WHERE usuarios.id = anterior.id
    RETURNING usuarios.id, usuarios.username, usuarios.rol, usuarios.nombre,
              usuarios.creado_en, anterior.rol AS rol_anterior

- Los nombres de columna siguen saliendo de la lista fija; los valores, como parámetros.
- `rol_anterior` se separa de la fila antes de devolverla: la respuesta sigue siendo `UsuarioSinClave`, sin campos nuevos (CA-27 de `administracion`). El tipo de la fila es `UsuarioSinClave & { rol_anterior: Rol }`, sin `any`.
- Si el usuario no existe, el `UPDATE` no devuelve filas y `actualizar` devuelve `null` (404), sin cerrar nada.
- La condición queda: `username`, `nombre` o `password` presentes, o `rol` presente y `rol_anterior !== rol`.

Efecto en cada llamador:
- REST: cierra con un cambio real de rol (CA-1) y no con el mismo rol (CA-5). El resto sigue igual (CA-23 de `administracion-usuarios`).
- `cambiarRol`: si el rol cambia, `actualizar` ya cierra, y `cambiarRol` vuelve a llamar a `cerrarSesionesDe`, sin efecto extra. Con el mismo rol solo cierra `cambiarRol`, como pide la dec. 44 para GraphQL. No hace falta tocarlo.
- `actualizarUsuario`: nunca manda `rol`; no cambia.

Se actualiza el JSDoc de `actualizar`, que hoy dice que un cambio de rol no cierra sesiones.

**Alternativa descartada:** un `SELECT rol` antes del `UPDATE`. Entre las dos sentencias otro ADMIN puede cambiar el rol: si el usuario pasó de `mozo` a `admin`, volvió a entrar, y este pedido lo devuelve a `mozo` con una lectura vieja de `mozo`, no se cerraría su sesión de ADMIN. Sin transacciones en `src/db.ts`, la sentencia única es la forma de evitarlo.

**Alternativa descartada:** cerrar sesiones en la ruta. La lógica de sesiones ya vive en el service (dec. 44 y 54).

### 3. Comentario viejo de la ruta

Se quita el bloque "FALLA — Asignación masiva…" sobre la ruta PUT, que describe un problema ya corregido, y queda un JSDoc que nombra las dec. 26 y 44. El control `req.usuario?.rol !== 'admin'` dentro de la ruta se deja: es redundante con el router, pero no cambia ninguna respuesta.

### 4. Tests

Un archivo nuevo, `tests/seguridad-usuarios-rest.test.ts`, agregado a `test:seguridad`, con un test por criterio (CA-1 a CA-7).
- Los usuarios se insertan por SQL con prefijo propio y se borran al terminar, por id. El ADMIN que hace las peticiones también es un usuario real, porque CA-3, CA-4 y CA-7 usan su id en la ruta y leen su fila.
- Las sesiones se arman en el `Map` `sesiones` con el id del usuario insertado, como en `seguridad-administracion-usuarios.test.ts`. El token va en `x-csrf-token`.
- El estado de cada sesión se comprueba con `GET /api/auth/yo`: 200 activa, 401 cerrada.
- CA-7 usa una sesión propia del ADMIN, porque la cierra.

## Risks / Trade-offs

- **REST y GraphQL distintos con el mismo rol:** intencional, escrito en la dec. 44.
- **El bloqueo `FOR UPDATE` no tiene un test de concurrencia:** ningún CA lo cubre. Se comprueba al revisar el SQL. Con `READ COMMITTED`, si otra sentencia tiene la fila, esta espera y lee el rol ya confirmado.
- **Doble `cerrarSesionesDe` en `cambiarRol`:** recorre el `Map` dos veces cuando el rol cambia. Costo despreciable a cambio de no tocar GraphQL.
- **Id mayor que 2147483647:** la ruta responde 500, porque el valor no entra en la columna. Ya pasaba y solo lo puede provocar un ADMIN; no se corrige acá.
