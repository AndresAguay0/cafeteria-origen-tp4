# Design

## Context

Ver `proposal.md` (Why) y `specs/autorizacion-reportes-rest/spec.md` (requisitos CA-1 a CA-3).

Estado actual (rama `fix/reportes-rest-admin`, desde `dev`):
- `src/routes/reportes.routes.ts` define cinco rutas GET (`facturacion`, `cantidad-vendida`, `mas-vendido`, `ticket-promedio` y `ventas-por-variedad`), sin ningún middleware. `src/app.ts` monta el router en `/api/reportes`.
- `requiereSesion` y `requiereRol` (`src/middleware/auth.ts`) ya existen y los usan `admin.routes.ts`, `debug.routes.ts` y el DELETE de `comentarios.routes.ts`. Responden 401 `Necesitás iniciar sesión.` y 403 `No tenés permisos para esta operación.`, con un cuerpo `{ error }` sin datos.
- `requiereSesion` lee la sesión con `obtenerSesion`: una cookie `sid` desconocida o una sesión vencida equivalen a no tener sesión.
- `ventas-por-variedad` valida `variedad` con una lista blanca en `reportes.service.ts`: un valor fuera de la lista responde 400.
- El panel (`src/public/js/admin.js`) llama a las cinco rutas solo cuando el usuario de la sesión es ADMIN (`admin.js:101`).

## Goals / Non-Goals

**Goals:**
- Solo un ADMIN puede leer los reportes por REST, igual que por GraphQL (dec. 13).
- Las respuestas que recibe un ADMIN no cambian.
- Los tests existentes que leen los reportes REST siguen probando lo mismo, ahora con una sesión de ADMIN.

**Non-Goals:**
- Cambiar las respuestas, los filtros o el service de los reportes REST, o retirar la ruta.
- Migrar el panel a GraphQL o cambiar cómo reacciona a un 401 (`frontend-admin`).
- Cambiar otras rutas REST, el esquema GraphQL, la base o las dependencias.

## Decisions

### 1. Control en el router de reportes

En `src/routes/reportes.routes.ts`, antes de las rutas: `router.use(requiereSesion, requiereRol('admin'))`, como en `admin.routes.ts` y `debug.routes.ts`. Los dos middlewares corren antes que cualquier handler: una petición rechazada no llega al service ni ejecuta ninguna consulta. Se quita la línea `No se exige autenticación ni rol para ver la facturación.` del comentario de `ventas-por-variedad`, que deja de ser cierta. El resto de ese comentario no se toca.

**Alternativa descartada:** `app.use('/api/reportes', requiereSesion, requiereRol('admin'), reportesRoutes)` en `src/app.ts`. Funciona igual, pero deja el control lejos de las rutas, distinto de los otros routers protegidos.

**Alternativa descartada:** agregar los middlewares en cada ruta. Una ruta nueva podría quedar sin control por olvido.

### 2. Respuestas

Son rutas GET: `proteccionCsrf` no aplica y no se agrega.

| Petición | Respuesta |
|---|---|
| Sin cookie, con una `sid` desconocida o con una sesión vencida | 401 `Necesitás iniciar sesión.` |
| Sesión de CLIENTE, MOZO o BARISTA | 403 `No tenés permisos para esta operación.` |
| Sesión de ADMIN | 200 con el cuerpo de hoy |
| Sesión de ADMIN, `ventas-por-variedad` con una variedad fuera de la lista | 400, como hoy |

Una ruta inexistente bajo `/api/reportes` también pasa por el router: sin sesión responde 401 y con otro rol 403, en lugar del 404 de hoy. Con sesión de ADMIN sigue siendo 404. No hay criterio para esto: no expone datos y es el mismo comportamiento que `/api/admin`.

### 3. Tests

**Archivo nuevo:** `tests/seguridad-reportes-rest.test.ts`, agregado a `test:seguridad` en `package.json`, con CA-1 a CA-3.
- Las sesiones se arman en el `Map` `sesiones`, con usuarios ficticios, como en `seguridad-resenas-rest.test.ts` y `reportes-graphql.test.ts`. No se crean usuarios en la base ni se usa el login: no toca el límite de intentos. Las sesiones se borran en el `after`.
- La sesión vencida tiene `expiraEn` en el pasado.
- Cada caso recorre las cinco rutas. `ventas-por-variedad` se pide con `?variedad=Brasil`.
- En los rechazos se comprueban el estado, el mensaje exacto y que el cuerpo tenga solo `error`.

**Tests existentes que pasan a mandar una sesión de ADMIN.** Los tres pasan antes y después de la implementación: el cambio no los hace pasar, solo evita que dependan de la ruta abierta.
- `tests/reportes.test.ts`, los cinco tests de `describe('Reportes')`: las peticiones a `/api/reportes` llevan la cookie de una sesión ADMIN armada en el `Map` en el `before` y borrada en el `after`. El pedido de "la facturación crece al crear un pedido" se sigue creando sin sesión, como hoy. Las aserciones no cambian.
- `tests/reportes-graphql.test.ts`, CA-12: `obtenerRest` manda la cookie de `sidAdmin`, la sesión ADMIN que el archivo ya arma. Así el test cumple el escenario CA-12 de `administracion-reportes`, que ya pide un ADMIN con sesión. Las aserciones no cambian.
- `tests/seguridad.test.ts`, "el reporte por origen NO filtra otras tablas con UNION": la petición lleva la cookie de una sesión ADMIN armada en el `Map` y borrada al terminar el test. Se agrega una aserción: la respuesta no es 401 ni 403. Así el test no pasa por el control de rol sin llegar a la consulta. Hoy el payload llega a la lista blanca y responde 400; con la sesión, sigue igual.

### 4. Orden de los commits

1. `spec: autorizacion-reportes-rest`: este change.
2. `test: autorizacion-reportes-rest (rojo)`: el archivo nuevo, `package.json` y los tres tests ajustados. CA-1 y CA-2 en rojo; CA-3 y los tres ajustados en verde.
3. `feat: autorizacion-reportes-rest (verde)`: `src/routes/reportes.routes.ts`.

## Risks / Trade-offs

- **Sesión vencida con el panel abierto:** los reportes responden 401 y las tarjetas quedan sin datos (`money(undefined)`) hasta volver a iniciar sesión. Se acepta hasta `frontend-admin`.
- **Ruta inexistente:** 401 o 403 en lugar de 404 sin sesión ADMIN (sección 2).
- **`package.json` no está montado en el contenedor:** después de agregar el archivo a `test:seguridad` hay que reconstruir con `docker compose up -d --build --wait`, como en `resenas-rest-admin`.
- **Comentarios desactualizados:** el comentario `FALLA — Inyección SQL` de `ventas-por-variedad` y el de `reportes.service.ts` siguen describiendo una falla que la lista blanca ya cierra. Quedan fuera de este change.
